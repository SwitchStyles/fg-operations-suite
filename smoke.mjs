import { chromium, firefox, webkit } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {expect} from '@playwright/test';
const pin=path.resolve(process.argv[4]);
const {forecast}=await import(pathToFileURL(path.join(pin,'scripts/fixtures.mjs')));
const {csv}=await import(pathToFileURL(path.join(pin,'tests/afternoon-fixtures.mjs')));
const folder=path.resolve(process.argv[2]),engine=process.argv[3];
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const scope='/fg-operations-suite/';
let serverOffline=false;
const server=http.createServer(async(req,res)=>{
 if(serverOffline)return res.writeHead(503).end('Simulated server outage');
 const p=new URL(req.url,'http://127.0.0.1').pathname;
 if(!p.startsWith(scope))return res.writeHead(404).end();
 const name=p.slice(scope.length)+(p.endsWith('/')?'index.html':'');
 const target=path.resolve(folder,name);
 if(!target.startsWith(folder+'/'))return res.writeHead(403).end();
 try{if(!(await fs.stat(target)).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',types[path.extname(target)]??'application/octet-stream');createReadStream(target).pipe(res)}
 catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port,base=origin+scope;
let browser;
try {
 browser=await ({chromium,firefox,webkit}[engine]).launch();
 const c=await browser.newContext();const p=await c.newPage();
 await p.goto(base);await p.getByText('Offline assets ready',{exact:true}).waitFor({timeout:30000});
 assert.match(await p.title(),/^Operations Hub$/);
 assert.equal(await p.locator('[data-module]').count(),3);
 const navNames=['Operations Hub','Inventory','Order','Prep'];
 async function checkNav(active){
   const nav=p.locator('.suite-nav');
   assert.deepEqual(await nav.locator('a').allTextContents(),navNames);
   assert.equal(await nav.locator('a img').count(),4);
   assert.equal(await nav.locator('[aria-current=page]').count(),active?1:0);
   if(active){
     const a=nav.locator('[aria-current=page]');
     assert.equal(await a.textContent(),active);
     assert.equal(await a.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(196, 30, 50)');
   }
   assert.equal(await nav.locator('[data-developer],[data-utility]').count(),0);
   for(const [width,height] of [[320,667],[390,844],[844,390]]){
     await p.setViewportSize({width,height});
     const boxes=await nav.locator('a').evaluateAll(links=>links.map(a=>{const r=a.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
     assert.ok(boxes.every(b=>b.w>=44&&b.h>=44&&b.x>=0&&b.x+b.w<=width+1));
     assert.ok(boxes.every(b=>Math.abs(b.y-boxes[0].y)<=1),'Four icons must share one row');
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }
   for(const [i,file] of ['icon-192.png','inventory/icon-192.png','order/icon-192.png','prep/icon-192.png'].entries()){
     const img=nav.locator('a img').nth(i);
     await img.waitFor();await p.waitForFunction(el=>el.complete&&el.naturalWidth===192,await img.elementHandle());
     assert.deepEqual(await (await p.request.get(await img.evaluate(el=>el.src))).body(),await fs.readFile(path.join(folder,file)));
   }
   await p.setViewportSize({width:390,height:844});
 }
 await checkNav('Operations Hub');
 const expectedIcons=[['icon-180.png',180],['icon-192.png',192],['icon-512.png',512],['icon-maskable-512.png',512]];
 async function checkHubIcons(){
   for(const [file,n] of expectedIcons){
     const dims=await p.evaluate(async file=>{const r=await fetch(file,{cache:'no-store'});if(!r.ok)throw Error(file);const blob=await r.blob();const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();return [blob.type,img.naturalWidth,img.naturalHeight]}finally{URL.revokeObjectURL(url)}},file);
     assert.deepEqual(dims,['image/png',n,n]);
   }
 }
 await checkHubIcons();
 assert.equal(await p.locator('link[rel=apple-touch-icon]').getAttribute('href'),'./hub-production-touch-r1.png');
 assert.equal(await p.locator('link[rel=icon][type="image/png"]').getAttribute('href'),'./hub-production-favicon-r1.png');
 for(const [route,label] of [['migration/','Bring over your data'],['settings/','Build diagnostics']]){
   const link=p.locator('.apps .actions').getByRole('link',{name:label,exact:true});
   assert.equal(await link.count(),1);
   assert.equal(await link.evaluate(el=>el.closest('article')===document.querySelector('.apps').lastElementChild),true);
   await link.click();await p.waitForURL(base+route);await checkNav(null);
   await p.getByRole('heading',{name:label,exact:true}).waitFor();
   await p.locator('.suite-nav').getByRole('link',{name:'Operations Hub',exact:true}).click();await p.waitForURL(base);
 }
 
 assert.equal(await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(location.pathname);return new URL(r.scope).pathname}),scope);
 const response=await p.request.get(base+'version.json');const v=await response.json();assert.equal(v.environment,'PRODUCTION');assert.equal(v.suiteVersion,'1.0.8');
 for(const [tab,heading] of [['Inventory',/^Inventory Calculator$/],['Order',/Order Calculator/],['Prep',/Prep Calculator/]]){
   await p.getByRole('link',{name:'Open '+tab,exact:true}).click();
   await p.getByRole('heading',{name:heading,level:1}).waitFor();
   await p.waitForFunction(()=>window.suiteModuleReady===true);
   await checkNav(tab);
   const navBox=await p.locator('.suite-nav').boundingBox(),headingBox=await p.getByRole('heading',{name:heading,level:1}).boundingBox();
   assert.ok(navBox.y+navBox.height<=headingBox.y+1,tab+' navigation above header');
   const id=tab.toLowerCase();assert.equal(await p.locator('link[rel=icon][type="image/png"]').getAttribute('href'),'../'+id+'-hub-production-favicon-r1.png');assert.equal(await p.locator('link[rel=apple-touch-icon]').getAttribute('href'),'../hub-production-touch-r1.png');const icon=p.locator(tab==='Prep'?'.brand img':'.app-mark'),meta=p.locator(tab==='Prep'?'.brand small':'.brand-meta');
   assert.equal(await meta.textContent(),'v'+v.modules[id].version);
   assert.equal(v.modules[id].version,tab==='Prep'?'1.3.1':tab==='Inventory'?'2.1.0':'2.0.2');
   await icon.waitFor();await p.waitForFunction(sel=>{const i=document.querySelector(sel);return i?.complete&&i.naturalWidth===192},tab==='Prep'?'.brand img':'.app-mark');
   const href=await icon.evaluate(i=>i.src);assert.deepEqual(await (await p.request.get(href)).body(),await fs.readFile(path.join(folder,id,'icon-192.png')));
   assert.equal(await p.locator('#network').textContent(),'Online');assert.equal(await p.locator('#network').getAttribute('role'),'status');assert.equal(await p.locator('#network').getAttribute('aria-live'),'polite');
   for(const width of [320,375,390,430,844]){
    await p.setViewportSize({width,height:844});const r=await icon.boundingBox();assert.equal(r.width,44);assert.equal(r.height,44);const title=await p.locator(tab==='Prep'?'.brand h1':'.brand-name').boundingBox(),toggle=await p.locator('#themeToggle').boundingBox();assert.ok(r.x+r.width<=title.x+1&&title.x+title.width<=toggle.x+1&&toggle.x+toggle.width<=width+1);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }
   await p.setViewportSize({width:390,height:844});
   await p.locator('#themeToggle').click();await p.evaluate(()=>window.suiteStorage.flush());
   await checkNav(tab);
   const appearance=await p.locator('#themeToggle').getAttribute('aria-label');
   await p.reload();await p.waitForFunction(()=>window.suiteModuleReady===true);
   assert.equal(await p.locator('#themeToggle').getAttribute('aria-label'),appearance);
   try{await c.setOffline(true);await p.waitForFunction(()=>document.getElementById('network').textContent==='Offline')}finally{await c.setOffline(false)}
   if(tab==='Inventory'){
     // Production identity and certified logic, including default calibration.
     await p.locator('#weight').fill('23.9');await expect(p.locator('#result')).toHaveText('252 EA');
     await p.locator('#addContainer').click();await expect(p.locator('#weight')).toHaveValue('');await expect(p.locator('#result')).toHaveText('252 EA');
     await p.locator('#weight').fill('20.8');await expect(p.locator('#result')).toHaveText('452 EA');
     await p.locator('#addContainer').click();await p.locator('#extra').fill('10');await expect(p.locator('#result')).toHaveText('462 EA');
     await p.evaluate(()=>suiteStorage.flush());
     const pending=p.waitForEvent('download');await p.locator('#backup').click();const f=await pending;const payload=JSON.parse(await fs.readFile(await f.path(),'utf8'));
     assert.equal(payload.version,2);assert.equal(payload.format,'fg-inventory-multi-container');
     await p.reload();await p.waitForFunction(()=>window.suiteModuleReady);await expect(p.locator('#result')).toHaveText('462 EA');
   }
   if(tab==='Order'){
     // Assert every fresh default and exact partial package row on the assembled production runtime.
     assert.deepEqual(await p.evaluate(()=>state.products),[
       ['Hamburger Buns','box',1842,[['Bags',184.2],['Racks',921]],true],
       ['Hot Dog Buns','box',17161,[['Bags',2860],['Racks',17161]],true],
       ['Pickles','case',9741,[['Jars',2435.25]],false],
       ['Potatoes','bag',767,[['Bags',767]],false],
       ['Bacon','case',4857,[['Cases',4857]],false],
       ['Ground Beef','case',710,[['Cases',710]],false],
       ['Hot Dogs','case',35752,[['Cases',35752],['Bags',8938]],false],
       ['Cheese','case',4689,[['Cases',4689],['Sleeves',1172.25]],false],
       ['Lettuce','case',16234,[['Cases',16234],['Heads',676]],false],
       ['Jalapeños','case',15939,[['Cases',15939]],false],
       ['Green Peppers','case',22852,[['Cases',22852]],false],
       ['Mushrooms','case',15308,[['Cases',15308],['Bags',3827]],false],
       ['Onions','bag',14872,[['Bags',14872]],false],
       ['Tomatoes','case',7981,[['Cases',7981]],false]
     ]);
     assert.equal(await p.evaluate(()=>state.yieldRevision),1);
     // Replay the deterministic TEST regression against the final production site.
     await p.evaluate(async()=>{state.order='2026-12-15';state.counts=Object.fromEntries(state.products.map(([n])=>[n,{0:'0'}]));state.final={'Hamburger Buns':'1','Hot Dog Buns':'1'};for(const d of range(state.order,schedule().e))state.forecasts[d]={sales:'10000'};save();await suiteStorage.flush();go('Summary');const durable=suiteStorage.durable.bind(suiteStorage);suiteStorage.durable=async(...args)=>{await new Promise(resolve=>{window.releaseOrderSave=resolve});return durable(...args)}});
     await p.getByRole('button',{name:'Save completed order',exact:true}).click();
     await p.waitForFunction(()=>typeof window.releaseOrderSave==='function');await p.getByRole('button',{name:'Order History',exact:true}).click();
     await expect(p.getByText('Save a completed order from Summary to see it here.')).toBeVisible();
     await p.evaluate(()=>window.releaseOrderSave());await expect(p.getByRole('button',{name:'View order',exact:true})).toBeVisible();
     await p.getByRole('button',{name:'View order',exact:true}).click();await expect(p.locator('.recordDetail')).toBeVisible();
     await p.evaluate(()=>suiteStorage.flush());assert.equal(await p.evaluate(()=>JSON.parse(suiteStorage.getItem('fg-order-v1')).history.length),1);
   }
   if(tab==='Prep'){
     const closed='2030-01-11',store='SIMULATED STORE ALPHA';
     const missing=text=>text.split(/\r?\n/).filter(l=>!l.startsWith('"'+closed+'"')).join('\r\n');
     const bottom=n=>p.locator('#bottomNav').getByRole('button',{name:n,exact:true}).click();
     const wait=s=>expect(p.locator('#status')).toHaveText(s);
     await bottom('Import');await p.locator('#forecast-file').setInputFiles({name:'synthetic-holiday.csv',mimeType:'text/csv',buffer:Buffer.from(missing(forecast('2030-01-07',0,store)))});
     await expect(p.locator('#preview')).toContainText('66 ingredient records');await expect(p.locator('#preview')).toContainText('CLOSED (no rows)');
     await p.locator('#select-all').click();await p.locator('#apply-import').click();await wait('Selected dates saved');
     await p.locator('[data-date="'+closed+'"]').click();await wait('Date saved');
     await expect(p.locator('#app')).toContainText('CLOSED — no prep required');await expect(p.locator('#carry-form, #finish')).toHaveCount(0);
     await p.locator('#daily-print').click();await expect(p.locator('#report-preview')).toContainText('CLOSED');await p.locator('#report-close').click();
     await bottom('Week');await expect(p.locator('#week-range-calendar')).toHaveAttribute('aria-pressed','true');await p.locator('#calendar-date').fill(closed);await expect(p.locator('thead')).toContainText('CLOSED');await p.locator('#print').click();await expect(p.locator('#report-preview')).toContainText('CLOSED');await p.locator('#report-close').click();
     await bottom('Daily');await p.locator('[data-date="2030-01-12"]').click();await wait('Date saved');await expect(p.locator('#carry-beef')).toBeEnabled();
     await bottom('Settings');const morningBackup=p.waitForEvent('download');await p.locator('#backup').click();assert.equal((await morningBackup).suggestedFilename(),'prep-backup.json');await bottom('Daily');await p.getByRole('button',{name:/Switch to afternoon prep/i}).click();
     await p.getByText(/Manager field trial: verify quantities/i).first().waitFor();
     await bottom('Import');await p.locator('#af-files').setInputFiles({name:'synthetic-split-holiday.csv',mimeType:'text/csv',buffer:Buffer.from(missing(csv({store})))});
     await expect(p.locator('#af-preview')).toContainText('CLOSED');await p.locator('#af-apply').click();await wait('Reviewed forecast imported');
     await p.locator('#af-date').fill(closed);await wait('Draft date saved');await expect(p.locator('#app')).toContainText('CLOSED — no prep required');await expect(p.locator('#af-snapshot')).toHaveCount(0);
     await p.locator('#af-daily-report').click();await expect(p.locator('#report-preview')).toContainText('CLOSED');await p.locator('#report-close').click();
     await bottom('Week');await expect(p.locator('#week-range-calendar')).toHaveAttribute('aria-pressed','true');await p.locator('#calendar-date').fill('2030-01-07');await expect(p.locator('#calendar-range')).toContainText('2030-01-07 – 2030-01-13');await p.locator('#af-week-report').click();await expect(p.locator('#report-preview svg')).toContainText('FIELD TRIAL');await expect(p.locator('#report-preview svg')).toContainText('4 PM prep dates');
     await p.evaluate(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false})});
     const pdfEvent=p.waitForEvent('download');await p.locator('#report-pdf').click();const pdfFile=await pdfEvent;assert.match(pdfFile.suggestedFilename(),/^FIELD-TRIAL-Afternoon-Prep-2030-01-07-to-2030-01-13.pdf$/);const pdf=(await fs.readFile(await pdfFile.path())).toString('latin1');assert.match(pdf,/\/Count 1/);assert.match(pdf,/\/MediaBox \[0 0 792 612\]/);await p.locator('#report-close').click();
     const csvEvent=p.waitForEvent('download');await p.locator('#af-csv').click();const csvFile=await csvEvent;assert.equal(csvFile.suggestedFilename(),'FIELD-TRIAL-afternoon-2030-01-07.csv');const csvContent=await fs.readFile(await csvFile.path(),'utf8');assert.match(csvContent,/FIELD TRIAL - UNCERTIFIED MAPPING/);assert.match(csvContent,/"2030-01-13"/);assert.match(csvContent,/"2030-01-11 CLOSED"/);
     await p.locator('#week-range-rolling').click();await expect(p.locator('#week-range-rolling')).toHaveAttribute('aria-pressed','true');
     await p.reload();
     await p.getByRole('button',{name:/Switch to morning prep/i}).waitFor();
     await p.getByRole('button',{name:/Switch to morning prep/i}).click();
     await p.getByRole('button',{name:/Switch to afternoon prep/i}).waitFor();
   }
   await p.getByRole('link',{name:'Operations Hub',exact:true}).click();
 }
 assert.equal((await p.request.get(base+'fixtures/prep.json')).status(),404);
 serverOffline=true;
 assert.equal((await p.request.get(base+'version.json')).status(),503);
 await p.reload({waitUntil:'domcontentloaded'});await checkHubIcons();
 for(const tab of ['Inventory','Order','Prep']){
   await p.getByRole('link',{name:'Open '+tab,exact:true}).click();
   await p.waitForFunction(()=>window.suiteModuleReady===true);
   await p.waitForFunction(sel=>{const i=document.querySelector(sel);return i?.complete&&i.naturalWidth===192},tab==='Prep'?'.brand img':'.app-mark');
   if(tab==='Inventory')await expect(p.locator('#result')).toHaveText('462 EA');
   await p.getByRole('link',{name:'Operations Hub',exact:true}).click();
 }
 console.log(engine+': production smoke passed — four-icon navigation and Home-only utilities, exact artwork, responsive headers, isolated install, theme persistence, multi-container totals and backups, delayed Order History, morning/afternoon mode and offline handoff');
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
