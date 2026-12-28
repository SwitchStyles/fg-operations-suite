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
const previousCommit='d54d48082daf7a346bcef4d93f7aaf7b88919c72';
async function verified(dir){
 const m=JSON.parse(await fs.readFile(dir+'/asset-manifest.json','utf8'));
 for(const [f,h] of Object.entries(m.files))assert.equal(createHash('sha256').update(await fs.readFile(path.join(dir,f))).digest('hex'),h,f);
 const v=JSON.parse(await fs.readFile(dir+'/version.json','utf8'));
 assert.equal(v.commit,m.commit);assert.equal(v.environment,'PRODUCTION');return v;
}
const old=await verified(prior),next=await verified(candidate);
assert.equal(old.commit,previousCommit);assert.equal(old.suiteVersion,'1.0.6');assert.equal(next.suiteVersion,'1.0.7');
assert.equal(old.sourceCommit,'14ef340e0508002b79607971fb08e196fd1e2b27');assert.equal(next.sourceCommit,'d34802dee0d6c1fa2d6464582f300043822b29b3');
assert.equal(old.storageSchema,next.storageSchema);assert.equal(next.storageSchema,1);
assert.equal(old.modules.inventory.version,'2.0.1');assert.equal(next.modules.inventory.version,'2.1.0');assert.equal(next.modules.inventory.commit,'3e7f08630fec633edaa2956d1dc941ffadcf7580');
assert.deepEqual(old.modules.order,next.modules.order);assert.deepEqual(old.modules.prep,next.modules.prep);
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
const revised=new Set(['index.html','inventory/app.js','inventory/index.html','order/app.js','order/index.html','shared/module-boot.js','sw.js','version.json']);
for(const f of Object.keys(before.files)){
 if(!revised.has(f))assert.equal(after.files[f],before.files[f],f+' unchanged runtime');
}
const normalize=(s,v)=>s.replaceAll(v.commit,'__COMMIT__').replaceAll(v.built,'__BUILT__').replaceAll('v'+v.suiteVersion+' · Production','__VERSION__').replaceAll('Integrated v'+v.modules.inventory.version,'Integrated __INVENTORY_VERSION__');
for(const f of ['index.html','order/index.html'])assert.equal(normalize(await fs.readFile(prior+'/'+f,'utf8'),old),normalize(await fs.readFile(candidate+'/'+f,'utf8'),next),f+' metadata-only change');
const oldOrder=await fs.readFile(prior+'/order/app.js','utf8'),newOrder=await fs.readFile(candidate+'/order/app.js','utf8');
const saved="resetFilters();status.textContent='Saved to Order History.'";
assert.equal(oldOrder.split(saved).length,2);
assert.equal(newOrder,oldOrder.replace(saved,saved+";if(tab==='Order History')render()"),'Only the certified Hub Order History refresh may change Order code');
const oldBoot=await fs.readFile(prior+'/shared/module-boot.js','utf8'),newBoot=await fs.readFile(candidate+'/shared/module-boot.js','utf8');
assert.equal(newBoot,oldBoot.replace("const url=URL.createObjectURL(new Blob([r.values[key]],{type:'application/json'}));","let payload=r.values[key];if(key==='fg-inventory-v1'){const snapshot=JSON.parse(payload);if(snapshot.entries.some(e=>e.containers?.length))payload=JSON.stringify({...snapshot,version:2,format:'fg-inventory-multi-container'});}const url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));").replace('suite-test-pre-import-backup.json','suite-production-pre-import-backup.json'),'Only certified multi-container recovery and production filename may change boot code');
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
 await p.locator('#restore').setInputFiles(await syntheticFile('order'));
 await expect.poll(async()=>{await flush();return (await data('fg-order-v1')).products[5][2]}).toBe(700);
 const order=await data('fg-order-v1');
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

 await open('order/');assert.deepEqual(await data('fg-order-v1'),order);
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
 await open('order/');assert.deepEqual(await data('fg-order-v1'),order);
 await open('prep/');await expect(p.locator('#carry-beef')).toHaveValue('1.25');await bottom('Week');await expect(p.locator('#week-range-calendar')).toHaveAttribute('aria-pressed','true');await p.locator('#calendar-date').fill(Object.keys(morning.data.days).sort()[0]);await p.locator('#print').click();await expect(p.locator('#report-preview svg')).toBeVisible();await p.locator('#report-close').click();await bottom('Daily');await p.locator('#mode-afternoon').click();await expect(p.locator('#af-workspace-name')).toContainText('SYNTHETIC TESTING WORKSPACE');await expect(p.locator('#af-carry-beef')).toHaveValue('3.5');await p.locator('#af-workspace-switch').click();await expect(p.locator('#af-workspace-name')).toContainText('STORE FIELD TRIAL');await bottom('Daily');await expect(p.locator('#af-carry-beef')).toHaveValue('2.5');
 console.log(engine+': actual v1.0.6 → v1.0.7 controlled update passed; multi-container backup/recovery and offline totals verified; all module backups, histories, completion, store and demo data, appearance, offline operation and isolation preserved');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
