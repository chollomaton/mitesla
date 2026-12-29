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
    petrolConsumption:[0,30], petrolPrice:[0,5],
    homeHours:[0,48], cheapHours:[0,48], cheapRate:[0,5],
    publicMonthlyKwh:[0,10000], memberRate:[0,5], membershipFee:[0,500],
    insuranceAnnual:[0,20000], taxAnnual:[0,10000], maintenanceAnnual:[0,20000],
    parkingAnnual:[0,30000], otherAnnual:[0,30000], tireSetCost:[0,10000], tireLifeKm:[1,200000],
    chargerSetup:[0,50000], deliveryExtras:[0,50000],
    retentionPct:[0,100], consumptionVariation:[0,80],
    sampleKm:[0,3000], sampleDriveKwh:[0,2000], sampleGridKwh:[0,2000], sampleStoredKwh:[0,2000],
    routineWeeklyKm:[0,2000], routineWeeks:[0,52], longTripKm:[0,10000], longTripsYear:[0,120],
    pumaInsurance:[0,20000], pumaTax:[0,10000], pumaMaintenance:[0,20000],
    pumaParking:[0,30000], pumaOther:[0,30000], pumaTireCost:[0,10000], pumaTireLifeKm:[1,200000]
  });
  const ROUTINE_KEYS = Object.freeze(['routineWeeklyKm','routineWeeks','longTripKm','longTripsYear']);
  const TASKS = Object.freeze([
    ['docs','Revisar documentación y fecha de entrega'],
    ['insurance','Confirmar seguro y fecha de alta'],
    ['charge','Planificar instalación y tarifa de carga doméstica'],
    ['inspect','Revisar carrocería, interior, llantas y accesorios en la entrega'],
    ['keys','Verificar llaves y acceso en la entrega'],
    ['privacy','Revisar permisos y privacidad en el vehículo'],
    ['physical','Comprobar Mi Tesla en iPhone y pantalla del coche, estando aparcado'],
    ['manual','Consultar documentación, garantía y recomendaciones de mantenimiento de la unidad entregada'],
    ['tires','Anotar la medida homologada y las indicaciones de presión de la unidad entregada'],
    ['service','Identificar servicio técnico y condiciones de asistencia'],
    ['chargingCheck','Confirmar instalación y funcionamiento de la recarga con profesional autorizado']
  ]);
  const PROFILE = 'Model Y Premium · Dual Motor AWD · gris oscuro · Crossflow 19″ · interior gris zen';
  const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  function valid(key, value) {
    if (!owns(FIELDS,key) || value === '' || value === null || value === undefined ||
        (typeof value !== 'number' && typeof value !== 'string')) return null;
    const n = Number(value);
    return String(value).trim() && Number.isFinite(n) && (!ROUTINE_KEYS.includes(key) || Number.isInteger(n)) && n >= FIELDS[key][0] && n <= FIELDS[key][1] ? n : null;
  }
  function cleanInputs(source) {
    const out = {};
    for (const key of Object.keys(FIELDS)) {
      const n = valid(key,source && source[key]);
      if (n !== null) out[key] = n;
    }
    return out;
  }
  function clean(raw) {
    const out = {version:1, inputs:{}, checks:{}};
    if (!raw || raw.version !== 1) return out;
    out.inputs = cleanInputs(raw.inputs);
    if (raw.reference && typeof raw.reference === 'object' && !Array.isArray(raw.reference)) {
      const reference = cleanInputs(raw.reference);
      if (Object.keys(reference).length) out.reference = reference;
    }
    for (const [key] of TASKS) if (raw.checks && raw.checks[key] === true) out.checks[key] = true;
    return out;
  }
  const MAX_IMPORT_BYTES = 16384;
  function validatePlan(raw, imported) {
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const allowed = imported ? ['kind','version','inputs','checks','reference'] : ['version','inputs','checks','reference'];
    if (!record(raw) || raw.version !== 1 || (imported && raw.kind !== 'MI_TESLA_PLANNING_ONLY') ||
        Object.keys(raw).some(k => !allowed.includes(k)) || !record(raw.inputs) || !record(raw.checks)) {
      throw Error('Formato de planificación no reconocido.');
    }
    for (const [k,v] of Object.entries(raw.inputs)) {
      if (typeof v !== 'number' || valid(k,v) === null) throw Error('Datos de planificación no válidos.');
    }
    if (owns(raw,'reference')) {
      if (!record(raw.reference) || !Object.keys(raw.reference).length) throw Error('Referencia no válida.');
      for (const [k,v] of Object.entries(raw.reference)) {
        if (typeof v !== 'number' || valid(k,v) === null) throw Error('Referencia no válida.');
      }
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
  // A full replacement preview compares normalized, validated plans, not file metadata.
  // Undefined is deliberately distinct from an explicitly saved zero.
  function planChanges(before, after) {
    const old = validatePlan(before,false), next = validatePlan(after,false);
    const rows = [];
    for (const section of ['inputs','reference']) {
      const a = old[section] || {}, b = next[section] || {};
      for (const key of Object.keys(FIELDS)) {
        if (a[key] !== b[key]) rows.push({section,key,before:a[key],after:b[key]});
      }
    }
    for (const [key] of TASKS) {
      const a = !!old.checks[key], b = !!next.checks[key];
      if (a !== b) rows.push({section:'checks',key,before:a,after:b});
    }
    return rows;
  }
  function importPreviewText(rows, labels = {}) {
    if (!rows.length) return 'El archivo coincide con la planificación guardada. No hay cambios que aplicar.';
    const format = value => value === undefined ? 'Sin dato' : typeof value === 'boolean' ?
      (value ? 'Completado' : 'Pendiente') : String(value).replace('.',',');
    const groups = [['inputs','Escenario actual'],['reference','Referencia de comparación'],['checks','Preparativos']];
    const lines = [rows.length+(rows.length===1?' cambio.':' cambios.')+' Revisa lo que se añadirá, modificará o eliminará.','Exporta primero la planificación actual si quieres conservar una copia.'];
    for (const [section,title] of groups) {
      const group = rows.filter(row=>row.section===section);
      if (!group.length) continue;
      lines.push('',title);
      for (const row of group) {
        const label = section==='checks' ? TASKS.find(task=>task[0]===row.key)[1] : labels[row.key] || row.key;
        lines.push(label+': '+format(row.before)+' → '+format(row.after));
      }
    }
    lines.push('','Solo se reemplaza la planificación local. Los datos del vehículo no se modifican.');
    return lines.join('\n');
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
      o.annualGridKwh = v.annualKm*v.consumption/100/(v.efficiency/100);
      o.annualHomeKwh = o.annualGridKwh*(1-fraction);
      o.annualPublicKwh = o.annualGridKwh*fraction;
      // Zero share requires no price for that source. An unknown price for an active source stays unknown.
      if (fraction === 1 || has('homeRate')) o.annualHomeCost = fraction === 1 ? 0 : o.annualHomeKwh*v.homeRate;
      if (fraction === 0 || has('publicRate')) o.annualPublicCost = fraction === 0 ? 0 : o.annualPublicKwh*v.publicRate;
      if (owns(o,'annualHomeCost') && owns(o,'annualPublicCost')) {
        o.annualMixed = o.annualHomeCost+o.annualPublicCost;
        if (owns(o,'annualPetrol')) o.annualMixedDifference = o.annualPetrol-o.annualMixed;
      }
    }
    return o;
  }
  // Ordinary weekly driving and additional long trips (their complete round-trip distance).
  // Never infer annual use or overwrite a manually saved budget without explicit confirmation.
  function routineScenario(raw) {
    const v = clean(raw).inputs, has = (...keys) => keys.every(key=>owns(v,key));
    const o = {status:'incomplete'};
    if (has('routineWeeklyKm','routineWeeks')) o.routineAnnualKm = v.routineWeeklyKm*v.routineWeeks;
    if (has('longTripKm','longTripsYear')) o.longAnnualKm = v.longTripKm*v.longTripsYear;
    if (has('routineWeeklyKm','consumption')) {
      o.weeklyBatteryKwh = v.routineWeeklyKm*v.consumption/100;
      if (has('efficiency')) {
        o.weeklyGridKwh = o.weeklyBatteryKwh/(v.efficiency/100);
        if (has('power')) o.weeklyHomeHours = o.weeklyGridKwh/v.power;
        if (has('homeRate')) o.weeklyHomeCost = o.weeklyGridKwh*v.homeRate;
      }
    }
    if (owns(o,'routineAnnualKm') && owns(o,'longAnnualKm')) {
      o.annualKm = o.routineAnnualKm+o.longAnnualKm;
      o.status = valid('annualKm',o.annualKm) === null ? 'overLimit' : 'complete';
      if (o.status === 'complete') o.monthlyKm = o.annualKm/12;
    }
    return o;
  }
  // Idealized constant-power time budget. Inputs describe availability, not clock times or device control.
  function homeWindow(raw) {
    const v = clean(raw).inputs;
    const has = (...keys) => keys.every(k => owns(v,k));
    if (!has('capacity','start','target','efficiency','power','homeHours','cheapHours')) return {status:'incomplete'};
    if (v.target < v.start) return {status:'targetInvalid'};
    if (v.cheapHours > v.homeHours) return {status:'hoursInvalid'};
    const required = v.capacity*(v.target-v.start)/100/(v.efficiency/100);
    const delivered = Math.min(required,v.homeHours*v.power);
    const out = {status:positive(required-delivered) === 0 ? 'fits' : 'shortfall',
      required,delivered,remaining:positive(required-delivered),hours:delivered/v.power,
      projectedSoc:Math.min(v.target,v.start+delivered*(v.efficiency/100)/v.capacity*100)};
    const cheapCapacity = v.cheapHours*v.power, otherCapacity = (v.homeHours-v.cheapHours)*v.power;
    // Unknown rates must not be silently treated as free. A zero-energy plan is free.
    if (delivered === 0) {
      out.cheapEnergy = 0; out.otherEnergy = 0; out.cost = 0;
      if (has('homeRate')) out.saving = 0;
      return out;
    }
    if ((cheapCapacity > 0 && !has('cheapRate')) || (otherCapacity > 0 && !has('homeRate'))) return out;
    const cheapFirst = otherCapacity === 0 || (cheapCapacity > 0 && v.cheapRate <= v.homeRate);
    out.cheapEnergy = cheapFirst ? Math.min(delivered,cheapCapacity) : Math.max(0,delivered-otherCapacity);
    out.otherEnergy = delivered-out.cheapEnergy;
    out.cost = (out.cheapEnergy === 0 ? 0 : out.cheapEnergy*v.cheapRate) + (out.otherEnergy === 0 ? 0 : out.otherEnergy*v.homeRate);
    if (has('homeRate')) out.saving = delivered*v.homeRate-out.cost;
    return out;
  }
  // Compare two energy-only public tariffs. No provider data, purchases or recurring requests.
  function subscriptionScenario(raw) {
    const v = clean(raw).inputs;
    const has = (...keys) => keys.every(k => owns(v,k));
    const out = {status:'incomplete'};
    if (has('publicMonthlyKwh')) {
      out.monthlyEnergy = v.publicMonthlyKwh; out.source = 'manual';
    } else if (has('annualKm','consumption','efficiency','publicShare')) {
      out.monthlyEnergy = v.annualKm*v.consumption/100/(v.efficiency/100)*(v.publicShare/100)/12;
      out.source = 'annual';
    }
    if (!has('publicRate','memberRate','membershipFee')) return out;
    const discount = v.publicRate-v.memberRate;
    if (discount > 0 && Number.isFinite(v.membershipFee/discount)) out.breakEven = v.membershipFee/discount;
    if (!owns(out,'monthlyEnergy')) return out;
    out.standard = out.monthlyEnergy*v.publicRate;
    out.member = out.monthlyEnergy*v.memberRate+v.membershipFee;
    out.difference = out.standard-out.member;
    out.annualDifference = out.difference*12;
    out.status = Math.abs(out.difference) < 1e-9 ? 'equal' : out.difference > 0 ? 'memberLower' : 'standardLower';
    return out;
  }
  // Annual operating budget, not acquisition, depreciation or a financial forecast.
  // Explicit zeros are accepted; incomplete subtotals never become complete totals.
  function ownershipBudget(raw) {
    const v = clean(raw).inputs;
    const has = (...keys) => keys.every(k => owns(v,k));
    const o = {status:'incomplete'};
    const recurring = ['insuranceAnnual','taxAnnual','maintenanceAnnual','parkingAnnual','otherAnnual'];
    const energy = calculate(raw);
    if (owns(energy,'annualMixed')) o.energyAnnual = energy.annualMixed;
    if (has(...recurring)) o.fixedAnnual = recurring.reduce((sum,k)=>sum+v[k],0);
    if (has('tireSetCost') && v.tireSetCost === 0) o.tireAnnual = 0;
    else if (has('tireSetCost','tireLifeKm','annualKm')) o.tireAnnual = v.tireSetCost*v.annualKm/v.tireLifeKm;
    if (has('chargerSetup','deliveryExtras')) o.setupTotal = v.chargerSetup+v.deliveryExtras;
    if (owns(o,'energyAnnual') && owns(o,'fixedAnnual') && owns(o,'tireAnnual')) {
      o.annualTotal = o.energyAnnual+o.fixedAnnual+o.tireAnnual;
      o.monthlyTotal = o.annualTotal/12;
      if (has('annualKm') && v.annualKm > 0) o.perKm = o.annualTotal/v.annualKm;
      o.status = 'complete';
      if (owns(o,'setupTotal')) o.firstYear = o.annualTotal+o.setupTotal;
    }
    return o;
  }
  // Compare identical annual distance and recurring cost categories. No acquisition or asset value.
  const OPERATING_ROWS = Object.freeze([
    ['energy','Energía / gasolina (€/año)'],['insurance','Seguro (€/año)'],
    ['tax','Impuestos y tasas (€/año)'],['maintenance','Mantenimiento sin neumáticos (€/año)'],
    ['parking','Aparcamiento (€/año)'],['other','Otros gastos (€/año)'],
    ['tires','Reserva de neumáticos (€/año)'],['annual','Total anual (€)'],
    ['monthly','Media mensual (€)'],['perKm','Coste de uso (€/km)']
  ]);
  function operatingComparison(raw) {
    const v = clean(raw).inputs;
    const plan = {version:1,inputs:v};
    const ev = ownershipBudget(plan), energy = calculate(plan);
    const tesla = {energy:ev.energyAnnual,insurance:v.insuranceAnnual,tax:v.taxAnnual,
      maintenance:v.maintenanceAnnual,parking:v.parkingAnnual,other:v.otherAnnual,tires:ev.tireAnnual,
      annual:ev.annualTotal,monthly:ev.monthlyTotal,perKm:ev.perKm};
    const puma = {energy:energy.annualPetrol,insurance:v.pumaInsurance,tax:v.pumaTax,
      maintenance:v.pumaMaintenance,parking:v.pumaParking,other:v.pumaOther};
    if (v.pumaTireCost === 0) puma.tires = 0;
    else if (['pumaTireCost','pumaTireLifeKm','annualKm'].every(k=>owns(v,k)))
      puma.tires = v.pumaTireCost*v.annualKm/v.pumaTireLifeKm;
    const categories = OPERATING_ROWS.slice(0,7).map(([k])=>k);
    if(categories.every(k=>Number.isFinite(puma[k]))) {
      puma.annual = categories.reduce((sum,k)=>sum+puma[k],0);
      puma.monthly = puma.annual/12;
      if(v.annualKm>0) puma.perKm = puma.annual/v.annualKm;
    }
    const rows = OPERATING_ROWS.map(([key,label])=>({key,label,tesla:tesla[key],puma:puma[key],
      delta:Number.isFinite(tesla[key])&&Number.isFinite(puma[key]) ? puma[key]-tesla[key] : undefined}));
    return {annualKm:v.annualKm,complete:Number.isFinite(tesla.annual)&&Number.isFinite(puma.annual),rows};
  }
  function operatingReport(raw) {
    const r=operatingComparison(raw);
    const fmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:4,useGrouping:false});
    const cell=n=>Number.isFinite(n)?fmt.format(n):'Sin dato';
    return ['MI TESLA — Comparativa de uso Tesla / Ford Puma',
      'Planificación local. Mismos kilómetros anuales: '+cell(r.annualKm),
      r.complete?'Ambos presupuestos anuales completos.':'Presupuesto incompleto: las partidas desconocidas no son cero.',
      'Diferencia = Puma menos Tesla. No incluye compra, financiación, depreciación ni gastos iniciales.',
      'Importes hipotéticos introducidos por el usuario. Para conservar supuestos, exporta el JSON de planificación.',
      '',...r.rows.map(row=>row.label+' | Tesla: '+cell(row.tesla)+' | Puma: '+cell(row.puma)+' | Diferencia: '+cell(row.delta)), ''].join('\n');
  }
  // Chart appearance only. An incomplete pair never invents a comparable bar length.
  function chartPair(a,b,share=false) {
    const known=n=>Number.isFinite(n)&&n>=0;
    const complete=known(a)&&known(b);
    const scale=complete?(share?a+b:Math.max(a,b)):0;
    return {complete,values:[known(a)?a:undefined,known(b)?b:undefined],
      widths:scale>0&&Number.isFinite(scale)?[a/scale*100,b/scale*100]:[0,0]};
  }
  // Capacity retention is a user-selected what-if, not state of health or a degradation forecast.
  // No age, mileage, chemistry, model capacity or charging curve is inferred.
  function batterySensitivity(raw) {
    const v = clean(raw).inputs;
    const o = {};
    if (owns(v,'capacity') && owns(v,'retentionPct')) {
      o.retainedCapacity = v.capacity*v.retentionPct/100;
      o.capacityLoss = v.capacity-o.retainedCapacity;
    }
    if (owns(v,'consumption')) {
      o.centralConsumption = v.consumption;
      const base = calculate({version:1,inputs:v});
      if (owns(base,'annualMixed')) o.centralEnergyCost = base.annualMixed;
      if (owns(o,'retainedCapacity')) {
        o.centralRange = o.retainedCapacity/v.consumption*100;
        o.rangeLoss = (v.capacity-o.retainedCapacity)/v.consumption*100;
        if (owns(v,'start') && owns(v,'reserve')) o.reserveRange = o.centralRange*Math.max(0,v.start-v.reserve)/100;
      }
      if (owns(v,'consumptionVariation')) {
        const variation = v.consumptionVariation/100;
        o.lowConsumption = v.consumption*(1-variation);
        o.highConsumption = v.consumption*(1+variation);
        if (owns(o,'retainedCapacity')) {
          o.lowConsumptionRange = o.retainedCapacity/o.lowConsumption*100;
          o.highConsumptionRange = o.retainedCapacity/o.highConsumption*100;
        }
        if (owns(o,'centralEnergyCost')) {
          o.lowEnergyCost = o.centralEnergyCost*(1-variation);
          o.highEnergyCost = o.centralEnergyCost*(1+variation);
        }
      }
    }
    return o;
  }
  // Manual arithmetic only. Trip and charge readings come from two separate matching measurement intervals.
  function energyWorksheet(raw) {
    const v = clean(raw).inputs;
    const o = {driveStatus:'incomplete',chargeStatus:'incomplete'};
    if (owns(v,'sampleKm') && owns(v,'sampleDriveKwh')) {
      if (v.sampleKm === 0) o.driveStatus = 'zeroDistance';
      else {
        const consumption = v.sampleDriveKwh/v.sampleKm*100;
        if (!Number.isFinite(consumption)) o.driveStatus = 'unusable';
        else {
          o.driveStatus = 'calculated';
          o.driveConsumption = consumption;
          if (owns(v,'consumption')) o.driveDelta = consumption-v.consumption;
        }
      }
    }
    if (owns(v,'sampleGridKwh') && owns(v,'sampleStoredKwh')) {
      if (v.sampleStoredKwh > v.sampleGridKwh) o.chargeStatus = 'inconsistent';
      else if (v.sampleGridKwh === 0) o.chargeStatus = 'zeroGrid';
      else {
        o.chargeStatus = 'calculated';
        o.chargeEfficiency = v.sampleStoredKwh/v.sampleGridKwh*100;
        o.chargeLoss = v.sampleGridKwh-v.sampleStoredKwh;
        if (owns(v,'efficiency')) o.efficiencyDelta = o.chargeEfficiency-v.efficiency;
      }
    }
    return o;
  }
  const COMPARISON = Object.freeze([
    ['range','Autonomía teórica (km)'],['gridEnergy','Energía de recarga (kWh red)'],
    ['hours','Tiempo de recarga (h)'],['homeCost','Recarga doméstica (€)'],
    ['routeEnergy','Energía de viaje con margen (kWh)'],['stops','Paradas mínimas en ruta'],
    ['routeCost','Recarga energética en ruta (€)'],['annualMixed','Energía anual mixta (€)'],
    ['annualTotal','Presupuesto anual de uso (€)'],['perKm','Coste de uso (€/km)'],
    ['firstYear','Primer año de uso + gastos iniciales (€)'],
    ['retainedCapacity','Capacidad útil hipotética (kWh)'],['centralRange','Autonomía con capacidad hipotética (km)'],
    ['highConsumptionRange','Autonomía con consumo alto (km)'],['highEnergyCost','Energía anual con consumo alto (€)']
  ]);
  function comparisonMetrics(inputs) {
    const plan = {version:1,inputs};
    const a = calculate(plan), r = routeScenario(plan), b = ownershipBudget(plan);
    const metrics = {...a,routeEnergy:r.energy,stops:r.stops,routeCost:r.publicChargeCost,...b,...batterySensitivity(plan)};
    return Object.fromEntries(COMPARISON.filter(([k])=>Number.isFinite(metrics[k])).map(([k])=>[k,metrics[k]]));
  }
  function compareScenarios(raw) {
    const state = clean(raw), current = comparisonMetrics(state.inputs);
    const reference = state.reference ? comparisonMetrics(state.reference) : {};
    return COMPARISON.map(([key,label])=>({key,label,current:current[key],reference:reference[key],
      delta:owns(current,key) && owns(reference,key) ? current[key]-reference[key] : undefined}));
  }
  function comparisonReport(raw) {
    const fmt = new Intl.NumberFormat('es-ES',{maximumFractionDigits:4,useGrouping:false});
    const cell = value => Number.isFinite(value) ? fmt.format(value) : 'Sin dato';
    return ['MI TESLA — Comparación de planificación local',
      'Estimaciones, no lecturas del coche. Diferencia = actual menos referencia.',
      'No es una garantía de alcance, tarifa ni coste. Para conservar todos los supuestos, exporta también el JSON de planificación.', '',
      ...compareScenarios(raw).map(row=>row.label+' | Referencia: '+cell(row.reference)+' | Actual: '+cell(row.current)+' | Diferencia: '+cell(row.delta)), ''].join('\n');
  }
  // Only coarse capabilities. No user agent, device identifier, URL, storage values or network calls.
  function deviceReport(doc, win) {
    const attempt = fn => {try{return fn()}catch(_){return null}};
    const boolean = n => typeof n === 'boolean' ? n : null;
    const dimension = n => Number.isFinite(n) && n > 0 && n <= 20000 ? Math.round(n) : null;
    const width = dimension(win.innerWidth), height = dimension(win.innerHeight);
    const scrollWidth = dimension(doc.documentElement?.scrollWidth);
    const storage = attempt(() => {
      const raw=win.localStorage.getItem(KEY);
      if(raw===null)return 'empty';
      try{validatePlan(JSON.parse(raw),false);return 'readable'}catch(_){return 'invalid'}
    }) || 'unavailable';
    const swSupported = attempt(() => 'serviceWorker' in win.navigator);
    const controlled = swSupported === true ? attempt(() => !!win.navigator.serviceWorker.controller) : null;
    const standalone = attempt(() => win.navigator.standalone === true || win.matchMedia('(display-mode: standalone)').matches);
    return {
      kind:'MI_TESLA_DEVICE_CHECK',version:1,scope:'LOCAL_CAPABILITIES_ONLY',
      presentation:doc.body?.dataset.presentation==='coche'?'tesla':'auto',
      viewport:{width,height},horizontalFit:width!==null&&scrollWidth!==null?scrollWidth<=width:null,
      secureContext:boolean(win.isSecureContext),onlineSignal:attempt(()=>boolean(win.navigator.onLine)),
      standalone:boolean(standalone),serviceWorkerSupported:boolean(swSupported),serviceWorkerControlled:boolean(controlled),
      planningStorage:storage
    };
  }
  function deviceReportText(r){
    const yn=v=>v===null?'No disponible':v?'Sí':'No';
    const store={empty:'Sin planificación guardada',readable:'Legible',invalid:'No legible',unavailable:'No disponible'};
    return [
      'Pantalla: '+(r.viewport.width??'—')+' × '+(r.viewport.height??'—')+' px CSS',
      'Presentación: '+(r.presentation==='tesla'?'Tesla':'Automática'),
      'Sin desbordamiento horizontal: '+yn(r.horizontalFit),
      'Contexto seguro: '+yn(r.secureContext),
      'Señal de conexión del navegador: '+yn(r.onlineSignal),
      'Modo instalado: '+yn(r.standalone),
      'Service Worker disponible: '+yn(r.serviceWorkerSupported),
      'Service Worker controla esta página: '+yn(r.serviceWorkerControlled),
      'Planificación guardada: '+store[r.planningStorage],
      'La comprobación no valida conexión con Tesla, escritura de datos ni funcionamiento offline real.'
    ].join('\n');
  }
  function mount(doc, win) {
    const panel = doc.getElementById('pre-delivery');
    if (!panel) return;
    const shortcut = doc.getElementById('pd-open-planner');
    shortcut.addEventListener('click',() => {
      // The control is not offered in the simplified vehicle presentation.
      if (doc.body?.dataset.presentation === 'coche') return;
      panel.open = true;
      const summary = doc.getElementById('pd-summary');
      summary.focus({preventScroll:true});
      summary.scrollIntoView({block:'start',behavior:'auto'});
    });
    for (const button of doc.getElementById('pd-glance').querySelectorAll('[data-pd-jump]')) {
      button.addEventListener('click',() => {
        if (doc.body?.dataset.presentation === 'coche') return;
        const section = doc.getElementById('pd-section-'+button.dataset.pdJump);
        if (!section) return;
        panel.open = true; section.open = true;
        const heading = section.querySelector(':scope > summary');
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'start',behavior:'auto'});
      });
    }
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
    const editBaselines = new WeakMap();
    const labels = Object.fromEntries(inputs.map(el=>[el.dataset.pdInput,el.closest?.('label')?.textContent.trim() || el.dataset.pdInput]));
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
    function invalidateImport(raw) {
      if (!pending || raw === pending.baseline) return false;
      clearImport();
      return true;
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
        const previous = baseline === null ? clean(null) : validatePlan(JSON.parse(baseline),false);
        const plan = parseImport(await f.text());
        if (seq !== importGeneration) return;
        if (win.localStorage.getItem(KEY) !== baseline) {
          status.textContent = 'La planificación cambió durante la lectura del archivo. Selecciónalo de nuevo.';
          clearImport();
          return;
        }
        const changes = planChanges(previous,plan);
        pending = changes.length ? {plan,baseline} : null;
        importPreview.textContent = importPreviewText(changes,labels);
        importPreview.hidden = false;
        importApply.hidden = !changes.length;
        importCancel.hidden = false;
        status.textContent = changes.length ? 'Archivo válido. Aún no se ha guardado.' : 'Archivo idéntico. No se realizará ninguna escritura.';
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
    function render(preserveDraft = false) {
      for (const el of inputs) {
        if (!readable) editBaselines.delete(el);
        if (!preserveDraft || !editBaselines.has(el)) el.value = state.inputs[el.dataset.pdInput] ?? '';
        el.disabled = !readable;
      }
      for (const el of checks) { el.checked = !!state.checks[el.dataset.pdCheck]; el.disabled = !readable; }
      fileInput.disabled = !readable;
      doc.getElementById('pd-export').disabled = !readable;
      const completed = Object.keys(state.checks).length;
      doc.getElementById('pd-progress').textContent = completed + ' de ' + TASKS.length + ' preparativos';
      const progress = doc.getElementById('pd-progress-bar');
      progress.max = TASKS.length; progress.value = completed;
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
      const routine = routineScenario(state);
      for (const el of panel.querySelectorAll('[data-pd-routine]')) {
        const val = routine[el.dataset.pdRoutine];
        el.textContent = Number.isFinite(val) ? fmt.format(val) : '—';
      }
      const useAnnual = doc.getElementById('pd-use-annual');
      useAnnual.disabled = !readable || routine.status !== 'complete' || state.inputs.annualKm === routine.annualKm;
      const routineMessages = {incomplete:'Completa los cuatro datos. Si no haces viajes adicionales, indica cero.',
        overLimit:'El resultado supera los 100.000 km/año admitidos por el presupuesto. Revisa las distancias.',
        complete:state.inputs.annualKm === routine.annualKm ? 'El presupuesto ya utiliza estos kilómetros.' :
          'Estimación lista. Aplicarla cambia únicamente los kilómetros anuales del presupuesto.'};
      doc.getElementById('pd-routine-note').textContent = routineMessages[routine.status];
      const home = homeWindow(state);
      const tariff = subscriptionScenario(state);
      for (const [selector,result] of [['[data-pd-home]',home],['[data-pd-subscription]',tariff]]) {
        const attr = selector === '[data-pd-home]' ? 'pdHome' : 'pdSubscription';
        for (const el of panel.querySelectorAll(selector)) {
          const value = result[el.dataset[attr]];
          el.textContent = typeof value === 'number' ? fmt.format(value) : '—';
        }
      }
      const homeMessages = {
        incomplete:'Completa capacidad, SOC, eficiencia, potencia de red y horas disponibles.',
        targetInvalid:'El SOC objetivo no puede ser inferior al inicial.',
        hoursInvalid:'Las horas de tarifa reducida no pueden superar el tiempo disponible.',
        fits:'El objetivo cabe en este escenario teórico.',
        shortfall:'El objetivo no cabe en las horas disponibles. El coste mostrado, si se conoce, corresponde solo a la energía alcanzable.'
      };
      doc.getElementById('pd-home-note').textContent = homeMessages[home.status] +
        ((home.status === 'fits' || home.status === 'shortfall') && !owns(home,'cost') ? ' Introduce las tarifas de las franjas disponibles para estimar el coste.' : '');
      const tariffMessages = {
        incomplete:'Completa las tarifas, la cuota mensual y la energía pública real o estimada.',
        equal:'Ambas opciones tienen el mismo coste energético mensual en este escenario.',
        memberLower:'La opción con cuota tiene menor coste en este escenario.',
        standardLower:'La opción sin cuota tiene menor coste en este escenario.'
      };
      doc.getElementById('pd-subscription-note').textContent = tariffMessages[tariff.status] +
        (tariff.source === 'manual' ? ' Energía mensual introducida manualmente.' : tariff.source === 'annual' ? ' Energía mensual calculada a partir del presupuesto anual y el porcentaje de carga pública.' : '') +
        (!owns(tariff,'breakEven') && owns(state.inputs,'memberRate') && owns(state.inputs,'publicRate') && state.inputs.memberRate >= state.inputs.publicRate ? ' Sin descuento por kWh no hay umbral de recuperación de cuota.' : '');
      const budget = ownershipBudget(state);
      for (const el of panel.querySelectorAll('[data-pd-budget]')) {
        const key = el.dataset.pdBudget;
        el.textContent = owns(budget,key) ? (key === 'perKm' ? new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(budget[key]) : fmt.format(budget[key])) : '—';
      }
      doc.getElementById('pd-budget-note').textContent = budget.status === 'complete'
        ? 'Presupuesto anual completo según tus supuestos. ' + (owns(budget,'firstYear') ? 'El primer año incluye instalación y extras.' : 'Completa instalación y extras para estimar el primer año.')
        : 'Completa el presupuesto energético mixto, los gastos fijos y la previsión de neumáticos. Introduce 0 solo para gastos que no correspondan.';
      const operating = operatingComparison(state);
      const operatingRows = new Map(operating.rows.map(row=>[row.key,row]));
      const paintPair=(keys,pair,unit)=>{
        for(let i=0;i<keys.length;i++){
          for(const el of panel.querySelectorAll('[data-pd-chart-value="'+keys[i]+'"]'))
            el.textContent=readable&&Number.isFinite(pair.values[i])?fmt.format(pair.values[i])+' '+unit:'Sin datos';
          for(const el of panel.querySelectorAll('[data-pd-chart-bar="'+keys[i]+'"]'))
            el.style.width=(readable?pair.widths[i]:0)+'%';
        }
      };
      paintPair(['home','public'],chartPair(out.annualHomeKwh,out.annualPublicKwh,true),'kWh');
      const totals=operatingRows.get('annual');
      paintPair(['tesla','puma'],chartPair(totals.tesla,totals.puma),'€');

      const precise = new Intl.NumberFormat('es-ES',{maximumFractionDigits:4});
      for (const el of panel.querySelectorAll('[data-pd-operating]')) {
        const [key,column] = el.dataset.pdOperating.split(':');
        const value = operatingRows.get(key)?.[column];
        el.textContent = Number.isFinite(value) ? (key==='perKm'?precise:fmt).format(value) : '—';
      }
      doc.getElementById('pd-operating-note').textContent = !readable ? 'Planificación no disponible.' : operating.complete
        ? 'Ambos presupuestos están completos para '+fmt.format(operating.annualKm)+' km/año. Diferencia positiva: el Puma cuesta más en este escenario.'
        : 'Completa los gastos de ambos vehículos para comparar los totales. Una partida sin dato no equivale a cero.';
      doc.getElementById('pd-operating-report').disabled = !readable;
      const metric = (id,val,suffix='') => {
        doc.getElementById(id).textContent = !readable ? 'No disponible' :
          Number.isFinite(val) ? fmt.format(val)+suffix : 'Sin datos';
      };
      doc.getElementById('pd-overview-delivery').textContent = readable ? completed+' / '+TASKS.length : 'No disponible';
      metric('pd-overview-range',out.range,' km');
      metric('pd-overview-stops',route.stops);
      metric('pd-overview-budget',budget.annualTotal,' €');
      const sensitivity = batterySensitivity(state), worksheet = energyWorksheet(state);
      for (const [selector,result,attr] of [['[data-pd-battery]',sensitivity,'pdBattery'],['[data-pd-worksheet]',worksheet,'pdWorksheet']]) {
        for (const el of panel.querySelectorAll(selector)) {
          const value = result[el.dataset[attr]];
          el.textContent = Number.isFinite(value) ? fmt.format(value) : '—';
        }
      }
      const driveMessages = {incomplete:'Introduce distancia y energía de batería del mismo trayecto.',zeroDistance:'Con distancia cero no hay consumo por kilómetro.',unusable:'La combinación no permite un cálculo finito. Revisa las unidades.',calculated:'Contraste aritmético del trayecto introducido, no diagnóstico.'};
      const chargeMessages = {incomplete:'Introduce energía de red y energía almacenada de la misma sesión de carga.',zeroGrid:'Con energía de red cero no hay eficiencia calculable.',inconsistent:'La energía almacenada supera la de red. Revisa unidades, intervalos y fuentes antes de interpretar el dato.',calculated:'Contraste aritmético de la sesión introducida, no diagnóstico.'};
      doc.getElementById('pd-drive-note').textContent = driveMessages[worksheet.driveStatus];
      doc.getElementById('pd-meter-note').textContent = chargeMessages[worksheet.chargeStatus];
      const rows = new Map(compareScenarios(state).map(row=>[row.key,row]));
      for (const el of panel.querySelectorAll('[data-pd-compare]')) {
        const [key,column] = el.dataset.pdCompare.split(':');
        const value = rows.get(key)?.[column];
        el.textContent = Number.isFinite(value) ? (key === 'perKm' ? new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(value) : fmt.format(value)) : '—';
      }
      doc.getElementById('pd-reference-save').textContent = state.reference ? 'Sustituir referencia por escenario actual' : 'Guardar escenario actual como referencia';
      doc.getElementById('pd-reference-save').disabled = !readable || !Object.keys(state.inputs).length;
      doc.getElementById('pd-reference-remove').disabled = !readable || !state.reference;
      doc.getElementById('pd-report').disabled = !readable || !state.reference;
      doc.getElementById('pd-compare-note').textContent = state.reference
        ? 'Referencia guardada: '+Object.keys(state.reference).length+' supuestos. Modifica los campos del escenario actual para comparar. Diferencia = actual menos referencia.'
        : 'Guarda el escenario actual como referencia. Las celdas sin datos suficientes quedan vacías.';
      doc.getElementById('pd-charge-note').textContent = owns(state.inputs,'start') && owns(state.inputs,'target') && state.inputs.target < state.inputs.start ? 'El SOC objetivo debe ser igual o mayor que el inicial.' : '';
    }
    function update(fn) {
      if(!readable) return render();
      try {
        const latest = read();
        // State is refreshed even when the change is refused for a conflict.
        if (fn(latest) === false) {
          state = latest;
          status.textContent = 'Otra pestaña cambió este valor. Se conserva el dato confirmado; vuelve a introducir el valor si quieres cambiarlo.';
          render(); return;
        }
        win.localStorage.setItem(KEY, JSON.stringify(latest));
        state = latest; status.textContent = 'Planificación guardada en este navegador.';
        if (invalidateImport(JSON.stringify(latest))) status.textContent += ' La vista previa se ha cancelado; selecciona de nuevo el archivo.';
      } catch (_) {
        // A failed write must not show unconfirmed data.
        try { state = read(); } catch (_) { readable = false; }
        status.textContent = 'No se pudo guardar. Se conserva la última planificación confirmada.';
      }
      render();
    }
    for(const el of inputs) {
      const key = el.dataset.pdInput;
      el.addEventListener('focus',() => editBaselines.set(el,state.inputs[key]));
      el.addEventListener('blur',() => {
        editBaselines.delete(el);
        // Refresh a focused field if storage changed but no edit was committed.
        if (readable) el.value = state.inputs[key] ?? '';
      });
      el.addEventListener('change',() => {
        const n = valid(key,el.value);
        if(el.validity?.badInput || (el.value !== '' && n === null)) { status.textContent = 'Valor fuera del intervalo permitido; no se ha guardado.'; render(); return; }
        const baseline = editBaselines.has(el) ? editBaselines.get(el) : state.inputs[key];
        update(s => {
          if (s.inputs[key] !== baseline) return false;
          if(n === null) delete s.inputs[key]; else s.inputs[key] = n;
        });
        if (editBaselines.has(el)) editBaselines.set(el,state.inputs[key]);
      });
    }
    for(const el of checks) el.addEventListener('change',() => update(s => {
      const key = el.dataset.pdCheck;
      if(el.checked) s.checks[key] = true; else delete s.checks[key];
    }));
    win.addEventListener('storage',e => {
      if(e.key !== KEY && e.key !== null) return;
      try {
        state = read(); readable = true; render(true);
        status.textContent = 'Planificación actualizada desde otra pestaña. Los cambios de un campo en edición se comprobarán antes de guardar.';
        if (invalidateImport(win.localStorage.getItem(KEY))) status.textContent += ' La vista previa se ha cancelado; selecciona de nuevo el archivo.';
      } catch (_) {
        readable = false; clearImport(); render();
        status.textContent = 'Planificación local ilegible; no se sobrescribirá.';
      }
    });
    doc.getElementById('pd-use-annual').addEventListener('click',() => {
      const expected = routineScenario(state);
      if (!readable || expected.status !== 'complete' || state.inputs.annualKm === expected.annualKm) return;
      const previous = {...state.inputs};
      update(latest => {
        if ([...ROUTINE_KEYS,'annualKm'].some(key=>latest.inputs[key] !== previous[key])) return false;
        latest.inputs.annualKm = expected.annualKm;
      });
    });
    doc.getElementById('pd-reference-save').addEventListener('click',() => update(s => {
      if (!Object.keys(s.inputs).length) throw Error('Sin supuestos');
      s.reference = {...s.inputs};
    }));
    doc.getElementById('pd-reference-remove').addEventListener('click',() => update(s => { delete s.reference; }));
    function download(blob,name) {
      const url = win.URL.createObjectURL(blob);
      const a = doc.createElement('a'); a.href = url; a.download = name;
      doc.body.appendChild(a); a.click(); a.remove(); win.setTimeout(() => win.URL.revokeObjectURL(url),1000);
    }
    let checkedDevice = null;
    const deviceResult = doc.getElementById('pd-device-result');
    const deviceExport = doc.getElementById('pd-device-export');
    doc.getElementById('pd-device-check').addEventListener('click',() => {
      checkedDevice = deviceReport(doc,win);
      deviceResult.textContent = deviceReportText(checkedDevice);
      deviceExport.disabled = false;
    });
    deviceExport.addEventListener('click',() => {
      if(!checkedDevice)return;
      download(new Blob([JSON.stringify(checkedDevice,null,2)],{type:'application/json'}),'mi-tesla-comprobacion-pantalla.json');
    });
    function confirmedForExport() {
      if (!readable) return null;
      try {
        const raw = win.localStorage.getItem(KEY);
        const latest = raw === null ? clean(null) : validatePlan(JSON.parse(raw),false);
        if (invalidateImport(raw)) status.textContent = 'La planificación cambió: selecciona nuevamente el archivo para importarlo.';
        state = latest;
        render(true);
        return latest;
      } catch (_) {
        readable = false; clearImport(); render();
        status.textContent = 'No se puede exportar una planificación ilegible. No se han modificado los datos.';
        return null;
      }
    }
    doc.getElementById('pd-operating-report').addEventListener('click',() => {
      const latest = confirmedForExport();
      if (!latest) return;
      download(new Blob([operatingReport(latest)],{type:'text/plain;charset=utf-8'}),'mi-tesla-comparativa-puma.txt');
    });
    doc.getElementById('pd-report').addEventListener('click',() => {
      const latest = confirmedForExport();
      if (!latest || !latest.reference) return;
      download(new Blob([comparisonReport(latest)],{type:'text/plain;charset=utf-8'}),'mi-tesla-comparacion.txt');
    });
    doc.getElementById('pd-export').addEventListener('click',() => {
      const latest = confirmedForExport();
      if (!latest) return;
      const blob = new Blob([JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...latest},null,2)],{type:'application/json'});
      download(blob,'mi-tesla-planificacion.json');
    });
    render();
  }
  return Object.freeze({KEY,FIELDS,TASKS,PROFILE,MAX_IMPORT_BYTES,clean,valid,validatePlan,parseImport,planChanges,importPreviewText,calculate,routeScenario,routineScenario,homeWindow,subscriptionScenario,ownershipBudget,OPERATING_ROWS,operatingComparison,operatingReport,chartPair,batterySensitivity,energyWorksheet,COMPARISON,compareScenarios,comparisonReport,deviceReport,deviceReportText,mount});
});
