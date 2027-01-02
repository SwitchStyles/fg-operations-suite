// Exercise the actual preceding deployed build at the same origin and scope
// with synthetic existing user data. No production service or data is touched.
import {chromium,firefox,webkit} from 'playwright';
import {expect} from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [oldArg,newArg,fixturesArg,engine]=process.argv.slice(2);
const prior=path.resolve(oldArg),candidate=path.resolve(newArg),fixtures=path.resolve(fixturesArg);
const {csv}=await import(pathToFileURL(path.resolve(fixtures,'../../upstream/prep/tests/afternoon-fixtures.mjs')).href);
const previousCommit='3ba2a48914abb38d89faf00c66e925feef2a7848';
async function verified(dir){
 const m=JSON.parse(await fs.readFile(dir+'/asset-manifest.json','utf8'));
 for(const [f,h] of Object.entries(m.files))assert.equal(createHash('sha256').update(await fs.readFile(path.join(dir,f))).digest('hex'),h,f);
 const v=JSON.parse(await fs.readFile(dir+'/version.json','utf8'));
 assert.equal(v.commit,m.commit);assert.equal(v.environment,'PRODUCTION');return v;
}
const old=await verified(prior),next=await verified(candidate);
assert.equal(old.commit,previousCommit);assert.equal(old.suiteVersion,'1.0.7');assert.equal(next.suiteVersion,'1.0.8');
assert.equal(old.sourceCommit,'d34802dee0d6c1fa2d6464582f300043822b29b3');assert.equal(next.sourceCommit,'ba56a54134cd2ffc1228bef2e0a9d2a9632616b3');
assert.equal(old.storageSchema,next.storageSchema);assert.equal(next.storageSchema,1);
assert.equal(old.modules.inventory.version,'2.1.0');assert.deepEqual(old.modules.inventory,next.modules.inventory);
assert.equal(old.modules.order.version,'2.0.1');assert.equal(next.modules.order.version,'2.0.2');
assert.equal(old.modules.order.commit,'c6dd9b06c374113debd1084ca8738f0c81c10548');assert.equal(next.modules.order.commit,'34ae69fbec18405dc39015e11e766d96f319d664');
assert.deepEqual(old.modules.prep,next.modules.prep);
const oldManifest=JSON.parse(await fs.readFile(prior+'/manifest.json','utf8')),newManifest=JSON.parse(await fs.readFile(candidate+'/manifest.json','utf8'));
const {icons:oldIcons,...oldIdentity}=oldManifest,{icons:newIcons,...newIdentity}=newManifest;
assert.deepEqual(oldIdentity,newIdentity);
assert.deepEqual(newIcons,oldIcons);
const before=JSON.parse(await fs.readFile(prior+'/asset-manifest.json','utf8')),after=JSON.parse(await fs.readFile(candidate+'/asset-manifest.json','utf8'));
// The previous icon-isolation build already contains all aliases. Keep the
// complete install identity and artwork, and reject ANY unreviewed asset change.
assert.deepEqual(Object.keys(after.files).sort(),Object.keys(before.files).sort());
const artwork=['icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'];
for(const f of Object.keys(before.files).filter(x=>/\.(png|ico)$/.test(x)))assert.equal(after.files[f],before.files[f],f+' exact installed artwork');
// Only the six audited asset changes may differ; all other runtime bytes are identical.
const revised=new Set(['index.html','inventory/index.html','order/app.js','order/index.html','sw.js','version.json']);
assert.deepEqual(Object.keys(before.files).filter(f=>before.files[f]!==after.files[f]).sort(),[...revised].sort());
for(const f of Object.keys(before.files))if(!revised.has(f))assert.equal(after.files[f],before.files[f],f+' unchanged runtime');
const normalize=(s,v)=>s.replaceAll(v.commit,'__COMMIT__').replaceAll(v.built,'__BUILT__').replaceAll('v'+v.suiteVersion+' · Production','__VERSION__').replaceAll('v'+v.modules.order.version+'</small>','__ORDER__</small>').replaceAll('Version '+v.modules.order.version+' · Suite storage','Version __ORDER__ · Suite storage');
// The certified Order source moves its existing PNG favicon link earlier in the head.
const favicon='<link rel="icon" type="image/png" sizes="192x192" href="../order-hub-production-favicon-r1.png">';
for(const f of ['index.html','inventory/index.html','order/index.html']){
 let a=normalize(await fs.readFile(prior+'/'+f,'utf8'),old),b=normalize(await fs.readFile(candidate+'/'+f,'utf8'),next);
 if(f==='order/index.html'){assert.equal(a.split(favicon).length,2);assert.equal(b.split(favicon).length,2);a=a.replace(favicon,'');b=b.replace(favicon,'');}
 assert.equal(a,b,f+' metadata-only change');
}
const oldOrder=await fs.readFile(prior+'/order/app.js','utf8'),newOrder=await fs.readFile(candidate+'/order/app.js','utf8');
assert.equal(newOrder,await fs.readFile(path.resolve(fixtures,'../order/app.js'),'utf8'),'Production Order logic must be byte-identical to certified TEST');
const legacyDefaults=JSON.parse(oldOrder.match(/^const defaults=(.*);$/m)[1]),newDefaults=JSON.parse(newOrder.match(/^const defaults=(.*);$/m)[1]);
const phase1Rows={
 'Hamburger Buns':['Hamburger Buns','box',1842,[['Bags',184.2],['Racks',921]],true],
 'Pickles':['Pickles','case',9741,[['Jars',2435.25]],false],
 'Potatoes':['Potatoes','bag',767,[['Bags',767]],false],
 'Ground Beef':['Ground Beef','case',710,[['Cases',710]],false],
 'Cheese':['Cheese','case',4689,[['Cases',4689],['Sleeves',1172.25]],false],
 'Tomatoes':['Tomatoes','case',7981,[['Cases',7981]],false]
};
assert.deepEqual(newDefaults,legacyDefaults.map(row=>phase1Rows[row[0]]??row),'Only six default rows change, with exact partial package conversions');
const migration=newOrder.match(/\/\/ Phase 1: update only complete,[^]*?active\.yieldRevision=1;\n}\n/)[0];
assert.deepEqual(JSON.parse(migration.match(/^const phase1LegacyRows=(.*);$/m)[1]),legacyDefaults.filter(row=>Object.hasOwn(phase1Rows,row[0])));
const reverted=newOrder.replace(/^const defaults=.*;$/m,oldOrder.match(/^const defaults=.*;$/m)[0]).replace(migration,'').replace('migratePhase1Yields(state);\n','')
 .replace('Phase 1 defaults use verified sales coverage estimates. Custom product yields remain independently editable.','Yields are independently editable to preserve the verified sheet values.')
 .replace('Restore current default yields and product order?','Restore original yields and product order?')
 .replace("'calendarOverrides','yieldRevision'","'calendarOverrides'")
 .replace("    // Backups intentionally restore their exact active yields rather than rerunning migration.\n    check(v.yieldRevision===undefined||v.yieldRevision===1);\n    v.yieldRevision=1;\n",'');
assert.equal(reverted,oldOrder,'Only the approved Phase 1 migration, defaults, settings and backup acceptance change Order runtime');
const scope='/fg-operations-suite/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
let live=prior,offline=false;
const server=http.createServer(async(req,res)=>{
 if(offline)return res.writeHead(503).end('Rehearsal offline');
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const name=u.pathname.slice(scope.length)+(u.pathname.endsWith('/')?'index.html':'');
 const f=path.resolve(live,name);
 if(!f.startsWith(live+'/'))return res.writeHead(403).end();
 try{if(!(await fs.stat(f)).isFile())return res.writeHead(404).end();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',mime[path.extname(f)]??'application/octet-stream');createReadStream(f).pipe(res)}
 catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+scope;
let browser;
try{
 browser=await ({chromium,firefox,webkit}[engine]).launch();
 const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 const p=await context.newPage();
 let consent=true,updates=0;
 p.on('dialog',async d=>{if(/Apply the verified update now/.test(d.message())){updates++;return consent?d.accept():d.dismiss()}return d.accept()});
 const open=async route=>{await p.goto(base+route);if(/^(inventory|order|prep)\//.test(route))await p.waitForFunction(()=>window.suiteModuleReady===true);};
 const flush=()=>p.evaluate(()=>window.suiteStorage.flush());
 const bottom=n=>p.locator('#bottomNav').getByRole('button',{name:n,exact:true}).click();
 const data=async key=>p.evaluate(key=>JSON.parse(window.suiteStorage.getItem(key)),key);
 const syntheticFile=async n=>({name:n+'.json',mimeType:'application/json',buffer:await fs.readFile(path.join(fixtures,n+'.json'))});
 const ready=()=>p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:30000});
 const backup=async selector=>{await bottom('Settings');const d=p.waitForEvent('download');await p.locator(selector).click();const f=await d;const expected=selector==='#backup'?'prep-backup.json':(await p.locator('#af-workspace-name').textContent()).includes('SYNTHETIC')?'prep-afternoon-SYNTHETIC-draft.json':'prep-afternoon-field-trial.json';assert.equal(f.suggestedFilename(),expected);return JSON.parse(await fs.readFile(await f.path(),'utf8'))};
 await open('');await ready();
 await expect(p.locator('#buildIdentity')).toHaveText(old.commit);
 async function cachedHash(file){return p.evaluate(async file=>{const r=await fetch(file,{cache:'no-store'});if(!r.ok)throw Error(file);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')},file);}
 assert.equal(await cachedHash('icon-192.png'),before.files['icon-192.png']);
 await p.evaluate(async()=>{
   localStorage.setItem('fg-inventory-v1','standalone-sentinel');
   localStorage.setItem('fg-order-v1','standalone-sentinel');
   await (await caches.open('fg-unrelated-upgrade-sentinel')).put(new Request(new URL('sentinel',location.href)),new Response('sentinel'));
   await new Promise((resolve,reject)=>{const r=indexedDB.open('fg-suite-test-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel');r.onsuccess=()=>{const db=r.result,t=db.transaction('sentinel','readwrite');t.objectStore('sentinel').put('TEST sentinel','value');t.oncomplete=()=>{db.close();resolve()};t.onerror=reject};r.onerror=reject});
 });
 await open('inventory/');
 await p.locator('#file').setInputFiles(await syntheticFile('inventory'));
 await expect(p.locator('#notice')).toHaveText('Backup restored.');
 await flush();const inventory=await data('fg-inventory-v1');
 assert.equal(inventory.entries[0].tare,9);
 await open('order/');
 await p.evaluate(()=>go('Settings'));
 const priorOrder=JSON.parse(await fs.readFile(path.resolve(process.argv[6]),'utf8'));
 assert.equal(priorOrder.products.find(r=>r[0]==='Ground Beef')[2],700);
 assert.equal(priorOrder.yieldRevision,undefined);assert.equal(priorOrder.history.length,1);
 await p.locator('#restore').setInputFiles({name:'order-v201.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(priorOrder))});
 await expect.poll(async()=>{await flush();return (await data('fg-order-v1')).products[5][2]}).toBe(700);
 // Persist a custom product order using old production. Retain old archived snapshots.
 await p.evaluate(async()=>{state.products.reverse();state.safety.overrides={'Ground Beef':{mode:'fixed',value:3}};save();await suiteStorage.flush()});
 const order=await data('fg-order-v1');
 assert.equal(order.yieldRevision,undefined);
 assert.equal(order.products.find(r=>r[0]==='Ground Beef')[2],700);
 assert.equal(order.products.find(r=>r[0]==='Hamburger Buns')[2],1868);
 assert.deepEqual(order.history,priorOrder.history);
 const migratedOrder={...order,yieldRevision:1,products:order.products.map(row=>{
  const legacy=legacyDefaults.find(r=>r[0]===row[0]);return Object.hasOwn(phase1Rows,row[0])&&JSON.stringify(row)===JSON.stringify(legacy)?phase1Rows[row[0]]:row;
 })};
 assert.equal(migratedOrder.products.find(r=>r[0]==='Ground Beef')[2],700);
 assert.equal(migratedOrder.products.find(r=>r[0]==='Hamburger Buns')[2],1842);
 await open('prep/');
 await bottom('Settings');
 const morningFile=JSON.parse(await fs.readFile(path.join(fixtures,'prep.json'),'utf8'));
 morningFile.data.store='SIMULATED STORE ALPHA';
 await p.locator('#restore-file').setInputFiles({name:'simulated-morning.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(morningFile))});
 await expect(p.locator('#status')).toHaveText('Backup restored');
 await bottom('Daily');await expect(p.locator('#carry-beef')).toHaveValue('1.25');
 await expect(p.locator('[data-done=cheese]')).toBeChecked();
 await bottom('Week');await p.locator('#week-range-rolling').click();await expect(p.locator('#week-range-rolling')).toHaveAttribute('aria-pressed','true');
 const morning=await backup('#backup');await bottom('Daily');
 await p.locator('#mode-afternoon').click();
 await expect(p.locator('#af-workspace-name')).toContainText('STORE FIELD TRIAL');
 const seedAf=async store=>{
   await bottom('Import');
   await p.locator('#af-files').setInputFiles([0,1].map(offset=>({name:'simulated-'+offset+'.csv',mimeType:'text/csv',buffer:Buffer.from(csv({store,offset}))})));
   await expect(p.locator('#af-counts')).toContainText('8 new');
   await p.locator('#af-apply').click();await expect(p.locator('#status')).toHaveText('Reviewed forecast imported');
 };
 await seedAf('SIMULATED STORE ALPHA');await p.locator('#af-carry-beef').fill('2.5');await p.locator('#af-date').focus();await expect(p.locator('#status')).toHaveText('Draft carryover saved');await p.locator('#af-snapshot').click();await expect(p.locator('#status')).toHaveText('Field trial snapshot saved');
 const afternoon=await backup('#af-backup');
 await p.locator('#af-workspace-switch').click();await expect(p.locator('#af-workspace-name')).toContainText('SYNTHETIC TESTING WORKSPACE');await seedAf('SYNTHETIC-DEMO TEST STORE');
 await p.locator('#af-carry-beef').fill('3.5');await p.locator('#af-date').focus();await expect(p.locator('#status')).toHaveText('Draft carryover saved');
 const demo=await backup('#af-backup');
 await p.locator('#af-workspace-switch').click();await expect(p.locator('#af-workspace-name')).toContainText('STORE FIELD TRIAL');
 await bottom('Daily');await expect(p.locator('#af-carry-beef')).toHaveValue('2.5');
 await flush();
 await open('settings/');await p.locator('#suite-theme').selectOption('dark');await expect(p.locator('#preference-status')).toHaveText('Preference saved');
 await open('');await ready();
 live=candidate;
 await p.evaluate(async()=>await (await navigator.serviceWorker.ready).update());
 await expect(p.locator('#suite-update')).toBeVisible({timeout:30000});
 consent=false;await p.locator('#suite-update').click();
 assert.ok(await p.evaluate(async()=>!!(await navigator.serviceWorker.ready).waiting),'Decline must retain waiting worker');
 await expect(p.locator('#buildIdentity')).toHaveText(old.commit);
 consent=true;await p.locator('#suite-update').click();await expect(p.locator('#buildIdentity')).toHaveText(next.commit,{timeout:30000});
 await ready();assert.equal(updates,2);
 for(const file of artwork)assert.equal(await cachedHash(file),after.files[file],file+' updated');
 await expect(p.locator('html')).toHaveAttribute('data-suite-theme','dark');
 assert.deepEqual(await p.locator('.suite-nav a').allTextContents(),['Operations Hub','Inventory','Order','Prep']);
 await open('inventory/');assert.deepEqual(await data('fg-inventory-v1'),inventory);
 // Existing custom tare, counts, history and preferences survive exactly;
 // exercise accumulating with the preserved custom calibration (9 oz, .07).
 await expect(p.locator('#result')).toHaveText('102 EA');
 await p.locator('#addContainer').click();
 await expect(p.locator('#weight')).toHaveValue('');
 await expect(p.locator('#result')).toHaveText('102 EA');
 await p.locator('#weight').fill('23');
 await expect(p.locator('#result')).toHaveText('302 EA');
 await p.locator('#addContainer').click();
 await p.locator('#extra').fill('10');
 await expect(p.locator('#result')).toHaveText('310 EA');
 await flush();const inventoryMulti=await data('fg-inventory-v1');
 assert.equal(inventoryMulti.entries[0].tare,inventory.entries[0].tare);
 assert.equal(inventoryMulti.entries[0].factor,inventory.entries[0].factor);
 assert.deepEqual(inventoryMulti.history,inventory.history);
 const capture=async selector=>{const pending=p.waitForEvent('download');await p.locator(selector).click();const f=await pending;return {name:f.suggestedFilename(),data:JSON.parse(await fs.readFile(await f.path(),'utf8'))}};
 const multiBackup=await capture('#backup');
 assert.equal(multiBackup.data.version,2);assert.equal(multiBackup.data.format,'fg-inventory-multi-container');
 await p.locator('#file').setInputFiles(await syntheticFile('inventory'));
 await expect(p.locator('#notice')).toHaveText('Backup restored.');await expect(p.locator('#result')).toHaveText('102 EA');
 const recovery=await capture('button:text-is("Download pre-import snapshot")');
 assert.equal(recovery.name,'suite-production-pre-import-backup.json');assert.deepEqual(recovery.data,multiBackup.data);
 await p.locator('#file').setInputFiles({name:recovery.name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(recovery.data))});
 await expect(p.locator('#notice')).toHaveText('Backup restored.');
 await expect(p.locator('#result')).toHaveText('310 EA');await flush();
 assert.deepEqual(await data('fg-inventory-v1'),inventoryMulti);

 await open('order/');await flush();assert.deepEqual(await data('fg-order-v1'),migratedOrder);
 assert.deepEqual((await data('fg-order-v1')).history,order.history);
 assert.deepEqual((await data('fg-order-v1')).safety,order.safety);
 await open('prep/');await expect(p.locator('#af-workspace-name')).toContainText('STORE FIELD TRIAL');await expect(p.locator('#af-carry-beef')).toHaveValue('2.5');
 assert.deepEqual(await backup('#af-backup'),afternoon);
 await p.locator('#af-workspace-switch').click();await expect(p.locator('#af-workspace-name')).toContainText('SYNTHETIC TESTING WORKSPACE');await bottom('Daily');await expect(p.locator('#af-carry-beef')).toHaveValue('3.5');
 assert.deepEqual(await backup('#af-backup'),demo);
 await p.locator('#mode-morning').click();await bottom('Daily');await expect(p.locator('#carry-beef')).toHaveValue('1.25');await expect(p.locator('[data-done=cheese]')).toBeChecked();
 assert.deepEqual(await backup('#backup'),morning);
 await bottom('Week');await expect(p.locator('#week-range-rolling')).toHaveAttribute('aria-pressed','true');await p.locator('#week-range-calendar').click();await p.locator('#calendar-date').fill(Object.keys(morning.data.days).sort()[0]);await expect(p.locator('[data-calendar-date]').first()).toContainText('Mon');await expect(p.locator('[data-calendar-date]').last()).toContainText('Sun');await p.locator('#print').click();await expect(p.locator('#report-preview svg')).toBeVisible();await p.locator('#report-close').click();assert.deepEqual(await backup('#backup'),morning);
 await open('');
 const sentinels=await p.evaluate(async()=>{const v=await new Promise((resolve,reject)=>{const r=indexedDB.open('fg-suite-test-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('sentinel').objectStore('sentinel').get('value');q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=reject};r.onerror=reject});return [localStorage.getItem('fg-inventory-v1'),localStorage.getItem('fg-order-v1'),v,await (await (await caches.open('fg-unrelated-upgrade-sentinel')).match(new URL('sentinel',location.href))).text()]});
 assert.deepEqual(sentinels,['standalone-sentinel','standalone-sentinel','TEST sentinel','sentinel']);
 assert.ok((await p.evaluate(()=>caches.keys())).includes('fg-suite-production-v1-'+old.commit),'Previous production rollback cache retained');
 offline=true;
 assert.equal((await p.request.get(base+'version.json')).status(),503);
 for(const file of artwork)assert.equal(await cachedHash(file),after.files[file],file+' offline');
 await open('inventory/');assert.deepEqual(await data('fg-inventory-v1'),inventoryMulti);await expect(p.locator('#result')).toHaveText('310 EA');
 await open('order/');await flush();assert.deepEqual(await data('fg-order-v1'),migratedOrder);
 assert.deepEqual((await data('fg-order-v1')).history,order.history);
 assert.deepEqual((await data('fg-order-v1')).safety,order.safety);
 await open('prep/');await expect(p.locator('#carry-beef')).toHaveValue('1.25');await bottom('Week');await expect(p.locator('#week-range-calendar')).toHaveAttribute('aria-pressed','true');await p.locator('#calendar-date').fill(Object.keys(morning.data.days).sort()[0]);await p.locator('#print').click();await expect(p.locator('#report-preview svg')).toBeVisible();await p.locator('#report-close').click();await bottom('Daily');await p.locator('#mode-afternoon').click();await expect(p.locator('#af-workspace-name')).toContainText('SYNTHETIC TESTING WORKSPACE');await expect(p.locator('#af-carry-beef')).toHaveValue('3.5');await p.locator('#af-workspace-switch').click();await expect(p.locator('#af-workspace-name')).toContainText('STORE FIELD TRIAL');await bottom('Daily');await expect(p.locator('#af-carry-beef')).toHaveValue('2.5');
 console.log(engine+': actual v1.0.7 → v1.0.8 controlled update passed; Phase 1 yield migration, exact custom state and history, multi-container backup/recovery and offline totals verified; all module backups, histories, completion, store and demo data, appearance, offline operation and isolation preserved');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
