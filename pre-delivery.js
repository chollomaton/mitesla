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
    distance:[0,3000], reserve:[0,100], annualKm:[0,100000],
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
          o.extraEnergy = Math.max(0,o.tripEnergy-v.capacity*(v.start-v.reserve)/100);
          o.tripFeasible = o.extraEnergy === 0;
        }
      }
    }
    if(has('annualKm','consumption','efficiency','homeRate')) o.annualEV = v.annualKm*v.consumption/100/(v.efficiency/100)*v.homeRate;
    if(has('annualKm','petrolConsumption','petrolPrice')) o.annualPetrol = v.annualKm*v.petrolConsumption/100*v.petrolPrice;
    if(owns(o,'annualEV') && owns(o,'annualPetrol')) o.annualDifference = o.annualPetrol-o.annualEV;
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
      const raw = JSON.parse(str);
      if (!raw || raw.version !== 1) throw Error('version');
      return clean(raw);
    }
    try { state = read(); } catch (_) {
      state = clean(null); readable = false;
      status.textContent = 'No se pudo leer la planificación. No se sobrescribirá.';
    }
    const inputs = Array.from(panel.querySelectorAll('[data-pd-input]'));
    const checks = Array.from(panel.querySelectorAll('[data-pd-check]'));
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
      doc.getElementById('pd-trip-note').textContent = out.tripFeasible === undefined ? 'Completa distancia, consumo, capacidad, SOC y reserva.' : out.tripFeasible ? 'Reserva alcanzable en este escenario teórico.' : 'Necesitarás energía adicional; planifica paradas.';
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
  return Object.freeze({KEY,FIELDS,TASKS,PROFILE,clean,valid,calculate,mount});
});
