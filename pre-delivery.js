/* Pre-delivery: isolated planning. No network, canonical data, vehicle API or session access. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) api.mount(root.document, root);
})(typeof window !== 'undefined' ? window : null, function() {
  'use strict';
  const KEY = 'mitesla-pre-delivery-v1';
  const FIELDS = Object.freeze({
    capacity:[1,150], consumption:[5,60], start:[0,100], target:[0,100],
    efficiency:[50,100], power:[0.1,350], homeRate:[0,5], publicRate:[0,5],
    distance:[0,3000], reserve:[0,100], routeMargin:[0,100], routeCeiling:[0,100], dcBatteryPower:[1,350], annualKm:[0,100000], publicShare:[0,100],
    petrolConsumption:[0,30], petrolPrice:[0,5]
  });
  const TASKS = Object.freeze([
    ['docs','Revisar documentación y fecha de entrega'],
    ['insurance','Confirmar seguro y fecha de alta'],
    ['charge','Planificar instalación y tarifa de carga doméstica'],
    ['inspect','Revisar carrocería, interior, llantas y accesorios en la entrega'],
    ['keys','Verificar llaves y acceso en la entrega'],
    ['privacy','Revisar permisos y privacidad en el vehículo'],
    ['physical','Comprobar Mi Tesla en iPhone y pantalla del coche, estando aparcado']
  ]);
  const PROFILE = 'Model Y Premium · Dual Motor AWD · gris oscuro · Crossflow 19″ · interior gris zen';
  const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  function valid(key, value) {
    if (!owns(FIELDS,key) || value === '' || value === null || value === undefined ||
        (typeof value !== 'number' && typeof value !== 'string')) return null;
    const n = Number(value);
    return String(value).trim() && Number.isFinite(n) && n >= FIELDS[key][0] && n <= FIELDS[key][1] ? n : null;
  }
  function clean(raw) {
    const out = {version:1, inputs:{}, checks:{}};
    if (!raw || raw.version !== 1) return out;
    for (const key of Object.keys(FIELDS)) {
      const n = valid(key,raw.inputs && raw.inputs[key]);
      if (n !== null) out.inputs[key] = n;
    }
    for (const [key] of TASKS) if (raw.checks && raw.checks[key] === true) out.checks[key] = true;
    return out;
  }
  const MAX_IMPORT_BYTES = 16384;
  function validatePlan(raw, imported) {
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const allowed = imported ? ['kind','version','inputs','checks'] : ['version','inputs','checks'];
    if (!record(raw) || raw.version !== 1 || (imported && raw.kind !== 'MI_TESLA_PLANNING_ONLY') ||
        Object.keys(raw).some(k => !allowed.includes(k)) || !record(raw.inputs) || !record(raw.checks)) {
      throw Error('Formato de planificación no reconocido.');
    }
    for (const [k,v] of Object.entries(raw.inputs)) {
      if (typeof v !== 'number' || valid(k,v) === null) throw Error('Datos de planificación no válidos.');
    }
    for (const [k,v] of Object.entries(raw.checks)) {
      if (!TASKS.some(t => t[0] === k) || typeof v !== 'boolean') throw Error('Preparativos no válidos.');
    }
    return clean(raw);
  }
  function parseImport(text) {
    if(typeof text !== 'string' || text.length > MAX_IMPORT_BYTES) throw Error('Archivo demasiado grande.');
    return validatePlan(JSON.parse(text),true);
  }
  // Idealized energy envelope, not routing: no location, charger availability, or charging curve.
  // Reserve applies at every stop and at the destination. Power is average INTO the battery.
  const positive = n => n > 1e-9 ? n : 0;
  function routeScenario(raw) {
    const v = clean(raw).inputs;
    const has = (...keys) => keys.every(k => owns(v,k));
    if (!has('distance','consumption','capacity','start','reserve','routeMargin')) return {status:'incomplete'};
    const consumption = v.consumption*(1+v.routeMargin/100);
    const energy = v.distance*consumption/100;
    const firstLegEnergy = v.capacity*(v.start-v.reserve)/100;
    const out = {status:'incomplete',consumption,energy,firstLegKm:Math.max(0,firstLegEnergy)*100/consumption};
    if (v.start < v.reserve) {
      out.status = 'departureBelowReserve';
      out.preDepartureEnergy = -firstLegEnergy;
      return out;
    }
    out.additionalEnergy = positive(energy-firstLegEnergy);
    if (out.additionalEnergy === 0) {
      out.status = 'direct';
      out.stops = 0;
    } else {
      if (!has('routeCeiling')) { out.status = 'ceilingMissing'; return out; }
      const usable = v.capacity*(v.routeCeiling-v.reserve)/100;
      if (usable <= 1e-9) { out.status = 'ceilingInvalid'; return out; }
      out.status = 'stopsNeeded';
      out.nextLegKm = usable*100/consumption;
      out.stops = Math.max(1,Math.ceil((out.additionalEnergy-1e-9)/usable));
    }
    if (has('dcBatteryPower')) out.chargeMinutes = out.additionalEnergy/v.dcBatteryPower*60;
    if (has('efficiency','publicRate')) out.publicChargeCost = out.additionalEnergy/(v.efficiency/100)*v.publicRate;
    return out;
  }
  function calculate(raw) {
    const v = clean(raw).inputs;
    const has = (...keys) => keys.every(k => owns(v,k));
    const o = {};
    if(has('capacity','consumption')) o.range = v.capacity / v.consumption * 100;
    if(has('capacity','start','target') && v.target >= v.start) {
      o.batteryEnergy = v.capacity * (v.target-v.start)/100;
      if(has('efficiency')) {
        o.gridEnergy = o.batteryEnergy/(v.efficiency/100);
        if(has('power')) o.hours = o.gridEnergy/v.power;
        if(has('homeRate')) o.homeCost = o.gridEnergy*v.homeRate;
        if(has('publicRate')) o.publicCost = o.gridEnergy*v.publicRate;
      }
    }
    if(has('distance','consumption')) {
      o.tripEnergy = v.distance*v.consumption/100;
      if(has('capacity','start')) {
        o.projectedSoc = v.start-100*o.tripEnergy/v.capacity;
        if(has('reserve')) {
          o.extraEnergy = positive(o.tripEnergy-v.capacity*(v.start-v.reserve)/100);
          o.tripFeasible = o.extraEnergy === 0;
        }
      }
    }
    if(has('annualKm','consumption','efficiency','homeRate')) o.annualEV = v.annualKm*v.consumption/100/(v.efficiency/100)*v.homeRate;
    if(has('annualKm','petrolConsumption','petrolPrice')) o.annualPetrol = v.annualKm*v.petrolConsumption/100*v.petrolPrice;
    if(owns(o,'annualEV') && owns(o,'annualPetrol')) o.annualDifference = o.annualPetrol-o.annualEV;
    if(has('annualKm','consumption','efficiency','publicShare')) {
      const fraction = v.publicShare/100;
      if ((fraction === 1 || has('homeRate')) && (fraction === 0 || has('publicRate'))) {
        const rate = (fraction === 1 ? 0 : (1-fraction)*v.homeRate) + (fraction === 0 ? 0 : fraction*v.publicRate);
        o.annualMixed = v.annualKm*v.consumption/100/(v.efficiency/100)*rate;
        if (owns(o,'annualPetrol')) o.annualMixedDifference = o.annualPetrol-o.annualMixed;
      }
    }
    return o;
  }
  function mount(doc, win) {
    const panel = doc.getElementById('pre-delivery');
    if (!panel) return;
    let state, readable = true;
    const status = doc.getElementById('pd-status');
    function read() {
      const str = win.localStorage.getItem(KEY);
      if (str === null) return clean(null);
      return validatePlan(JSON.parse(str),false);
    }
    try { state = read(); } catch (_) {
      state = clean(null); readable = false;
      status.textContent = 'No se pudo leer la planificación. No se sobrescribirá.';
    }
    const inputs = Array.from(panel.querySelectorAll('[data-pd-input]'));
    const checks = Array.from(panel.querySelectorAll('[data-pd-check]'));
    const fileInput = doc.getElementById('pd-import-file');
    const importPreview = doc.getElementById('pd-import-preview');
    const importApply = doc.getElementById('pd-import-apply');
    const importCancel = doc.getElementById('pd-import-cancel');
    let pending = null, importGeneration = 0;
    function clearImport() {
      importGeneration++;
      pending = null;
      importPreview.hidden = true;
      importPreview.textContent = '';
      importApply.hidden = true;
      importCancel.hidden = true;
      fileInput.value = '';
    }
    fileInput.addEventListener('change',async () => {
      const f = fileInput.files && fileInput.files[0];
      clearImport();
      const seq = importGeneration;
      if (!f) return;
      if (!readable) { status.textContent = 'No se puede reemplazar una planificación ilegible.'; return; }
      try {
        if (f.size > MAX_IMPORT_BYTES) throw Error('Archivo demasiado grande.');
        const baseline = win.localStorage.getItem(KEY);
        const plan = parseImport(await f.text());
        if (seq !== importGeneration) return;
        pending = {plan,baseline};
        importPreview.textContent = Object.keys(plan.inputs).length + ' valores y ' + Object.keys(plan.checks).length +
          ' preparativos completados. Aplicar sustituye solo tu planificación local, no tus datos de Mi Tesla.';
        importPreview.hidden = false;
        importApply.hidden = false;
        importCancel.hidden = false;
        status.textContent = 'Archivo válido. Aún no se ha guardado.';
      } catch (_) {
        if (seq !== importGeneration) return;
        status.textContent = 'No se pudo importar: archivo de planificación inválido o ilegible.';
      }
    });
    importCancel.addEventListener('click',() => {
      clearImport(); status.textContent = 'Importación cancelada. No se han cambiado tus datos.';
    });
    importApply.addEventListener('click',() => {
      if (!pending || !readable) return;
      try {
        if (win.localStorage.getItem(KEY) !== pending.baseline) throw Error('Conflicto');
        win.localStorage.setItem(KEY,JSON.stringify(pending.plan));
        state = pending.plan;
        status.textContent = 'Planificación importada en este navegador.';
        render();
      } catch (_) {
        status.textContent = 'No se importó: la planificación cambió o no pudo guardarse. Selecciona de nuevo el archivo.';
      }
      clearImport();
    });
    const fmt = new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
    function render() {
      for (const el of inputs) el.value = state.inputs[el.dataset.pdInput] ?? '';
      for (const el of checks) el.checked = !!state.checks[el.dataset.pdCheck];
      doc.getElementById('pd-progress').textContent = Object.keys(state.checks).length + ' de ' + TASKS.length + ' preparativos';
      const out = calculate(state);
      for (const el of panel.querySelectorAll('[data-pd-result]')) {
        const key = el.dataset.pdResult;
        const value = out[key];
        el.textContent = owns(out,key) ? (key === 'projectedSoc' && value < 0 ? 'Insuficiente sin recarga' : fmt.format(value)) : '—';
      }
      doc.getElementById('pd-trip-note').textContent = out.tripFeasible === undefined ? 'Completa distancia, consumo, capacidad, SOC y reserva.' : state.inputs.start < state.inputs.reserve ? 'El SOC inicial no alcanza la reserva. Revisa la carga de salida.' : out.tripFeasible ? 'Reserva alcanzable en este escenario teórico.' : 'Necesitarás energía adicional; planifica paradas.';
      const route = routeScenario(state);
      for (const el of panel.querySelectorAll('[data-pd-route]')) {
        const val = route[el.dataset.pdRoute];
        el.textContent = typeof val === 'number' ? fmt.format(val) : '—';
      }
      const routeMessages = {
        incomplete:'Introduce el margen de consumo (0 si no quieres añadirlo) y los datos del viaje.',
        departureBelowReserve:'La salida supuesta está por debajo de la reserva. Recarga antes de salir y actualiza el SOC inicial.',
        direct:'Sin paradas en este escenario matemático. Verifica las condiciones reales antes de viajar.',
        ceilingMissing:'Se requiere energía adicional. Introduce el SOC máximo de recarga para estimar las paradas.',
        ceilingInvalid:'El SOC máximo de recarga debe superar la reserva.',
        stopsNeeded:'Mínimo teórico de paradas. No indica ubicación ni disponibilidad de cargadores.'
      };
      doc.getElementById('pd-route-note').textContent = routeMessages[route.status];
      doc.getElementById('pd-charge-note').textContent = owns(state.inputs,'start') && owns(state.inputs,'target') && state.inputs.target < state.inputs.start ? 'El SOC objetivo debe ser igual o mayor que el inicial.' : '';
    }
    function update(fn) {
      if(!readable) return render();
      try {
        const latest = read(); fn(latest);
        win.localStorage.setItem(KEY, JSON.stringify(latest));
        state = latest; status.textContent = 'Planificación guardada en este navegador.';
      } catch (_) { status.textContent = 'No se pudo guardar. Se conserva la última planificación confirmada.'; }
      render();
    }
    for(const el of inputs) el.addEventListener('change',() => {
      const key = el.dataset.pdInput;
      const n = valid(key,el.value);
      if(el.value !== '' && n === null) { status.textContent = 'Valor fuera del intervalo permitido; no se ha guardado.'; render(); return; }
      update(s => { if(n === null) delete s.inputs[key]; else s.inputs[key] = n; });
    });
    for(const el of checks) el.addEventListener('change',() => update(s => {
      const key = el.dataset.pdCheck;
      if(el.checked) s.checks[key] = true; else delete s.checks[key];
    }));
    win.addEventListener('storage',e => {
      if(e.key !== KEY && e.key !== null) return;
      try { state = read(); readable = true; render(); } catch (_) { readable = false; status.textContent = 'Planificación local ilegible; no se sobrescribirá.'; }
    });
    doc.getElementById('pd-export').addEventListener('click',() => {
      if(!readable) { status.textContent = 'No se puede exportar una planificación ilegible.'; return; }
      const blob = new Blob([JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...state},null,2)],{type:'application/json'});
      const url = win.URL.createObjectURL(blob);
      const a = doc.createElement('a'); a.href = url; a.download = 'mi-tesla-planificacion.json';
      doc.body.appendChild(a); a.click(); a.remove(); win.setTimeout(() => win.URL.revokeObjectURL(url),1000);
    });
    render();
  }
  return Object.freeze({KEY,FIELDS,TASKS,PROFILE,MAX_IMPORT_BYTES,clean,valid,validatePlan,parseImport,calculate,routeScenario,mount});
});
