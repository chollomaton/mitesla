'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const p=require('../pre-delivery.js');
const root=path.join(__dirname,'..');
const src=(f)=>fs.readFileSync(path.join(root,f),'utf8');
let count=0;
function test(name,fn){fn();count++;console.log('PASS '+name);}
function calc(inputs){return p.calculate({version:1,inputs});}
test('missing data remains unknown',()=>assert.deepEqual(calc({}),{}));
test('charge energy, grid losses, power and cost',()=>assert.deepEqual(calc({capacity:75,consumption:15,start:20,target:80,efficiency:90,power:10,homeRate:.2,publicRate:.4}),{range:500,batteryEnergy:45,gridEnergy:50,hours:5,homeCost:10,publicCost:20}));
test('zero is not missing',()=>assert.deepEqual(calc({capacity:75,start:50,target:50,efficiency:90,power:5,homeRate:0}),{batteryEnergy:0,gridEnergy:0,hours:0,homeCost:0}));
test('trip reserve and negative theoretical SOC',()=>{const r=calc({distance:500,consumption:20,capacity:75,start:80,reserve:20});assert.equal(r.tripEnergy,100);assert.equal(r.extraEnergy,55);assert.equal(r.tripFeasible,false);assert(r.projectedSoc<0)});
test('trip exact reserve',()=>assert.equal(calc({distance:225,consumption:20,capacity:75,start:80,reserve:20}).tripFeasible,true));
test('zero distance, SOC and reserve',()=>assert.equal(calc({distance:0,consumption:20,capacity:75,start:0,reserve:0}).tripFeasible,true));
test('inverted SOC invalid for charge',()=>assert.deepEqual(calc({capacity:75,start:80,target:20}),{}));
test('annual energy includes grid losses',()=>{const r=calc({annualKm:15000,consumption:15,efficiency:90,homeRate:.2,petrolConsumption:6,petrolPrice:1.6});assert.equal(r.annualEV,500);assert.equal(r.annualPetrol,1440);assert.equal(r.annualDifference,940)});
test('validation rejects null, false, NaN, infinite, negative, oversized, whitespace and unlisted keys',()=>{for(const x of [null,false,NaN,Infinity,-1,999,'  ',''])assert.equal(p.valid('capacity',x),null);assert.equal(p.valid('secret',1),null);assert.equal(p.valid('homeRate',0),0)});
test('export/state allowlist excludes secrets and foreign fields',()=>assert.deepEqual(p.clean(JSON.parse('{"version":1,"inputs":{"capacity":75,"secret":"dummy","__proto__":123},"checks":{"docs":true,"foreign":true},"token":"dummy"}')),{version:1,inputs:{capacity:75},checks:{docs:true}}));
test('unknown version rejected',()=>assert.deepEqual(p.clean({version:2,inputs:{capacity:75}}),{version:1,inputs:{},checks:{}}));
test('mixed annual tariff: 25% public and exact comparison',()=>{const r=calc({annualKm:15000,consumption:15,efficiency:90,homeRate:.2,publicRate:.6,publicShare:25,petrolConsumption:6,petrolPrice:1.6});assert(Math.abs(r.annualMixed-750)<1e-8);assert(Math.abs(r.annualMixedDifference-690)<1e-8)});
test('mixed annual tariff endpoints require only the selected source',()=>{const base={annualKm:10000,consumption:18,efficiency:90};assert.equal(calc({...base,publicShare:0,homeRate:.2}).annualMixed,400);assert.equal(calc({...base,publicShare:100,publicRate:.5}).annualMixed,1000);assert.equal(calc({...base,publicShare:50,homeRate:.2}).annualMixed,undefined);assert.equal(calc({...base,homeRate:.2,publicRate:.5}).annualMixed,undefined)});
test('export/import round trip and zero preservation',()=>{const plan={version:1,inputs:{capacity:75,publicShare:0,homeRate:0},checks:{docs:true}};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan)});
test('strict import rejects foreign files, extra fields, invalid values and future versions',()=>{for(const x of [{version:1,inputs:{},checks:{}},{kind:'MI_TESLA_PLANNING_ONLY',version:2,inputs:{},checks:{}},{kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{},checks:{},token:'synthetic'},{kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{capacity:'75'},checks:{}},{kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{capacity:999},checks:{}},{kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:[],checks:{}},{kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{},checks:{docs:'yes'}}])assert.throws(()=>p.parseImport(JSON.stringify(x)));assert.throws(()=>p.parseImport(' '.repeat(p.MAX_IMPORT_BYTES+1)));assert.throws(()=>p.validatePlan({version:1,inputs:{unknown:1},checks:{}},false));});
const scenario = (overrides={}) => p.routeScenario({version:1,inputs:{capacity:75,consumption:18,start:80,reserve:15,distance:455,routeMargin:10,routeCeiling:80,dcBatteryPower:80,efficiency:90,publicRate:.4,...overrides}});
test('455 km hypothetical route with margin, battery energy, stops and cost',()=>{const r=scenario();assert.equal(r.status,'stopsNeeded');assert.equal(r.stops,1);assert(Math.abs(r.energy-90.09)<1e-8);assert(Math.abs(r.additionalEnergy-41.34)<1e-8);assert(Math.abs(r.chargeMinutes-31.005)<1e-8);assert(Math.abs(r.publicChargeCost-18.3733333333333)<1e-8);assert(Math.abs(r.firstLegKm-r.nextLegKm)<1e-8)});
test('long distance requires multiple theoretical stops',()=>{assert.equal(scenario({distance:1000,routeMargin:0,routeCeiling:65}).stops,4)});
test('exact energy boundary has no false extra stop',()=>{const r=scenario({distance:110,capacity:55,consumption:20,start:60,reserve:20,routeMargin:0});assert.equal(r.status,'direct');assert.equal(r.stops,0);assert.equal(r.additionalEnergy,0);const two=scenario({capacity:50,consumption:20,start:50,reserve:10,routeCeiling:50,routeMargin:0,distance:300});assert.equal(two.stops,2);});
test('start below reserve requires predeparture energy, never on-route stops',()=>{const r=scenario({start:5,reserve:15});assert.equal(r.status,'departureBelowReserve');assert.equal(r.preDepartureEnergy,7.5);assert.equal(r.stops,undefined);assert.equal(r.additionalEnergy,undefined)});
test('ceiling must exceed reserve only when extra energy is required',()=>{assert.equal(scenario({routeCeiling:15}).status,'ceilingInvalid');assert.equal(scenario({routeCeiling:10,distance:0}).status,'direct');assert.equal(scenario({routeCeiling:undefined}).status,'ceilingMissing');});
test('missing margin is not silently treated as a measured value',()=>{assert.equal(scenario({routeMargin:undefined}).status,'incomplete');const r=scenario({routeMargin:0,dcBatteryPower:undefined,efficiency:undefined});assert.equal(r.status,'stopsNeeded');assert.equal(r.chargeMinutes,undefined);assert.equal(r.publicChargeCost,undefined);});
test('free charging and zero distance preserved',()=>{assert.equal(scenario({distance:0,publicRate:0}).publicChargeCost,0);assert.equal(scenario({publicRate:0}).publicChargeCost,0)});
test('1000 deterministic route envelopes satisfy energy balance and minimality',()=>{let seed=20261225;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let i=0;i<1000;i++){const capacity=30+random()*100,reserve=5+random()*35,start=reserve+random()*(100-reserve),routeCeiling=reserve+5+random()*(95-reserve),distance=random()*3000,consumption=5+random()*55,routeMargin=random()*100;const r=scenario({capacity,reserve,start,routeCeiling,distance,consumption,routeMargin});const first=capacity*(start-reserve)/100,leg=capacity*(routeCeiling-reserve)/100;assert(r.energy<=first+r.stops*leg+1e-8);if(r.stops>0){assert(r.energy>first+(r.stops-1)*leg-1e-8);assert(r.additionalEnergy>0);}else assert.equal(r.additionalEnergy,0);assert(r.firstLegKm>=0);}});
test('input and output route bindings exist',()=>{const html=src('index.html');const fields=[...html.matchAll(/data-pd-route="([^"]+)"/g)].map(x=>x[1]);for(const k of Object.keys(scenario()).filter(k=>k!=='status'))assert(fields.includes(k),k);assert(html.includes('id="pd-route-note"'));});
test('DOM bindings cover complete field and checklist list',()=>{const html=src('index.html');assert.deepEqual([...html.matchAll(/data-pd-input="([^"]+)"/g)].map(x=>x[1]).sort(),Object.keys(p.FIELDS).sort());assert.deepEqual([...html.matchAll(/data-pd-check="([^"]+)"/g)].map(x=>x[1]).sort(),p.TASKS.map(x=>x[0]).sort());assert(html.includes('src="pre-delivery.js"'));assert(html.includes('Solo planificación local'));});
test('module never calls the network, canonical API or credential storage',()=>{const s=src('pre-delivery.js');assert(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|sessionStorage|DATOS)\b/.test(s.replace(/^\/\*.*?\*\//s,'')));});
const handlers={};const deleted=[];
const scope='https://chollomaton.github.io/mitesla/sw.js';
const context={URL,Response,Promise,self:{location:{href:scope,origin:new URL(scope).origin},addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}},registration:{}},caches:{keys:async()=>['discoteca-v1','miagenda-v2','mitesla-estatica-old','mitesla-estatica-2026.12.25-pre-delivery-v2.2'],delete:async k=>deleted.push(k),open:async()=>({addAll:async()=>{}})}};
vm.createContext(context);vm.runInContext(src('sw.js'),context);
test('PWA shell includes all critical scripts and no private data',()=>{assert(context.APP_SHELL.includes('./app.js'));assert(context.APP_SHELL.includes('./pre-delivery.js'));for(const asset of context.APP_SHELL){assert(!/datos|canonical|auth/.test(asset));assert(fs.existsSync(path.resolve(root,asset)));}});
test('cache scope excludes neighboring app assets and API',()=>{for(const x of ['/discoteca/app.js','/mitesla/datos.json','/canonical/system/authority','/mitesla/auth/session'])assert(context.esApi(new URL(x,scope)),x);assert(!context.esApi(new URL('/mitesla/pre-delivery.js',scope)));});
test('version pins match',()=>assert(src('app.js').includes(context.CACHE_VERSION)));
function mockMount(initial){
  const events={},store=new Map([[p.KEY,initial],[ 'mitesla-datos','synthetic sentinel']]),elements=new Map();let writes=0,failWrite=false;
  function element(id){if(!elements.has(id)){const e={hidden:false,textContent:'',value:'',files:[], listeners:{},addEventListener(k,f){this.listeners[k]=f;}};elements.set(id,e)}return elements.get(id);}
  const panel=element('pre-delivery');panel.querySelectorAll=()=>[];
  const doc={getElementById:element};
  const win={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('quota');writes++;store.set(k,v)}},addEventListener:(k,f)=>events[k]=f};
  p.mount(doc,win);
  return {element,store,events,writes:()=>writes,fail:()=>{failWrite=true},select:async text=>{const el=element('pd-import-file');el.files=[{size:text.length,text:async()=>text}];await el.listeners.change()},act:id=>element(id).listeners.click()};
}
const initial=JSON.stringify({version:1,inputs:{capacity:75},checks:{docs:true}});
const imported=JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{capacity:80,publicShare:0},checks:{}});
async function importFlow(){
  let m=mockMount(initial);await m.select(imported);assert.equal(m.writes(),0);assert.equal(m.element('pd-import-apply').hidden,false);m.act('pd-import-cancel');assert.equal(m.writes(),0);assert.equal(m.store.get(p.KEY),initial);count++;console.log('PASS preview and cancel do not write');
  m=mockMount(initial);await m.select(imported);m.act('pd-import-apply');assert.equal(m.writes(),1);assert.equal(JSON.parse(m.store.get(p.KEY)).inputs.capacity,80);assert.equal(m.store.get('mitesla-datos'),'synthetic sentinel');count++;console.log('PASS apply replaces only local planning');
  m=mockMount(initial);await m.select(imported);m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));m.act('pd-import-apply');assert.equal(m.writes(),0);assert.equal(JSON.parse(m.store.get(p.KEY)).inputs.capacity,77);count++;console.log('PASS stale import refuses concurrent edit');
  m=mockMount(initial);await m.select(imported);m.fail();m.act('pd-import-apply');assert.equal(m.writes(),0);assert.equal(m.store.get(p.KEY),initial);count++;console.log('PASS quota failure preserves previous plan');
  m=mockMount('not-json');await m.select(imported);assert.equal(m.writes(),0);assert.match(m.element('pd-status').textContent,/ilegible/);count++;console.log('PASS malformed stored plan is protected');
  m=mockMount(initial);await m.select('{"kind":"not-planning"}');assert.equal(m.writes(),0);assert.equal(m.element('pd-import-apply').hidden,true);count++;console.log('PASS invalid import refuses writes');
}
(async()=>{await importFlow();let completed;handlers.activate({waitUntil:p=>completed=p});await completed;assert.deepEqual(deleted,['mitesla-estatica-old']);console.log('PASS actual activation preserves neighboring caches');count++;
const input={version:1,inputs:{capacity:75,consumption:15,start:20,target:80,efficiency:90,power:10,homeRate:.2,publicRate:.4,distance:250,reserve:20,annualKm:15000,petrolConsumption:6,petrolPrice:1.6}};
Object.assign(input.inputs,{routeMargin:10,routeCeiling:80,dcBatteryPower:80});
for(let i=0;i<1000;i++){p.calculate(input);p.routeScenario(input);}
const t=performance.now();for(let i=0;i<100000;i++){p.calculate(input);p.routeScenario(input);}
console.log(JSON.stringify({checks:count,benchmark:{iterations:100000,elapsedMs:Math.round((performance.now()-t)*100)/100,scope:'calculate + routeScenario, Node only; not browser'}}));
})().catch(e=>{console.error(e);process.exitCode=1});
