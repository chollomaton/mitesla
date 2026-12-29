'use strict';
// Synthetic fixture only, no real profile, no actual Tesla/API connectivity.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {lanzarChromium,PROJECT_ROOT}=require('./helpers/browser');
const allowed=new Set(['index.html','app.js','pre-delivery.js','visual-v2.css','assets/model-y-studio.webp','assets/charging-studio.webp','assets/journeys-studio.webp','sw.js','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','vendor/leaflet/leaflet.css','vendor/leaflet/leaflet.js','vendor/leaflet/images/layers.png','vendor/leaflet/images/layers-2x.png','vendor/leaflet/images/marker-icon.png','vendor/leaflet/images/marker-icon-2x.png','vendor/leaflet/images/marker-shadow.png']);
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const sizes=[['small',320,640],['mobile',390,844],['tablet',768,1024],['desktop',1440,900],['tesla',1920,1080]];
const fixture={version:1,inputs:{capacity:75,consumption:15,start:20,target:80,efficiency:90,power:10,homeRate:.2,publicRate:.4,annualKm:15000,publicShare:25,insuranceAnnual:600,taxAnnual:100,maintenanceAnnual:150,parkingAnnual:0,otherAnnual:60,tireSetCost:800,tireLifeKm:40000,petrolConsumption:6,petrolPrice:1.6,pumaInsurance:500,pumaTax:100,pumaMaintenance:350,pumaParking:0,pumaOther:60,pumaTireCost:600,pumaTireLifeKm:40000},checks:{docs:true,insurance:true,charge:true}};
function emitCapture(name,buffer){
  const b64=buffer.toString('base64');
  console.log('VISUAL_CAPTURE '+JSON.stringify({name,bytes:buffer.length,sha256:crypto.createHash('sha256').update(buffer).digest('hex'),chunks:Math.ceil(b64.length/3000)}));
  for(let i=0;i<b64.length;i+=3000)console.log('VISUAL_CHUNK '+name+' '+(i/3000)+' '+b64.slice(i,i+3000));
}
(async()=>{
  const browser=await lanzarChromium();
  // Real origin instead of file://, whose storage semantics vary by browser.
  // SW behavior is covered by the separate offline browser suite.
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://localhost');const name=u.pathname.replace(/^\/mitesla\//,'')||'index.html';
    if(!u.pathname.startsWith('/mitesla/')||!allowed.has(name)){res.writeHead(404);res.end('Not found');return;}
    res.setHeader('content-type',types[path.extname(name)]);res.end(await fs.readFile(path.join(PROJECT_ROOT,name)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/mitesla/';
  try{
    for(const [name,width,height] of sizes)for(const scheme of ['light','dark']){
      const ctx=await browser.newContext({viewport:{width,height},colorScheme:scheme,reducedMotion:'reduce',serviceWorkers:'block'});
      const page=await ctx.newPage();const errors=[];const network=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():(network.push(r.request().url()),r.abort()));
      await page.addInitScript(({plan,origin})=>{if(location.origin===origin&&!localStorage.getItem('mitesla-pre-delivery-v1'))localStorage.setItem('mitesla-pre-delivery-v1',JSON.stringify(plan));},{plan:fixture,origin:new URL(base).origin});
      await page.goto(base);
      await page.locator('#no-car-welcome img').evaluate(img=>img.decode());
      assert.equal(await page.locator('#no-car-welcome img').evaluate(img=>img.naturalWidth),1320);
      assert(await page.locator('#no-car-welcome').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
      if(name==='desktop')assert(await page.locator('#mt-page-title').isVisible());
      assert(await page.locator('#pd-glance').isVisible());
      assert.equal(await page.locator('#pre-delivery').evaluate(e=>e.open),false);
      assert.equal(await page.locator('#pd-overview-delivery').textContent(),'3 / 11');
      assert.equal(await page.locator('#pd-overview-range').textContent(),'500 km');
      assert(await page.locator('#pd-glance svg').count()===4);
      assert(await page.locator('.pd-overview button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth)));
      if(name!=='tesla'){
        await page.locator('[data-pd-jump=charge]').focus();await page.locator('[data-pd-jump=charge]').press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement.parentElement.id),'pd-section-charge');
        assert(await page.locator('#pre-delivery').evaluate(e=>e.open));
        await page.locator('#pre-delivery > summary').click();
        await page.locator('#pd-section-charge').evaluate(e=>e.open=false);
        await page.evaluate(()=>scrollTo(0,0));
      }
      if((name==='mobile'&&scheme==='light')||(name==='desktop'&&scheme==='dark'))emitCapture(name+'-start',await page.screenshot({type:'jpeg',quality:70,animations:'disabled',scale:'css'}));

      if(name==='tesla'){
        await page.evaluate(()=>mostrar('ajustes'));await page.selectOption('#presentation-mode','coche');
        await page.waitForFunction(()=>document.body.dataset.presentation==='coche'&&localStorage.getItem('mitesla-presentation')==='coche');
        assert.equal(await page.locator('#pd-open-planner').evaluate(e=>e.hidden),true);
        await page.reload();
        assert.equal(await page.evaluate(()=>localStorage.getItem('mitesla-presentation')),'coche','Persisted car presentation after reload');
        assert.equal(await page.evaluate(()=>document.body.dataset.presentation),'coche','Runtime car presentation after reload: '+errors.join('; '));
        await page.locator('#pd-open-planner').waitFor({state:'hidden'});
        assert(!(await page.locator('#pd-open-planner').isVisible()));assert(!(await page.locator('#pre-delivery').isVisible()));assert(!(await page.locator('#pd-glance').isVisible()));
        assert(await page.locator('.nav-coche').isVisible());
        await page.locator('.nav-coche button[data-vista="dashboard"]').click();
        const sizes=await page.locator('.nav-coche button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));assert(sizes.every(h=>h>=64));
      }else{
        const open=page.locator('#pd-open-planner');await open.focus();await open.press('Enter');
        assert(await page.locator('#pre-delivery').evaluate(e=>e.open));
        assert.equal(await page.evaluate(()=>document.activeElement.id),'pd-summary');
        assert.equal(await page.locator('#pd-progress-bar').evaluate(e=>e.value),3);
        assert.equal(await page.locator('#pd-progress-bar').evaluate(e=>e.max),11);
        const focus=await page.locator('#pd-summary').evaluate(e=>getComputedStyle(e).outlineStyle);assert.notEqual(focus,'none');
        assert.equal(await page.locator('#pd-overview-delivery').textContent(),'3 / 11');
        assert.equal(await page.locator('#pd-overview-range').textContent(),'500 km');
        assert.equal(await page.locator('#pd-overview-stops').textContent(),'Sin datos');
        assert(await page.locator('.pd-overview button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth)));
        if((name==='mobile'&&scheme==='light')||(name==='desktop'&&scheme==='dark')){
          await page.locator('#pd-summary').evaluate(e=>e.scrollIntoView({block:'start'}));
          emitCapture(name+'-overview',await page.screenshot({type:'jpeg',quality:65,animations:'disabled',scale:'css'}));
        }
        await page.locator('[data-pd-jump=budget]').focus();await page.locator('[data-pd-jump=budget]').press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement.parentElement.id),'pd-section-budget');
        assert(await page.locator('#pd-section-budget').evaluate(e=>e.open));

        for(const section of ['delivery','charge','travel','budget','puma','maintenance','battery','compare','files']){
          const el=page.locator('#pd-section-'+section);
          if(!await el.evaluate(e=>e.open))await el.locator(':scope > summary').click();
          const failures=await el.evaluate(e=>[...e.querySelectorAll('input:not([type=checkbox]),button,summary')].filter(x=>x.getClientRects().length&&x.getBoundingClientRect().height<43.5).map(x=>x.id||x.dataset.pdInput||x.tagName));
          assert.deepEqual(failures,[],name+' '+scheme+' '+section+' touch controls');
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' '+scheme+' '+section+' overflow');
          if(section==='budget'){
            assert.equal(await page.locator('[data-pd-chart-bar=home]').evaluate(e=>e.style.width),'75%');
            assert.equal(await page.locator('[data-pd-chart-bar=public]').evaluate(e=>e.style.width),'25%');
            assert.equal(await page.locator('[data-pd-chart-bar=home]').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
          }
          if(section==='charge')assert.equal(await page.locator('[data-pd-result=range]').textContent(),'500');
          if(section==='puma'){
            assert.equal(await page.locator('[data-pd-operating="annual:delta"]').textContent(),'840');
            assert.equal(await page.locator('[data-pd-chart-value=tesla]').textContent(),'1835 €');
            assert.equal(await page.locator('[data-pd-chart-value=puma]').textContent(),'2675 €');
            assert.equal(await page.locator('[data-pd-chart-bar=puma]').evaluate(e=>e.style.width),'100%');
            assert(await page.locator('#pd-operating-table').evaluate(table=>table.scrollWidth<=table.clientWidth));
            if((name==='mobile'&&scheme==='light')||(name==='desktop'&&scheme==='dark')){
              await page.locator('[data-pd-chart-value=tesla]').evaluate(e=>e.closest('figure').scrollIntoView({block:'center'}));
              emitCapture(name+'-puma',await page.screenshot({type:'jpeg',quality:65,animations:'disabled',scale:'css'}));
            }
          }
          if(section==='files'){
            await page.locator('#pd-import-file').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({kind:'MI_TESLA_PLANNING_ONLY',version:1,inputs:{capacity:80,homeRate:0},checks:{insurance:true},reference:{capacity:75,consumption:15}}))});
            await page.locator('#pd-import-preview').waitFor({state:'visible'});
            assert.match(await page.locator('#pd-import-preview').textContent(),/75 → 80/);
            assert.match(await page.locator('#pd-import-preview').textContent(),/Referencia de comparación/);
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'import preview overflow');
            assert(await page.locator('#pd-import-apply').evaluate(e=>e.getBoundingClientRect().height>=44));
            if(name==='mobile'&&scheme==='light'){
              await page.locator('#pd-import-preview').evaluate(e=>e.scrollIntoView({block:'start'}));
              emitCapture('mobile-import',await page.screenshot({type:'jpeg',quality:65,animations:'disabled',scale:'css'}));
            }
            await page.locator('#pd-import-cancel').click();
            assert(!(await page.locator('#pd-import-preview').isVisible()));
          }
          await el.locator(':scope > summary').click();
        }
        // Contrast of the actual computed foreground and nearest opaque background of the planner copy.
        const contrast=await page.locator('#pd-status').evaluate(el=>{
          const parse=s=>s.match(/[\d.]+/g).map(Number);
          const lum=rgb=>rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
          const fg=parse(getComputedStyle(el).color);let node=el,bg;
          while(node){const v=parse(getComputedStyle(node).backgroundColor);if(v.length===3||v[3]===1){bg=v;break;}node=node.parentElement;}
          const a=lum(fg),b=lum(bg||[255,255,255]);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        });
        assert(contrast>=4.5,name+' '+scheme+' contrast '+contrast);
        // Compact review capture, with only synthetic assumptions. No cookies, tokens or history.
        await page.locator('#pd-section-charge > summary').click();
        await page.locator('#pd-section-charge').evaluate(e=>e.scrollIntoView({block:'start'}));
        assert(await page.evaluate(()=>document.querySelector('#pd-section-charge > summary').getBoundingClientRect().top>=document.querySelector('.top').getBoundingClientRect().bottom),'sticky header must not cover section title');

        console.log('VISUAL_CONTRAST '+name+' '+scheme+' '+contrast.toFixed(2));
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' '+scheme+' overflow');
      assert(await page.evaluate(()=>{const el=document.getElementById('banda-offline');return getComputedStyle(el).position==='static' && el.closest('#network-status')!==null;}),'offline notice must not overlay content');
      if(name==='desktop')assert(await page.locator('.nav-escritorio-marca svg.logo-badge').evaluate(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)'&&e.getAttribute('fill')==='#d92332'));

      assert.deepEqual(errors,[]);assert(!network.some(u=>/oauth|vehicles|vehicle_data|command|\/vehiculo/i.test(u)));
      if((name==='mobile'&&scheme==='light')||(name==='desktop'&&scheme==='dark')||(name==='tesla'&&scheme==='light')){
        // Small bounded JPEGs logged to the already-existing job log, no artifact storage.
        const buffer=await page.screenshot({type:'jpeg',quality:65,animations:'disabled',scale:'css'});
        assert(buffer.length<180000,'capture unexpectedly large');
        emitCapture(name+'-'+scheme,buffer);
      }
      if(name!=='tesla'){
        for(const [view,asset] of [['cargas','charging'],['viajes','journeys']]){
          await page.evaluate(v=>{mostrar(v);scrollTo(0,0)},view);
          const img=page.locator('#vista-'+view+' .mt-context-media img');
          assert(await img.isVisible());
          assert.equal(await img.evaluate(async e=>{await e.decode();return e.naturalWidth}),960);
          const overflow=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,elements:[...document.querySelectorAll('.wrap')].filter(e=>e.getClientRects().length).flatMap(root=>[...root.querySelectorAll('*')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed').slice(0,12).map(e=>({id:e.id,tag:e.tagName,cls:typeof e.className==='string'?e.className:'svg',right:Math.round(e.getBoundingClientRect().right)})))}));
          assert(overflow.scrollWidth<=overflow.width,'context overflow '+view+' '+JSON.stringify(overflow));
          if(view==='viajes')assert(await page.locator('#informe-acciones button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().right<=innerWidth)));
          if((name==='desktop'&&scheme==='dark'&&view==='cargas')||(name==='mobile'&&scheme==='light'&&view==='viajes')){
            emitCapture(name+'-'+asset,await page.screenshot({type:'jpeg',quality:65,animations:'disabled',scale:'css'}));
          }
        }
      }
      await page.evaluate(()=>mostrar('ajustes'));
      await page.locator('#pd-device-panel > summary').click();
      assert(await page.locator('#pd-device-export').isDisabled());
      await page.locator('#pd-device-check').click();
      assert.match(await page.locator('#pd-device-result').textContent(),/Pantalla:/);
      assert(await page.locator('#pd-device-export').isEnabled());
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#pd-device-export').click()]);
      const data=JSON.parse(await fs.readFile(await download.path(),'utf8'));
      assert.deepEqual(Object.keys(data).sort(),['kind','version','scope','presentation','viewport','horizontalFit','secureContext','onlineSignal','standalone','serviceWorkerSupported','serviceWorkerControlled','planningStorage'].sort());
      assert.equal(data.kind,'MI_TESLA_DEVICE_CHECK');assert.equal(data.viewport.width,width);assert.equal(data.viewport.height,height);
      assert.equal(data.presentation,name==='tesla'?'tesla':'auto');
      assert(await page.locator('#pd-device-panel').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth;}));
      assert(await page.locator('#pd-device-check').evaluate(e=>e.getBoundingClientRect().height>=(document.body.dataset.presentation==='coche'?64:44)));

      assert(!JSON.stringify(data).includes('capacity'));
      assert.deepEqual(errors,[]);
      console.log('DEVICE_CHECK_PASS '+name+' '+scheme);
      if(name==='tesla'){
        await page.selectOption('#presentation-mode','auto');
        await page.waitForFunction(()=>document.body.dataset.presentation==='auto'&&localStorage.getItem('mitesla-presentation')==='auto');
        await page.evaluate(()=>mostrar('dashboard'));assert(await page.locator('#pd-open-planner').isVisible());
        await page.reload();assert.equal(await page.evaluate(()=>document.body.dataset.presentation),'auto');
      }

      console.log('VISUAL_PASS '+name+' '+scheme+' '+width+'x'+height);
      await ctx.close();
    }
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exit(1)});
