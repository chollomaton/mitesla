'use strict';
// Local only. No real API, no personal profile. Fails if Chromium cannot start.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const {lanzarChromium,PROJECT_ROOT}=require('./helpers/browser');
const allowed=new Set(['index.html','app.js','pre-delivery.js','visual-v2.css','assets/model-y-studio.webp','assets/charging-studio.webp','assets/journeys-studio.webp','sw.js','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','vendor/leaflet/leaflet.css','vendor/leaflet/leaflet.js','vendor/leaflet/images/layers.png','vendor/leaflet/images/layers-2x.png','vendor/leaflet/images/marker-icon.png','vendor/leaflet/images/marker-icon-2x.png','vendor/leaflet/images/marker-shadow.png']);
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
(async()=>{
  const browser=await lanzarChromium();
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://localhost');const name=u.pathname.replace(/^\/mitesla\//,'')||'index.html';
    if(!u.pathname.startsWith('/mitesla/')||!allowed.has(name)){res.writeHead(404);res.end('Not found');return;}
    res.setHeader('content-type',types[path.extname(name)]);res.end(await fs.readFile(path.join(PROJECT_ROOT,name)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/mitesla/';
  try{
    for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
      const ctx=await browser.newContext({viewport,acceptDownloads:true});
      const errors=[];const network=[];
      await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():(network.push(r.request().url()),r.abort()));
      const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+'synthetic-setup');
      await page.evaluate(async()=>{for(const name of ['discoteca-fixture','miagenda-fixture','mitesla-estatica-fixture-old']){const cache=await caches.open(name);await cache.put('/synthetic-cache-marker',new Response(name));}});
      const t=performance.now();await page.goto(base);await page.locator('#pre-delivery > summary').click();const startup=performance.now()-t;
      await page.locator('[data-pd-jump=charge]').focus();await page.locator('[data-pd-jump=charge]').press('Enter');
      assert(await page.locator('#pd-section-charge').evaluate(e=>e.open));
      assert.equal(await page.evaluate(()=>document.activeElement.parentElement.id),'pd-section-charge');
      for(const group of ['travel','budget','puma','maintenance','battery','compare','files'])await page.locator('#pd-section-'+group+' > summary').click();
      const before=await page.evaluate(()=>localStorage.getItem('mitesla-datos'));
      for(const [k,v] of Object.entries({capacity:75,consumption:15,start:20,target:80,efficiency:90,power:10,homeRate:.2,publicRate:.4,distance:225,reserve:20})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-result="range"]').textContent(),'500');
      assert.equal(await page.locator('#pd-overview-range').textContent(),'500 km');
      assert.equal(await page.locator('[data-pd-result="homeCost"]').textContent(),'10');
      for(const [k,v] of Object.entries({start:80,distance:455,routeMargin:10,routeCeiling:80,dcBatteryPower:80})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-route="stops"]').textContent(),'1');
      assert.match(await page.locator('#pd-route-note').textContent(),/Mínimo teórico/);
      for(const [k,v] of Object.entries({start:20,homeHours:4,cheapHours:2,cheapRate:.1,publicMonthlyKwh:80,memberRate:.3,membershipFee:5})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-home="projectedSoc"]').textContent(),'68');
      assert.equal(await page.locator('[data-pd-home="cost"]').textContent(),'6');
      assert.match(await page.locator('#pd-home-note').textContent(),/no cabe/);
      assert.equal(await page.locator('[data-pd-subscription="difference"]').textContent(),'3');
      assert.match(await page.locator('#pd-subscription-note').textContent(),/menor coste/);


      for(const [k,v] of Object.entries({annualKm:15000,publicShare:25,insuranceAnnual:600,taxAnnual:100,maintenanceAnnual:150,parkingAnnual:0,otherAnnual:60,tireSetCost:800,tireLifeKm:40000,chargerSetup:900,deliveryExtras:100})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-budget="annualTotal"]').textContent(),new Intl.NumberFormat('es-ES').format(1835));
      assert.equal(await page.locator('[data-pd-budget="firstYear"]').textContent(),new Intl.NumberFormat('es-ES').format(2835));
      assert.equal(await page.locator('#pd-overview-budget').textContent(),new Intl.NumberFormat('es-ES').format(1835)+' €');
      for(const [k,v] of Object.entries({routineWeeklyKm:200,routineWeeks:48,longTripKm:900,longTripsYear:12})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-routine="annualKm"]').textContent(),new Intl.NumberFormat('es-ES').format(20400));
      assert.equal(await page.locator('[data-pd-input="annualKm"]').inputValue(),'15000');
      await page.locator('#pd-use-annual').click();assert.equal(await page.locator('[data-pd-input="annualKm"]').inputValue(),'20400');
      assert(await page.locator('#pd-use-annual').isDisabled());
      await page.locator('[data-pd-input="annualKm"]').fill('15000');await page.locator('[data-pd-input="annualKm"]').press('Tab');
      assert.equal(await page.locator('[data-pd-budget="annualTotal"]').textContent(),new Intl.NumberFormat('es-ES').format(1835));

      assert.equal(await page.locator('[data-pd-operating="annual:puma"]').textContent(),'—');
      for(const [k,v] of Object.entries({petrolConsumption:6,petrolPrice:1.6,pumaInsurance:500,pumaTax:100,pumaMaintenance:350,pumaParking:0,pumaOther:60,pumaTireCost:600,pumaTireLifeKm:40000})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      const format=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(n);
      assert.equal(await page.locator('[data-pd-result="annualGridKwh"]').textContent(),format(2500));
      assert.equal(await page.locator('[data-pd-result="annualHomeKwh"]').textContent(),format(1875));
      assert.equal(await page.locator('[data-pd-result="annualPublicKwh"]').textContent(),format(625));
      assert.equal(await page.locator('[data-pd-operating="annual:tesla"]').textContent(),format(1835));
      assert.equal(await page.locator('[data-pd-operating="annual:puma"]').textContent(),format(2675));
      assert.equal(await page.locator('[data-pd-operating="annual:delta"]').textContent(),format(840));
      assert.equal(await page.locator('[data-pd-chart-value=home]').textContent(),format(1875)+' kWh');
      assert.equal(await page.locator('[data-pd-chart-value=public]').textContent(),format(625)+' kWh');
      assert.equal(await page.locator('[data-pd-chart-bar=home]').evaluate(el=>el.style.width),'75%');
      assert.equal(await page.locator('[data-pd-chart-bar=public]').evaluate(el=>el.style.width),'25%');
      assert.equal(await page.locator('[data-pd-chart-value=tesla]').textContent(),format(1835)+' €');
      assert.equal(await page.locator('[data-pd-chart-value=puma]').textContent(),format(2675)+' €');
      assert.equal(await page.locator('[data-pd-chart-bar=puma]').evaluate(el=>el.style.width),'100%');
      await page.locator('[data-pd-input="pumaParking"]').fill('');await page.locator('[data-pd-input="pumaParking"]').press('Tab');
      assert.equal(await page.locator('[data-pd-operating="annual:puma"]').textContent(),'—');
      assert.equal(await page.locator('[data-pd-chart-value=puma]').textContent(),'Sin datos');
      assert.equal(await page.locator('[data-pd-chart-bar=puma]').evaluate(el=>el.style.width),'0%');
      assert.equal(await page.locator('[data-pd-chart-bar=tesla]').evaluate(el=>el.style.width),'0%');
      await page.locator('[data-pd-input="pumaParking"]').fill('0');await page.locator('[data-pd-input="pumaParking"]').press('Tab');
      const [opReport]=await Promise.all([page.waitForEvent('download'),page.locator('#pd-operating-report').click()]);
      assert.match(await fs.readFile(await opReport.path(),'utf8'),/Tesla: 1835.*Puma: 2675.*Diferencia: 840/);
      assert.equal(await page.evaluate(()=>localStorage.getItem('mitesla-datos')),before);
      await page.locator('[data-pd-check="manual"]').check();
      assert.match(await page.locator('#pd-progress').textContent(),/^1 de 11/);
      await page.locator('[data-pd-check="docs"]').check();
      assert.match(await page.locator('#pd-progress').textContent(),/^2 de 11/);
      assert.equal(await page.evaluate(()=>localStorage.getItem('mitesla-datos')),before);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
      for(const [k,v] of Object.entries({retentionPct:90,consumptionVariation:20,sampleKm:100,sampleDriveKwh:16,sampleGridKwh:50,sampleStoredKwh:45})){
        const el=page.locator('[data-pd-input="'+k+'"]');await el.fill(String(v));await el.press('Tab');
      }
      assert.equal(await page.locator('[data-pd-battery="centralRange"]').textContent(),'450');
      assert.equal(await page.locator('[data-pd-battery="highConsumptionRange"]').textContent(),'375');
      assert.equal(await page.locator('[data-pd-worksheet="driveConsumption"]').textContent(),'16');
      assert.equal(await page.locator('[data-pd-worksheet="chargeEfficiency"]').textContent(),'90');
      await page.locator('[data-pd-input="sampleStoredKwh"]').fill('51');await page.locator('[data-pd-input="sampleStoredKwh"]').press('Tab');
      assert.equal(await page.locator('[data-pd-worksheet="chargeEfficiency"]').textContent(),'—');
      await page.locator('[data-pd-input="sampleStoredKwh"]').fill('45');await page.locator('[data-pd-input="sampleStoredKwh"]').press('Tab');
      await page.locator('#pd-reference-save').click();
      assert.equal(await page.locator('[data-pd-compare="range:reference"]').textContent(),'500');
      await page.locator('[data-pd-input="consumption"]').fill('20');await page.locator('[data-pd-input="consumption"]').press('Tab');
      assert.equal(await page.locator('[data-pd-compare="range:current"]').textContent(),'375');
      assert.equal(await page.locator('[data-pd-compare="range:delta"]').textContent(),'-125');
      const [report]=await Promise.all([page.waitForEvent('download'),page.locator('#pd-report').click()]);
      assert.match(await fs.readFile(await report.path(),'utf8'),/Referencia: 500.*Actual: 375.*Diferencia: -125/);
      await page.locator('[data-pd-input="consumption"]').fill('15');await page.locator('[data-pd-input="consumption"]').press('Tab');
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#pd-export').click()]);
      const data=JSON.parse(await fs.readFile(await download.path(),'utf8'));assert.equal(data.kind,'MI_TESLA_PLANNING_ONLY');assert.equal(data.inputs.capacity,75);assert.equal(data.reference.capacity,75);assert.equal(data.reference.consumption,15);assert.equal(data.reference.retentionPct,90);assert.equal(data.inputs.pumaParking,0);assert.equal(data.reference.pumaInsurance,500);
      await page.locator('#pd-import-file').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,inputs:{...data.inputs,capacity:80}}))});
      await page.locator('#pd-import-preview').waitFor({state:'visible'});
      assert.equal(await page.locator('[data-pd-input="capacity"]').inputValue(),'75');
      assert.match(await page.locator('#pd-import-preview').textContent(),/1 cambio/);
      assert.match(await page.locator('#pd-import-preview').textContent(),/75 → 80/);
      await page.locator('#pd-import-cancel').click();
      assert.equal(await page.locator('[data-pd-input="capacity"]').inputValue(),'75');
      await page.locator('#pd-import-file').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,inputs:{...data.inputs,capacity:80}}))});
      await page.locator('#pd-import-apply').click();
      assert.equal(await page.locator('[data-pd-input="capacity"]').inputValue(),'80');
      await page.locator('[data-pd-input="capacity"]').fill('75');await page.locator('[data-pd-input="capacity"]').press('Tab');
      assert.equal(await page.evaluate(()=>localStorage.getItem('mitesla-datos')),before);
      await page.locator('#pd-import-file').setInputFiles({name:'same.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
      await page.locator('#pd-import-preview').waitFor({state:'visible'});
      assert.match(await page.locator('#pd-import-preview').textContent(),/No hay cambios/);
      assert(!(await page.locator('#pd-import-apply').isVisible()));
      await page.locator('#pd-import-cancel').click();
      // Same-document synthetic storage change simulates an interleaved update before storage event delivery.
      await page.evaluate(()=>{const key='mitesla-pre-delivery-v1';const v=JSON.parse(localStorage.getItem(key));v.inputs.capacity=78;localStorage.setItem(key,JSON.stringify(v));});
      const [fresh]=await Promise.all([page.waitForEvent('download'),page.locator('#pd-export').click()]);
      assert.equal(JSON.parse(await fs.readFile(await fresh.path(),'utf8')).inputs.capacity,78);
      await page.locator('[data-pd-input="capacity"]').fill('75');await page.locator('[data-pd-input="capacity"]').press('Tab');
      // Actual storage events from a second page; no real user profile.
      const second=await ctx.newPage();await second.goto(base);await second.locator('#pre-delivery > summary').click();await second.locator('#pd-section-charge > summary').click();
      const capacity=page.locator('[data-pd-input="capacity"]');
      await capacity.fill('76');
      await second.locator('[data-pd-input="consumption"]').fill('16');await second.locator('[data-pd-input="consumption"]').press('Tab');
      await page.waitForFunction(()=>document.querySelector('[data-pd-input="consumption"]').value==='16');
      assert.equal(await capacity.inputValue(),'76');await capacity.press('Tab');
      await second.waitForFunction(()=>document.querySelector('[data-pd-input="capacity"]').value==='76');
      await capacity.fill('79');
      await second.locator('[data-pd-input="capacity"]').fill('77');await second.locator('[data-pd-input="capacity"]').press('Tab');
      await page.waitForFunction(()=>document.getElementById('pd-status').textContent.includes('otra pestaña'));
      assert.equal(await capacity.inputValue(),'79');await capacity.press('Tab');
      assert.equal(await capacity.inputValue(),'77');assert.match(await page.locator('#pd-status').textContent(),/Otra pestaña/);
      assert.equal(await second.locator('[data-pd-input="capacity"]').inputValue(),'77');
      await second.close();
      await capacity.fill('75');await capacity.press('Tab');
      await page.locator('[data-pd-input="consumption"]').fill('15');await page.locator('[data-pd-input="consumption"]').press('Tab');
      assert.equal(await page.evaluate(()=>localStorage.getItem('mitesla-datos')),before);
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
      const cacheNames=await page.evaluate(()=>caches.keys());assert(cacheNames.includes('discoteca-fixture'));assert(cacheNames.includes('miagenda-fixture'));assert(!cacheNames.includes('mitesla-estatica-fixture-old'));
      const benchmark=await page.evaluate(()=>{const el=document.querySelector('[data-pd-input=capacity]');const times=[];for(let i=0;i<35;i++){const start=performance.now();el.value=String(75+i%2);el.dispatchEvent(new Event('change',{bubbles:true}));void document.documentElement.scrollWidth;if(i>=5)times.push(performance.now()-start);}times.sort((a,b)=>a-b);return {samples:times.length,p50Ms:times[14],p95Ms:times[28],scope:'synthetic DOM change + render + forced layout, warmed; not INP'};});
      assert.equal(await capacity.inputValue(),'75');
      await ctx.setOffline(true);for(const asset of ['charging','journeys'])assert(await page.evaluate(async a=>(await fetch('assets/'+a+'-studio.webp')).ok,asset),'offline local asset '+asset);const offlineStart=performance.now();await page.reload();await page.locator('#pre-delivery > summary').click();await page.locator('#pd-section-charge > summary').click();await page.locator('#pd-section-compare > summary').click();assert.equal(await page.locator('[data-pd-compare="range:reference"]').textContent(),'500');
      assert.equal(await page.locator('[data-pd-input="capacity"]').inputValue(),'75');
      assert.equal(await page.locator('[data-pd-result="range"]').textContent(),'500');
      await page.locator('#pd-section-puma > summary').click();assert.equal(await page.locator('[data-pd-operating="annual:puma"]').textContent(),format(2675));
      assert(await page.locator('#no-car-welcome img').evaluate(async img=>{await img.decode();return img.complete&&img.naturalWidth===1320;}),'Offline hero image');
      assert.equal(await page.locator('#no-car-welcome').evaluate(el=>getComputedStyle(el).display),'grid');
      assert.equal(await page.locator('[data-pd-chart-value=puma]').textContent(),format(2675)+' €');
      assert.deepEqual(errors,[]);assert(!network.some(u=>/oauth|vehicles|vehicle_data|command/i.test(u)));
      console.log(JSON.stringify({viewport,startupMs:Math.round(startup),status:'PASS',offline:true,offlineReloadMs:Math.round(performance.now()-offlineStart),multiTab:true,neighborCachesPreserved:true,benchmark,zeroTeslaCalls:true}));
      await ctx.close();
    }
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exit(1)});
