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
test('visual comparisons preserve zero and unknown, scale without fictitious values',()=>{
  assert.deepEqual(p.chartPair(1875,625,true),{complete:true,values:[1875,625],widths:[75,25]});
  assert.deepEqual(p.chartPair(0,0),{complete:true,values:[0,0],widths:[0,0]});
  assert.deepEqual(p.chartPair(0,100),{complete:true,values:[0,100],widths:[0,100]});
  assert.deepEqual(p.chartPair(100,undefined),{complete:false,values:[100,undefined],widths:[0,0]});
  for(const x of [null,false,-1,NaN,Infinity,'10'])assert.deepEqual(p.chartPair(x,20),{complete:false,values:[undefined,20],widths:[0,0]});
});
const routineFixture={routineWeeklyKm:200,routineWeeks:48,longTripKm:900,longTripsYear:12,consumption:15,efficiency:90,power:10,homeRate:.2};
const routinePlan=inputs=>({version:1,inputs,checks:{}});
test('routine annual mileage separates ordinary driving from additional round trips',()=>{
  const r=p.routineScenario(routinePlan(routineFixture));
  assert.equal(r.status,'complete');assert.equal(r.routineAnnualKm,9600);assert.equal(r.longAnnualKm,10800);assert.equal(r.annualKm,20400);assert.equal(r.monthlyKm,1700);
  assert.equal(r.weeklyBatteryKwh,30);assert(Math.abs(r.weeklyGridKwh-100/3)<1e-8);assert(Math.abs(r.weeklyHomeHours-10/3)<1e-8);assert(Math.abs(r.weeklyHomeCost-20/3)<1e-8);
});
test('routine partial input does not invent annual mileage, rates or efficiency',()=>{
  const r=p.routineScenario(routinePlan({routineWeeklyKm:200,routineWeeks:48,consumption:15}));
  assert.equal(r.routineAnnualKm,9600);assert.equal(r.weeklyBatteryKwh,30);assert.equal(r.annualKm,undefined);assert.equal(r.weeklyGridKwh,undefined);assert.equal(r.status,'incomplete');
});
test('routine explicit zero, whole counts, and annual budget limit',()=>{
  let r=p.routineScenario(routinePlan({routineWeeklyKm:0,routineWeeks:0,longTripKm:0,longTripsYear:0,consumption:15,efficiency:90,power:10,homeRate:0}));
  assert.equal(r.status,'complete');assert.equal(r.annualKm,0);assert.equal(r.weeklyHomeCost,0);
  r=p.routineScenario(routinePlan({routineWeeklyKm:2000,routineWeeks:52,longTripKm:10000,longTripsYear:120}));
  assert.equal(r.status,'overLimit');assert.equal(r.annualKm,1304000);assert.equal(r.monthlyKm,undefined);
  assert.equal(p.valid('routineWeeks',52.5),null);assert.equal(p.valid('longTripsYear',.5),null);assert.equal(p.valid('routineWeeklyKm',.5),null);
  assert.throws(()=>p.validatePlan(routinePlan({longTripsYear:1.5}),false));
});
test('routine changes round trip through export and reference without changing confirmed annual budget',()=>{
  const plan=routinePlan({...routineFixture,annualKm:15000});
  assert.equal(p.routineScenario(plan).annualKm,20400);assert.equal(p.calculate(plan).annualEV,500);
  assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);
  assert.deepEqual(p.planChanges(routinePlan({}),routinePlan({longTripsYear:0})),[{section:'inputs',key:'longTripsYear',before:undefined,after:0}]);
});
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
const home=(v={})=>p.homeWindow({version:1,inputs:{capacity:75,start:20,target:80,efficiency:90,power:5,homeHours:12,cheapHours:6,homeRate:.30,cheapRate:.10,...v}});
const subscription=(v={})=>p.subscriptionScenario({version:1,inputs:{publicMonthlyKwh:80,publicRate:.55,memberRate:.40,membershipFee:12,...v}});
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
test('home window allocates cheaper hours then normal hours',()=>{const r=home();assert.equal(r.status,'fits');near(r.required,50);near(r.delivered,50);near(r.cheapEnergy,30);near(r.otherEnergy,20);near(r.cost,9);near(r.saving,6);near(r.projectedSoc,80);near(r.hours,10);});
test('home window shortfall costs only reachable energy',()=>{const r=home({homeHours:6,cheapHours:3});assert.equal(r.status,'shortfall');near(r.delivered,30);near(r.remaining,20);near(r.projectedSoc,56);near(r.cost,6);});
test('home allocation avoids nominal cheap tariff when normal rate lower',()=>{const r=home({homeRate:.1,cheapRate:.3});near(r.otherEnergy,30);near(r.cheapEnergy,20);near(r.cost,9);near(r.saving,-4);});
test('impossible time or SOC combinations rejected',()=>{assert.equal(home({cheapHours:13}).status,'hoursInvalid');assert.equal(home({target:10}).status,'targetInvalid');assert.equal(home({power:undefined}).status,'incomplete');});
test('home scenario preserves free and zero availability, unknown rates stay unknown',()=>{let r=home({homeHours:0,cheapHours:0,homeRate:undefined,cheapRate:undefined});assert.equal(r.status,'shortfall');assert.equal(r.cost,0);assert.equal(r.projectedSoc,20);r=home({cheapHours:12,cheapRate:0,homeRate:undefined});assert.equal(r.cost,0);assert.equal(r.cheapEnergy,50);r=home({cheapRate:undefined});assert.equal(r.cost,undefined);near(r.delivered,50);});
test('subscription exact break even and monthly difference',()=>{let r=subscription();near(r.breakEven,80);near(r.standard,44);near(r.member,44);assert.equal(r.status,'equal');r=subscription({publicMonthlyKwh:100});near(r.difference,3);near(r.annualDifference,36);assert.equal(r.status,'memberLower');});
test('subscription no savings when tariff not discounted',()=>{const r=subscription({memberRate:.6});assert.equal(r.breakEven,undefined);assert.equal(r.status,'standardLower');});
test('subscription derives monthly grid kWh only from complete annual assumptions',()=>{let r=subscription({publicMonthlyKwh:undefined,annualKm:15000,consumption:18,efficiency:90,publicShare:40});near(r.monthlyEnergy,100);assert.equal(r.source,'annual');r=subscription({publicMonthlyKwh:0,annualKm:15000,consumption:18,efficiency:90,publicShare:40});assert.equal(r.monthlyEnergy,0);assert.equal(r.source,'manual');assert.equal(r.member,12);assert.equal(subscription({publicMonthlyKwh:undefined}).monthlyEnergy,undefined);});
test('subscription free fee tariff and missing assumptions kept distinct',()=>{let r=subscription({membershipFee:0,memberRate:0});assert.equal(r.breakEven,0);assert.equal(r.member,0);assert(r.difference>0);r=subscription({memberRate:undefined});assert.equal(r.standard,undefined);assert.equal(r.status,'incomplete');});
test('new scenario fields survive strict export/import without altering old states',()=>{const plan={version:1,inputs:{homeHours:6,cheapHours:0,cheapRate:0,publicMonthlyKwh:0,memberRate:.4,membershipFee:0},checks:{}};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);assert.deepEqual(p.validatePlan({version:1,inputs:{capacity:75},checks:{}},false),{version:1,inputs:{capacity:75},checks:{}});});
test('1000 deterministic window and subscription energy/cost scenarios',()=>{let seed=20261225;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let i=0;i<1000;i++){const homeHours=random()*48,cheapHours=random()*homeHours,power=.1+random()*20,homeRate=random(),cheapRate=random();const r=home({homeHours,cheapHours,power,homeRate,cheapRate});near(r.cheapEnergy+r.otherEnergy,r.delivered);near(r.required,r.delivered+r.remaining);assert(r.cheapEnergy<=cheapHours*power+1e-8);assert(r.otherEnergy<=(homeHours-cheapHours)*power+1e-8);assert(r.projectedSoc<=80+1e-8);near(r.cost,r.cheapEnergy*cheapRate+r.otherEnergy*homeRate);const monthly=random()*1000,base=random(),memberRate=random(),fee=random()*100;const q=subscription({publicMonthlyKwh:monthly,publicRate:base,memberRate,membershipFee:fee});near(q.difference,monthly*(base-memberRate)-fee);if(base>memberRate)near(q.breakEven*(base-memberRate),fee);else assert.equal(q.breakEven,undefined);}});
test('home and subscription output DOM bindings complete',()=>{const html=src('index.html');for(const [attr,result] of [['data-pd-home',home()],['data-pd-subscription',subscription()]])for(const [k,v] of Object.entries(result))if(typeof v==='number')assert(html.includes(attr+'="'+k+'"'),k);});
const budget=(v={})=>p.ownershipBudget({version:1,inputs:{annualKm:15000,consumption:15,efficiency:90,publicShare:25,homeRate:.2,publicRate:.6,insuranceAnnual:600,taxAnnual:100,maintenanceAnnual:150,parkingAnnual:0,otherAnnual:60,tireSetCost:800,tireLifeKm:40000,chargerSetup:900,deliveryExtras:100,...v}});
test('ownership budget separates recurring, initial and per-km costs',()=>{const r=budget();assert.equal(r.status,'complete');near(r.energyAnnual,750);near(r.fixedAnnual,910);near(r.tireAnnual,300);near(r.annualTotal,1960);near(r.monthlyTotal,1960/12);near(r.perKm,1960/15000);near(r.setupTotal,1000);near(r.firstYear,2960)});
test('missing or invalid recurring amounts never create a complete budget',()=>{for(const k of ['insuranceAnnual','taxAnnual','maintenanceAnnual','parkingAnnual','otherAnnual','tireSetCost','tireLifeKm','publicShare','annualKm']){const r=budget({[k]:undefined});assert.equal(r.status,'incomplete',k);assert.equal(r.annualTotal,undefined,k);assert.equal(r.firstYear,undefined,k)}assert.equal(budget({insuranceAnnual:-1}).status,'incomplete');});
test('one-off unknown preserves recurring calculation; zero initial costs explicit',()=>{let r=budget({chargerSetup:undefined});assert.equal(r.status,'complete');assert.equal(r.setupTotal,undefined);assert.equal(r.firstYear,undefined);r=budget({chargerSetup:0,deliveryExtras:0});near(r.firstYear,r.annualTotal);});
test('ownership zero km does not divide by zero; zero tire cost does not require life',()=>{let r=budget({annualKm:0,tireSetCost:0,tireLifeKm:undefined});near(r.energyAnnual,0);near(r.tireAnnual,0);near(r.annualTotal,910);assert.equal(r.perKm,undefined);r=budget({tireSetCost:0,tireLifeKm:undefined});near(r.annualTotal,1660);});
test('no hidden subscription or purchase amount included in annual budget',()=>{assert.deepEqual(budget({memberRate:0,membershipFee:500,publicMonthlyKwh:5000}),budget())});
test('budget arithmetic 1000 deterministic scenarios',()=>{let seed=20261225;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let i=0;i<1000;i++){const annualKm=random()*100000,insuranceAnnual=random()*2000,tireLifeKm=10000+random()*100000,tireSetCost=random()*2000,chargerSetup=random()*10000,deliveryExtras=random()*10000;const r=budget({annualKm,insuranceAnnual,tireLifeKm,tireSetCost,chargerSetup,deliveryExtras});assert.equal(r.status,'complete');near(r.annualTotal,r.energyAnnual+insuranceAnnual+310+tireSetCost*annualKm/tireLifeKm);near(r.monthlyTotal*12,r.annualTotal);near(r.firstYear-r.annualTotal,chargerSetup+deliveryExtras);near(r.perKm*annualKm,r.annualTotal);}});
const pumaFixture={annualKm:15000,consumption:15,efficiency:90,publicShare:25,homeRate:.2,publicRate:.6,
  insuranceAnnual:600,taxAnnual:100,maintenanceAnnual:150,parkingAnnual:0,otherAnnual:60,tireSetCost:800,tireLifeKm:40000,
  petrolConsumption:6,petrolPrice:1.6,pumaInsurance:500,pumaTax:100,pumaMaintenance:350,pumaParking:0,pumaOther:60,pumaTireCost:600,pumaTireLifeKm:40000};
const operating=v=>p.operatingComparison(routinePlan({...pumaFixture,...v}));
const opRows=r=>Object.fromEntries(r.rows.map(row=>[row.key,row]));
test('annual charging breakdown preserves grid balance and separate costs',()=>{
  let r=calc(pumaFixture);near(r.annualGridKwh,2500);near(r.annualHomeKwh,1875);near(r.annualPublicKwh,625);near(r.annualHomeCost,375);near(r.annualPublicCost,375);near(r.annualMixed,750);
  r=calc({...pumaFixture,homeRate:undefined});assert.equal(r.annualHomeCost,undefined);near(r.annualPublicCost,375);assert.equal(r.annualMixed,undefined);
  r=calc({...pumaFixture,publicShare:0,publicRate:undefined});near(r.annualPublicKwh,0);near(r.annualPublicCost,0);near(r.annualMixed,500);
  r=calc({...pumaFixture,publicShare:100,homeRate:undefined});near(r.annualHomeKwh,0);near(r.annualHomeCost,0);near(r.annualMixed,1500);
});
test('Puma and Tesla share annual mileage and separate each recurring cost',()=>{
  const r=operating({}),rows=opRows(r);assert(r.complete);assert.equal(r.annualKm,15000);
  near(rows.annual.tesla,1960);near(rows.annual.puma,2675);near(rows.annual.delta,715);
  near(rows.monthly.delta,715/12);near(rows.perKm.delta,715/15000);near(rows.tires.puma,225);near(rows.tires.tesla,300);
  assert.deepEqual(operating({chargerSetup:1234,deliveryExtras:9876,memberRate:.01,membershipFee:499}),r);
});
test('Puma missing or invalid values never become zero or a complete comparison',()=>{
  for(const key of ['annualKm','petrolConsumption','petrolPrice','pumaInsurance','pumaTax','pumaMaintenance','pumaParking','pumaOther','pumaTireCost','pumaTireLifeKm']){
    const r=operating({[key]:undefined}),rows=opRows(r);assert(!r.complete,key);assert.equal(rows.annual.puma,undefined,key);assert.equal(rows.annual.delta,undefined,key);
  }
  const r=operating({insuranceAnnual:undefined});assert(!r.complete);assert.equal(opRows(r).annual.tesla,undefined);near(opRows(r).annual.puma,2675);
  assert(!operating({pumaInsurance:-1}).complete);
});
test('zero Puma costs and zero annual distance are legitimate, never divide by zero',()=>{
  let r=operating({annualKm:0,pumaTireCost:0,pumaTireLifeKm:undefined});assert(r.complete);let rows=opRows(r);near(rows.annual.puma,1010);near(rows.energy.puma,0);near(rows.tires.puma,0);assert.equal(rows.perKm.puma,undefined);assert.equal(rows.perKm.delta,undefined);
  r=operating({petrolConsumption:0,pumaInsurance:0,pumaTax:0,pumaMaintenance:0,pumaOther:0,pumaTireCost:0,pumaTireLifeKm:undefined});rows=opRows(r);assert(r.complete);near(rows.annual.puma,0);near(rows.annual.delta,-1960);
});
test('Puma fields round trip with their zero and reference; report is labelled and private',()=>{
  const plan=routinePlan({...pumaFixture,pumaParking:0});plan.reference={pumaInsurance:0};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);
  const report=p.operatingReport({...plan,token:'secret-marker'});assert.match(report,/Total anual .*Tesla: 1960.*Puma: 2675.*Diferencia: 715/);assert(!report.includes('secret-marker'));assert.match(p.operatingReport(routinePlan({})),/incompleto/);
  assert.throws(()=>p.validatePlan(routinePlan({pumaTireLifeKm:0}),false));assert.throws(()=>p.validatePlan(routinePlan({pumaInsurance:20001}),false));
});
test('operating comparison arithmetic across 1000 deterministic use scenarios',()=>{
  let seed=20261226;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<1000;i++){
    const annualKm=random()*100000,pumaInsurance=random()*20000,pumaTireCost=random()*10000,pumaTireLifeKm=1+random()*199999,publicShare=random()*100;
    const r=operating({annualKm,pumaInsurance,pumaTireCost,pumaTireLifeKm,publicShare}),rows=opRows(r);
    assert(r.complete);near(rows.annual.puma,annualKm*.06*1.6+pumaInsurance+510+pumaTireCost*annualKm/pumaTireLifeKm);
    assert(Math.abs(rows.annual.delta-rows.monthly.delta*12)<1e-6);
    assert(Math.abs(rows.annual.delta-rows.perKm.delta*annualKm)<1e-6);
  }
});
test('operating comparison has every row and column bound to its own section',()=>{
  const html=src('index.html');const section=html.split('id="pd-section-puma"')[1].split('</details>')[0];
  for(const [key] of p.OPERATING_ROWS)for(const col of ['tesla','puma','delta'])assert(section.includes('data-pd-operating="'+key+':'+col+'"'));
  assert(section.includes('id="pd-operating-report"'));
});
test('new budget and maintenance values round trip strictly',()=>{const plan={version:1,inputs:{insuranceAnnual:0,tireSetCost:900,tireLifeKm:40000,chargerSetup:1200},checks:{manual:true,tires:true,service:true,chargingCheck:true}};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);assert.throws(()=>p.validatePlan({...plan,inputs:{tireLifeKm:0}},false))});
test('budget result bindings cover all outputs',()=>{const html=src('index.html');for(const [k,v] of Object.entries(budget()))if(typeof v==='number')assert(html.includes('data-pd-budget="'+k+'"'),k);});
const comparisonRows=raw=>Object.fromEntries(p.compareScenarios(raw).map(row=>[row.key,row]));
test('scenario reference and current are independent and missing metrics stay missing',()=>{const state={version:1,inputs:{capacity:75,consumption:15,start:20,target:80,efficiency:90,homeRate:.2},reference:{capacity:75,consumption:20,start:20,target:80,efficiency:90,homeRate:.4},checks:{docs:true}};const original=JSON.stringify(state);const rows=comparisonRows(state);near(rows.range.current,500);near(rows.range.reference,375);near(rows.range.delta,125);near(rows.homeCost.delta,-10);assert.equal(rows.annualTotal.delta,undefined);assert.equal(JSON.stringify(state),original);});
test('comparison preserves zero and does not invent a reference',()=>{let rows=comparisonRows({version:1,inputs:{capacity:75,start:50,target:50,efficiency:90,homeRate:0}});assert.equal(rows.homeCost.current,0);assert.equal(rows.homeCost.reference,undefined);assert.equal(rows.homeCost.delta,undefined);rows=comparisonRows({version:1,inputs:{capacity:75,start:50,target:50,efficiency:90,homeRate:0},reference:{capacity:75,start:50,target:50,efficiency:90,homeRate:0}});assert.equal(rows.homeCost.delta,0);});
test('reference round trip preserves baseline and blocks unauthorized fields',()=>{const plan={version:1,inputs:{capacity:75},checks:{docs:true},reference:{capacity:80,homeRate:0}};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);for(const reference of [{},{secret:1},{capacity:'75'},{capacity:999},[],null,{reference:{capacity:80}}])assert.throws(()=>p.validatePlan({...plan,reference},false));assert.deepEqual(p.clean({...plan,reference:{capacity:80,secret:1}}).reference,{capacity:80});});
test('comparison report uses fixed labels, numeric values and no secrets',()=>{const report=p.comparisonReport({version:1,inputs:{capacity:75,consumption:15},reference:{capacity:60,consumption:15,secret:'synthetic-secret'}});assert.match(report,/Autonomía teórica .*Referencia: 400.*Actual: 500.*Diferencia: 100/);assert.match(report,/Sin dato/);assert(!report.includes('synthetic-secret'));});
test('comparison row bindings and nine disclosure groups are complete',()=>{const html=src('index.html');for(const [key] of p.COMPARISON)for(const col of ['reference','current','delta'])assert(html.includes('data-pd-compare="'+key+':'+col+'"'));for(const group of ['delivery','charge','travel','budget','puma','maintenance','battery','compare','files'])assert(html.includes('id="pd-section-'+group+'"'));});
const sensitivity=(v={})=>p.batterySensitivity({version:1,inputs:{capacity:75,consumption:15,retentionPct:90,consumptionVariation:20,start:80,reserve:20,annualKm:15000,efficiency:90,publicShare:25,homeRate:.2,publicRate:.6,...v}});
test('capacity retention and three consumption scenarios remain independent',()=>{const r=sensitivity();near(r.retainedCapacity,67.5);near(r.capacityLoss,7.5);near(r.centralRange,450);near(r.rangeLoss,50);near(r.reserveRange,270);near(r.lowConsumption,12);near(r.highConsumption,18);near(r.lowConsumptionRange,562.5);near(r.highConsumptionRange,375);near(r.centralEnergyCost,750);near(r.lowEnergyCost,600);near(r.highEnergyCost,900);});
test('zero retained capacity and zero variation are explicit hypotheses',()=>{let r=sensitivity({retentionPct:0,consumptionVariation:0});near(r.centralRange,0);near(r.lowConsumptionRange,0);near(r.highConsumptionRange,0);near(r.rangeLoss,500);near(r.highEnergyCost,750);r=sensitivity({retentionPct:100,consumptionVariation:0});near(r.centralRange,500);near(r.rangeLoss,0);near(r.highConsumptionRange,500);});
test('unknown retention, variation, tariff and reserve remain unknown',()=>{let r=sensitivity({retentionPct:undefined});assert.equal(r.retainedCapacity,undefined);assert.equal(r.centralRange,undefined);assert.equal(r.highConsumptionRange,undefined);near(r.highEnergyCost,900);r=sensitivity({consumptionVariation:undefined,publicRate:undefined,reserve:undefined});near(r.centralRange,450);assert.equal(r.lowConsumption,undefined);assert.equal(r.centralEnergyCost,undefined);assert.equal(r.reserveRange,undefined);r=sensitivity({start:10,reserve:20});near(r.reserveRange,0);});
test('central energy cost remains available without variation and independent of retained capacity',()=>{near(sensitivity({consumptionVariation:undefined,retentionPct:0}).centralEnergyCost,750);assert.equal(sensitivity({consumptionVariation:81}).highEnergyCost,undefined);near(sensitivity({retentionPct:0}).highEnergyCost,sensitivity({retentionPct:100}).highEnergyCost);});
test('1000 deterministic sensitivity scenarios preserve range and energy ordering',()=>{let seed=20261225;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let i=0;i<1000;i++){const capacity=1+random()*149,consumption=5+random()*55,retentionPct=random()*100,consumptionVariation=random()*80;const r=sensitivity({capacity,consumption,retentionPct,consumptionVariation});near(r.retainedCapacity+r.capacityLoss,capacity);near(r.centralRange+r.rangeLoss,capacity/consumption*100);assert(r.lowConsumptionRange>=r.centralRange-1e-8);assert(r.highConsumptionRange<=r.centralRange+1e-8);assert(r.lowEnergyCost<=r.centralEnergyCost+1e-8);assert(r.highEnergyCost>=r.centralEnergyCost-1e-8);}});
const worksheet=(v={})=>p.energyWorksheet({version:1,inputs:{consumption:15,efficiency:90,sampleKm:100,sampleDriveKwh:16,sampleGridKwh:50,sampleStoredKwh:45,...v}});
test('manual worksheet uses separate trip and charge intervals and differences',()=>{const r=worksheet();assert.equal(r.driveStatus,'calculated');assert.equal(r.chargeStatus,'calculated');near(r.driveConsumption,16);near(r.driveDelta,1);near(r.chargeEfficiency,90);near(r.chargeLoss,5);near(r.efficiencyDelta,0);});
test('manual worksheet rejects zero denominators and inconsistent energy without inventing results',()=>{let r=worksheet({sampleKm:0,sampleGridKwh:0,sampleStoredKwh:0});assert.equal(r.driveStatus,'zeroDistance');assert.equal(r.chargeStatus,'zeroGrid');assert.equal(r.driveConsumption,undefined);assert.equal(r.chargeEfficiency,undefined);r=worksheet({sampleStoredKwh:51});assert.equal(r.chargeStatus,'inconsistent');assert.equal(r.chargeLoss,undefined);assert.equal(r.driveStatus,'calculated');r=worksheet({sampleKm:Number.MIN_VALUE});assert.equal(r.driveStatus,'unusable');assert.equal(r.driveConsumption,undefined);});
test('zero manual energy and absent baseline are handled independently',()=>{let r=worksheet({sampleDriveKwh:0,sampleStoredKwh:0,consumption:undefined,efficiency:undefined});near(r.driveConsumption,0);near(r.chargeEfficiency,0);assert.equal(r.driveDelta,undefined);assert.equal(r.efficiencyDelta,undefined);r=worksheet({sampleKm:undefined,sampleGridKwh:undefined});assert.equal(r.driveStatus,'incomplete');assert.equal(r.chargeStatus,'incomplete');});
test('battery and worksheet allowlists round-trip; measurements never enter annual or historical outputs',()=>{const plan={version:1,inputs:{capacity:75,retentionPct:0,consumptionVariation:0,sampleKm:100,sampleDriveKwh:16,sampleGridKwh:50,sampleStoredKwh:45},checks:{}};assert.deepEqual(p.parseImport(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...plan})),plan);assert.deepEqual(p.calculate(plan),p.calculate({version:1,inputs:{capacity:75}}));assert.throws(()=>p.validatePlan({...plan,inputs:{retentionPct:101}},false));assert.throws(()=>p.validatePlan({...plan,inputs:{sampleKm:-1}},false));});
test('battery comparison and worksheet bindings match computed outputs',()=>{const html=src('index.html');for(const [attr,result] of [['data-pd-battery',sensitivity()],['data-pd-worksheet',worksheet()]])for(const [k,v] of Object.entries(result))if(typeof v==='number')assert(html.includes(attr+'="'+k+'"'),k);const rows=comparisonRows({version:1,inputs:{capacity:75,consumption:15,retentionPct:90,consumptionVariation:20},reference:{capacity:75,consumption:15,retentionPct:100,consumptionVariation:20}});near(rows.centralRange.delta,-50);near(rows.highConsumptionRange.current,375);});
test('DOM bindings cover complete field and checklist list',()=>{const html=src('index.html');assert.deepEqual([...html.matchAll(/data-pd-input="([^"]+)"/g)].map(x=>x[1]).sort(),Object.keys(p.FIELDS).sort());assert.deepEqual([...html.matchAll(/data-pd-check="([^"]+)"/g)].map(x=>x[1]).sort(),p.TASKS.map(x=>x[0]).sort());assert(html.includes('src="pre-delivery.js"'));assert(html.includes('Solo planificación local'));});
test('module never calls the network, canonical API or credential storage',()=>{const s=src('pre-delivery.js');assert(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|sessionStorage|DATOS)\b/.test(s.replace(/^\/\*.*?\*\//s,'')));});
const handlers={};const deleted=[];
const scope='https://chollomaton.github.io/mitesla/sw.js';
const context={URL,Response,Promise,self:{location:{href:scope,origin:new URL(scope).origin},addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}},registration:{}},caches:{keys:async()=>['discoteca-v1','miagenda-v2','mitesla-estatica-old','mitesla-estatica-2026.12.29-pre-delivery-v2.14-studio'],delete:async k=>deleted.push(k),open:async()=>({addAll:async()=>{}})}};
vm.createContext(context);vm.runInContext(src('sw.js'),context);
test('PWA shell includes all critical scripts and no private data',()=>{assert(context.APP_SHELL.includes('./app.js'));assert(context.APP_SHELL.includes('./pre-delivery.js'));for(const asset of context.APP_SHELL){assert(!/datos|canonical|auth/.test(asset));assert(fs.existsSync(path.resolve(root,asset)));}});
test('cache scope excludes neighboring app assets and API',()=>{for(const x of ['/discoteca/app.js','/mitesla/datos.json','/canonical/system/authority','/mitesla/auth/session'])assert(context.esApi(new URL(x,scope)),x);assert(!context.esApi(new URL('/mitesla/pre-delivery.js',scope)));});
test('static cache is a closed manifest and rejects unknown assets or query strings',()=>{
  for(const x of ['/mitesla/auth/private.js','/mitesla/backup/export.png','/mitesla/not-in-manifest.js','/mitesla/app.js?secret=synthetic'])assert(context.esApi(new URL(x,scope)),x);
  assert(!context.esApi(new URL('/mitesla/vendor/leaflet/images/marker-icon.png',scope)));
});
test('single non-overlay offline status and consistent red bolt branding',()=>{
  const html=src('index.html');assert.equal((html.match(/id="banda-offline"/g)||[]).length,1);
  assert.match(html,/<div id="network-status"[^>]+><span id="banda-offline"/);
  assert(!html.includes('class="banda-flotante banda-offline"'));
  const logos=[...html.matchAll(/<svg class="logo-badge"[^>]*fill="#d92332"[^>]*>/g)];assert.equal(logos.length,2);
});
test('version pins match',()=>assert(src('app.js').includes(context.CACHE_VERSION)));
test('import diff distinguishes zero, unset, reference and unchecked',()=>{
  const a={version:1,inputs:{capacity:75,homeRate:0},reference:{capacity:70},checks:{docs:true}};
  const b={version:1,inputs:{capacity:80,publicShare:0},checks:{insurance:true}};
  const rows=p.planChanges(a,b);
  assert.deepEqual(rows,[{section:'inputs',key:'capacity',before:75,after:80},{section:'inputs',key:'homeRate',before:0,after:undefined},{section:'inputs',key:'publicShare',before:undefined,after:0},{section:'reference',key:'capacity',before:70,after:undefined},{section:'checks',key:'docs',before:true,after:false},{section:'checks',key:'insurance',before:false,after:true}]);
  const preview=p.importPreviewText(rows,{homeRate:'Tarifa casa'});
  assert.match(preview,/Tarifa casa: 0 → Sin dato/);assert.match(preview,/publicShare: Sin dato → 0/);
  assert.match(preview,/Referencia de comparación/);assert.match(preview,/Completado → Pendiente/);
  assert.equal(p.planChanges(a,{...a,checks:{...a.checks,charge:false}}).length,0);
  assert.throws(()=>p.planChanges(a,{...b,token:'never'}));
});
function mockMount(initial){
  const events={},store=new Map([[p.KEY,initial],[ 'mitesla-datos','synthetic sentinel']]),elements=new Map();let writes=0,failWrite=false;const downloads=[];
  function element(id){if(!elements.has(id)){const e={hidden:false,textContent:'',value:'',files:[], listeners:{},focus(){this.focused=true},scrollIntoView(){this.scrolled=true},addEventListener(k,f){this.listeners[k]=f;}};elements.set(id,e)}return elements.get(id);}
  const input=element('capacity');input.dataset={pdInput:'capacity'};
  const panel=element('pre-delivery');panel.querySelectorAll=selector=>selector==='[data-pd-input]'?[input]:[];
  const jump=element('jump-budget');jump.dataset={pdJump:'budget'};
  element('pd-glance').querySelectorAll=()=>[jump];
  element('pd-section-budget').querySelector=()=>element('budget-summary');
  const doc={getElementById:element,body:{dataset:{presentation:"auto"},appendChild(){}},createElement:()=>({click(){},remove(){}})};
  const win={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('quota');writes++;store.set(k,v)}},addEventListener:(k,f)=>events[k]=f,URL:{createObjectURL:blob=>{downloads.push(blob);return 'blob:fixture'},revokeObjectURL(){}},setTimeout:()=>{}};
  p.mount(doc,win);
  return {element,store,events,downloads,writes:()=>writes,fail:()=>{failWrite=true},select:async text=>{const el=element('pd-import-file');el.files=[{size:text.length,text:async()=>text}];await el.listeners.change()},act:id=>element(id).listeners.click()};
}
test('overview opens target section directly without storage writes',()=>{
  const m=mockMount(JSON.stringify({version:1,inputs:{},checks:{}}));m.act('jump-budget');
  assert.equal(m.element('pre-delivery').open,true);assert.equal(m.element('pd-section-budget').open,true);assert(m.element('budget-summary').focused);assert.equal(m.writes(),0);
});
const initial=JSON.stringify({version:1,inputs:{capacity:75},checks:{docs:true}});
const imported=JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{capacity:80,publicShare:0},checks:{}});
test('device report reads only planning key, never exports stored contents',()=>{
  let reads=[];const doc={body:{dataset:{presentation:'coche'}},documentElement:{scrollWidth:390}};
  const win={innerWidth:390,innerHeight:844,isSecureContext:true,navigator:{onLine:false,serviceWorker:{controller:null}},matchMedia:()=>({matches:false}),localStorage:{getItem:k=>{reads.push(k);return initial}}};
  const r=p.deviceReport(doc,win);assert.deepEqual(reads,[p.KEY]);assert.equal(r.presentation,'tesla');assert.equal(r.horizontalFit,true);assert.equal(r.onlineSignal,false);assert.equal(r.serviceWorkerControlled,false);assert.equal(r.planningStorage,'readable');
  assert(!JSON.stringify(r).includes('capacity'));assert(!JSON.stringify(r).includes('docs'));assert.match(p.deviceReportText(r),/no valida conexión con Tesla/);
});
test('unavailable capabilities are unknown, invalid planning does not leak values',()=>{
  const doc={documentElement:{scrollWidth:500}};const win={innerWidth:320,innerHeight:640,navigator:{},localStorage:{getItem(){throw Error('denied')}}};
  let r=p.deviceReport(doc,win);assert.equal(r.horizontalFit,false);assert.equal(r.secureContext,null);assert.equal(r.serviceWorkerSupported,false);assert.equal(r.serviceWorkerControlled,null);assert.equal(r.planningStorage,'unavailable');
  win.localStorage.getItem=()=>'{"private":"do-not-export"}';r=p.deviceReport(doc,win);assert.equal(r.planningStorage,'invalid');assert(!JSON.stringify(r).includes('do-not-export'));
});
test('planner shortcut opens and focuses summary without writes; progress matches checklist',()=>{
  const m=mockMount(initial);m.act('pd-open-planner');assert.equal(m.element('pre-delivery').open,true);
  assert(m.element('pd-summary').focused);assert(m.element('pd-summary').scrolled);assert.equal(m.element('pd-progress-bar').value,1);assert.equal(m.element('pd-progress-bar').max,11);assert.equal(m.writes(),0);
});
test('routine budget apply is explicit, limited to annualKm, and a repeat does not write',()=>{
  const plan={version:1,inputs:{...routineFixture,annualKm:15000},checks:{docs:true},reference:{annualKm:10000}};
  const m=mockMount(JSON.stringify(plan));assert.equal(m.element('pd-use-annual').disabled,false);assert.equal(m.writes(),0);
  m.act('pd-use-annual');assert.deepEqual(JSON.parse(m.store.get(p.KEY)),{...plan,inputs:{...plan.inputs,annualKm:20400}});assert.equal(m.writes(),1);
  assert(m.element('pd-use-annual').disabled);m.act('pd-use-annual');assert.equal(m.writes(),1);assert.equal(m.store.get('mitesla-datos'),'synthetic sentinel');
});
test('routine budget apply rejects stale source values or a stale annual budget',()=>{
  const plan=routinePlan({...routineFixture,annualKm:15000});
  for(const [key,value] of [['longTripsYear',5],['annualKm',17000]]){
    const m=mockMount(JSON.stringify(plan));const external={...plan,inputs:{...plan.inputs,[key]:value}};m.store.set(p.KEY,JSON.stringify(external));
    m.act('pd-use-annual');assert.equal(m.writes(),0);assert.deepEqual(JSON.parse(m.store.get(p.KEY)),external);assert.match(m.element('pd-status').textContent,/Otra pestaña/);
  }
  const m=mockMount(JSON.stringify(plan));m.fail();m.act('pd-use-annual');assert.equal(m.writes(),0);assert.deepEqual(JSON.parse(m.store.get(p.KEY)),plan);
});
test('overview distinguishes unavailable data and actual zero',()=>{
  const m=mockMount(JSON.stringify({version:1,inputs:{},checks:{docs:true}}));assert.equal(m.element('pd-overview-delivery').textContent,'1 / 11');assert.equal(m.element('pd-overview-range').textContent,'Sin datos');
  const direct=mockMount(JSON.stringify(routinePlan({capacity:75,consumption:15,start:80,reserve:20,distance:0,routeMargin:0})));assert.equal(direct.element('pd-overview-stops').textContent,'0');
  const corrupt=mockMount('malformed');assert.equal(corrupt.element('pd-overview-delivery').textContent,'No disponible');assert.equal(corrupt.element('pd-overview-range').textContent,'No disponible');
});
test('reference save and removal preserve current plan and other storage',()=>{const m=mockMount(initial);m.act('pd-reference-save');let plan=JSON.parse(m.store.get(p.KEY));assert.deepEqual(plan.reference,{capacity:75});assert.deepEqual(plan.checks,{docs:true});plan.inputs.capacity=80;m.store.set(p.KEY,JSON.stringify(plan));m.events.storage({key:p.KEY});assert.equal(JSON.parse(m.store.get(p.KEY)).reference.capacity,75);m.act('pd-reference-save');assert.equal(JSON.parse(m.store.get(p.KEY)).reference.capacity,80);m.act('pd-reference-remove');plan=JSON.parse(m.store.get(p.KEY));assert.equal(plan.reference,undefined);assert.equal(plan.inputs.capacity,80);assert.equal(m.store.get('mitesla-datos'),'synthetic sentinel');});
test('reference save uses latest confirmed values and fails safely on quota',()=>{const m=mockMount(initial);m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));m.act('pd-reference-save');assert.equal(JSON.parse(m.store.get(p.KEY)).reference.capacity,77);const before=m.store.get(p.KEY);m.fail();m.act('pd-reference-remove');assert.equal(m.store.get(p.KEY),before);});
test('focused draft survives an unrelated storage event and merges into latest plan',()=>{
  const m=mockMount(initial),el=m.element('capacity');el.listeners.focus();el.value='80';
  m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:75,consumption:18},checks:{docs:true}}));m.events.storage({key:p.KEY});
  assert.equal(el.value,'80');el.listeners.change();el.listeners.blur();
  assert.deepEqual(JSON.parse(m.store.get(p.KEY)).inputs,{capacity:80,consumption:18});assert.equal(m.writes(),1);
});
test('same-field conflict refuses stale draft and displays confirmed value',()=>{
  const m=mockMount(initial),el=m.element('capacity');el.listeners.focus();el.value='80';
  m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));m.events.storage({key:p.KEY});
  assert.equal(el.value,'80');el.listeners.change();el.listeners.blur();
  assert.equal(m.writes(),0);assert.equal(Number(el.value),77);assert.match(m.element('pd-status').textContent,/Otra pestaña/);
});
test('stale same-field edit is rejected even before storage event delivery',()=>{
  const m=mockMount(initial),el=m.element('capacity');el.listeners.focus();el.value='80';
  m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));el.listeners.change();
  assert.equal(m.writes(),0);assert.equal(Number(el.value),77);
});
test('invalid numeric browser input cannot silently clear confirmed planning',()=>{
  const m=mockMount(initial),el=m.element('capacity');el.listeners.focus();el.value='';el.validity={badInput:true};el.listeners.change();
  assert.equal(m.writes(),0);assert.equal(Number(el.value),75);assert.match(m.element('pd-status').textContent,/intervalo permitido/);
});
test('invalid external storage disables mutable controls and export; valid storage recovers',()=>{
  const m=mockMount(initial),el=m.element('capacity');m.store.set(p.KEY,'invalid');m.events.storage({key:p.KEY});
  assert(el.disabled);assert(m.element('pd-export').disabled);assert(m.element('pd-import-file').disabled);
  m.store.set(p.KEY,initial);m.events.storage({key:p.KEY});assert(!el.disabled);assert(!m.element('pd-export').disabled);assert.equal(Number(el.value),75);assert.equal(m.writes(),0);
});
async function importFlow(){
  {const m=mockMount(JSON.stringify(routinePlan(pumaFixture)));
  m.store.set(p.KEY,JSON.stringify(routinePlan({...pumaFixture,pumaInsurance:0})));m.act('pd-operating-report');
  assert.match(await m.downloads[0].text(),/Puma: 2175/);assert.equal(m.writes(),0);
  m.store.set(p.KEY,'malformed');m.act('pd-operating-report');assert.equal(m.downloads.length,1);assert(m.element('pd-operating-report').disabled);
  count++;console.log('PASS operating report reloads confirmed values and refuses unreadable planning');}

  let m=mockMount(initial);await m.select(imported);assert.equal(m.writes(),0);assert.equal(m.element('pd-import-apply').hidden,false);m.act('pd-import-cancel');assert.equal(m.writes(),0);assert.equal(m.store.get(p.KEY),initial);count++;console.log('PASS preview and cancel do not write');
  m=mockMount(initial);await m.select(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',...JSON.parse(initial)}));assert.match(m.element('pd-import-preview').textContent,/No hay cambios/);assert(m.element('pd-import-apply').hidden);m.act('pd-import-apply');assert.equal(m.writes(),0);count++;console.log('PASS identical import is a no-op');
  m=mockMount(initial);await m.select(imported);assert.match(m.element('pd-import-preview').textContent,/capacity: 75 → 80/);assert.match(m.element('pd-import-preview').textContent,/publicShare: Sin dato → 0/);
  m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));m.events.storage({key:p.KEY});assert(m.element('pd-import-apply').hidden);assert.match(m.element('pd-status').textContent,/vista previa se ha cancelado/);m.act('pd-import-apply');assert.equal(m.writes(),0);count++;console.log('PASS external revision cancels exact preview');
  m=mockMount(initial);await m.select(imported);m.element('capacity').listeners.focus();m.element('capacity').value='77';m.element('capacity').listeners.change();assert(m.element('pd-import-apply').hidden);assert.equal(JSON.parse(m.store.get(p.KEY)).inputs.capacity,77);assert.equal(m.writes(),1);count++;console.log('PASS local edit cancels exact preview');
  m=mockMount(initial);const file=m.element('pd-import-file');let release;file.files=[{size:imported.length,text:()=>new Promise(r=>release=r)}];const selection=file.listeners.change();m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));release(imported);await selection;assert(m.element('pd-import-apply').hidden);assert.match(m.element('pd-status').textContent,/cambió durante la lectura/);assert.equal(m.writes(),0);count++;console.log('PASS asynchronous preview refuses changed baseline');
  m=mockMount(initial);m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},reference:{capacity:70,consumption:10},checks:{}}));m.act('pd-export');assert.equal(JSON.parse(await m.downloads[0].text()).inputs.capacity,77);m.act('pd-report');assert.match(await m.downloads[1].text(),/Referencia: 700/);assert.equal(m.writes(),0);count++;console.log('PASS downloads refresh confirmed state without writes');
  m=mockMount(initial);m.store.set(p.KEY,'malformed');m.act('pd-export');assert.equal(m.downloads.length,0);assert(m.element('pd-export').disabled);assert.equal(m.store.get(p.KEY),'malformed');assert.equal(m.writes(),0);count++;console.log('PASS export refuses corrupt current storage');
  m=mockMount(initial);await m.select(imported);m.act('pd-import-apply');assert.equal(m.writes(),1);assert.equal(JSON.parse(m.store.get(p.KEY)).inputs.capacity,80);assert.equal(m.store.get('mitesla-datos'),'synthetic sentinel');count++;console.log('PASS apply replaces only local planning');
  m=mockMount(initial);await m.select(imported);m.store.set(p.KEY,JSON.stringify({version:1,inputs:{capacity:77},checks:{}}));m.act('pd-import-apply');assert.equal(m.writes(),0);assert.equal(JSON.parse(m.store.get(p.KEY)).inputs.capacity,77);count++;console.log('PASS stale import refuses concurrent edit');
  m=mockMount(initial);await m.select(imported);m.fail();m.act('pd-import-apply');assert.equal(m.writes(),0);assert.equal(m.store.get(p.KEY),initial);count++;console.log('PASS quota failure preserves previous plan');
  m=mockMount('not-json');await m.select(imported);assert.equal(m.writes(),0);assert.match(m.element('pd-status').textContent,/ilegible/);count++;console.log('PASS malformed stored plan is protected');
  m=mockMount(initial);await m.select('{"kind":"not-planning"}');assert.equal(m.writes(),0);assert.equal(m.element('pd-import-apply').hidden,true);count++;console.log('PASS invalid import refuses writes');
}
(async()=>{await importFlow();let completed;handlers.activate({waitUntil:p=>completed=p});await completed;assert.deepEqual(deleted,['mitesla-estatica-old']);console.log('PASS actual activation preserves neighboring caches');count++;
const input={version:1,inputs:{capacity:75,consumption:15,start:20,target:80,efficiency:90,power:10,homeRate:.2,publicRate:.4,distance:250,reserve:20,annualKm:15000,petrolConsumption:6,petrolPrice:1.6}};
Object.assign(input.inputs,{routeMargin:10,routeCeiling:80,dcBatteryPower:80,homeHours:8,cheapHours:4,cheapRate:.1,publicMonthlyKwh:50,memberRate:.3,membershipFee:5,publicShare:25,insuranceAnnual:600,taxAnnual:100,maintenanceAnnual:150,parkingAnnual:0,otherAnnual:60,tireSetCost:800,tireLifeKm:40000,chargerSetup:900,deliveryExtras:100,retentionPct:90,consumptionVariation:20,sampleKm:100,sampleDriveKwh:16,sampleGridKwh:50,sampleStoredKwh:45,...routineFixture});
for(let i=0;i<1000;i++){p.calculate(input);p.routeScenario(input);p.homeWindow(input);p.subscriptionScenario(input);p.ownershipBudget(input);p.batterySensitivity(input);p.energyWorksheet(input);p.routineScenario(input);}
const t=performance.now();for(let i=0;i<100000;i++){p.calculate(input);p.routeScenario(input);p.homeWindow(input);p.subscriptionScenario(input);p.ownershipBudget(input);p.batterySensitivity(input);p.energyWorksheet(input);p.routineScenario(input);}
const elapsed=Math.round((performance.now()-t)*100)/100;
const compareInput={...input,reference:{...input.inputs,homeRate:.3,consumption:18}};const cStart=performance.now();for(let i=0;i<10000;i++)p.compareScenarios(compareInput);
console.log(JSON.stringify({comparisonBenchmark:{iterations:10000,elapsedMs:Math.round((performance.now()-cStart)*100)/100,scope:'Node only; two scenario comparison'}}));
const opStart=performance.now();for(let i=0;i<10000;i++)p.operatingComparison(routinePlan(pumaFixture));
console.log(JSON.stringify({operatingBenchmark:{iterations:10000,elapsedMs:Math.round((performance.now()-opStart)*100)/100,scope:'Node only; two vehicles with 10 rows'}}));
console.log(JSON.stringify({checks:count,benchmark:{iterations:100000,elapsedMs:elapsed,scope:'calculate + route + home + subscription + ownership + battery + worksheet + routine, Node only; not browser'}}));
})().catch(e=>{console.error(e);process.exitCode=1});
