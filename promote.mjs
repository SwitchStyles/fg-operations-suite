import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const source='d34802dee0d6c1fa2d6464582f300043822b29b3';
const pins=JSON.parse(fs.readFileSync(new URL('./production-pins.json',import.meta.url)));
const [input,output,commit]=process.argv.slice(2);
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.match(commit??'',/^[a-f0-9]{40}$/);assert.ok(input&&output&&path.resolve(input)!==path.resolve(output));
const manifest=JSON.parse(fs.readFileSync(path.join(input,'asset-manifest.json')));
assert.equal(manifest.commit,source);
for(const [f,h] of Object.entries(manifest.files))assert.equal(hash(fs.readFileSync(path.join(input,f))),h,f);
const v=JSON.parse(fs.readFileSync(path.join(input,'version.json')));
assert.equal(v.environment,'TEST');assert.equal(v.commit,source);
assert.equal(v.suiteVersion,'1.0.7');
for(const [n,pin] of Object.entries(pins)){
 assert.equal(v.modules[n].version,pin.version);assert.equal(v.modules[n].commit,pin.commit);assert.deepEqual(v.modules[n].files,pin.files);
}
fs.rmSync(output,{recursive:true,force:true});fs.mkdirSync(output,{recursive:true});
const read = f=>fs.readFileSync(path.join(output,f),'utf8');
const write=(f,s)=>fs.writeFileSync(path.join(output,f),s);
function edit(f,a,b){const s=read(f);assert.equal(s.split(a).length,2,f+': '+a);write(f,s.replace(a,()=>b));}
const built=new Date().toISOString();
const blocked=f=>/^(fixtures|compatibility)\//.test(f)||/^shared\/native-(boot|storage)\.mjs$/.test(f);
const iconName=f=>/^(hub|inventory-hub|order-hub|prep-hub)-test-(favicon|touch)-r1\.png$/.test(f)?f.replace('-test-','-production-'):f;
const iconUrls=s=>s.replace(/(?:hub|inventory-hub|order-hub|prep-hub)-test-(?:favicon|touch)-r1\.png/g,iconName);
for(const f of Object.keys(manifest.files).filter(f=>!blocked(f))){
 const p=path.join(output,iconName(f));fs.mkdirSync(path.dirname(p),{recursive:true});let bytes=fs.readFileSync(path.join(input,f));
 if(/\.(html|mjs|js|json)$/.test(f)&&!['sw.js','version.json','application-registry.json'].includes(f)){
   let s=bytes.toString().replaceAll('fg-suite-test-', 'fg-suite-production-').replaceAll('fg-prep-suite-test-', 'fg-prep-suite-production-')
    .replaceAll('Operations Hub TEST','Operations Hub').replaceAll('Ops Hub TEST','Ops Hub').replaceAll('Update TEST','Update now')
    .replaceAll('TEST · synthetic data only','Production').replaceAll('isolated Suite TEST storage','isolated Hub storage');
   if(f.endsWith('.html')){
     s=iconUrls(s).replaceAll(source,commit).replaceAll(manifest.built,built);
     // Keep the four primary links. Utility routes stay available from Home.
     s=s.replace(/<a data-suite-nav[^>]*(?:data-developer|data-utility)[^>]*>[^]*?<\/a>/g,'');
   }
   bytes=s;
 } fs.writeFileSync(p,bytes);
}
let html=read('index.html').replace(/<article data-module="compatibility"[^]*?<\/article>/,'');
write('index.html',html);
edit('index.html','v1.0.7 TEST · Revision 1','v1.0.7 · Production');
edit('index.html','Use synthetic data only. Your standalone calculator apps are unchanged.','Inventory, Order and Prep in one app. Data stays on this device.');
edit('index.html','Synthetic backup migration','Bring over your data');
const migrationNav=read('migration/index.html').match(/<div class="suite-nav"[^]*?<\/div>/)[0];
write('migration/index.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Bring over your data | Operations Hub</title><link rel="manifest" href="../manifest.json"><link rel="stylesheet" href="../styles.css"><link rel="stylesheet" href="../shared/suite.css"><main>${migrationNav}<h1>Bring over your data</h1><p>Existing Hub data stays in place. Keep your existing Home Screen apps installed and save backups privately in Files. Never upload store backups to GitHub.</p><ol><li>Open each original Home Screen app and use its own backup export.</li><li>Open the matching calculator in the production Hub and use its built-in restore. Restore replaces the selected calculator's data in this Hub. Export any new Hub data first.</li><li>Verify a recorded count, order or prep entry before relying on the Hub. Morning Prep and Afternoon Prep use separate backups; restore each in its matching mode.</li></ol><p>The TEST Hub is separate. Do not move practice data into production.</p><p id="suite-update-status" role="status"></p><button id="suite-update" hidden>Update now</button></main><script src="../shared/pwa.js"></script><script src="../shared/preferences.js"></script></html>`);
let settings=read('settings/index.html').replace('<p>TEST · Synthetic data only · Production disabled</p>','<p>Production build</p>').replace(/<label><input[^>]+id="developer-mode"[^]*?<\/p>/,'').replace(/<p>Physical feasibility only:[^]*?<button id="physical-update">[^]*?<\/button>/,'');
assert.ok(!settings.includes('physical-update')&&!settings.includes('developer-mode'));write('settings/index.html',settings);
const pwa=read('shared/pwa.js'); const lo=pwa.indexOf("  const physical=document.getElementById('physical-update');"),hi=pwa.indexOf('  button.onclick=',lo);assert.ok(lo>=0&&hi>lo);
write('shared/pwa.js',(pwa.slice(0,lo)+pwa.slice(hi)).replaceAll('verified TEST update','verified update').replaceAll('Verified TEST update','Verified update').replaceAll('the TEST update','the update'));
// The recovery download belongs to this production Hub, never TEST. Payload is unchanged.
edit('shared/module-boot.js','suite-test-pre-import-backup.json','suite-production-pre-import-backup.json');
edit('prep/app.mjs',"PREP_ENVIRONMENT='TEST'","PREP_ENVIRONMENT='PRODUCTION'");
edit('prep/app.mjs','Suite TEST field trial simulation: use synthetic data only. Never use this workspace for operational prep.','Manager field trial: verify quantities against actual usage and store procedures before acting.');
edit('prep/app.mjs','Only Prep TEST data will change.','Only Prep data in this Hub will change.');
edit('prep/app.mjs','Isolated Prep TEST storage ready','Isolated Hub Prep storage ready');
edit('prep/app.mjs','New Suite TEST update ready','New Hub update ready');
edit('prep/app.mjs',' · Suite TEST',' · Operations Hub');
assert.ok(read('prep/app.mjs').includes("esc(build.sourceCommit??'development')"));
const reg=JSON.parse(fs.readFileSync(path.join(input,'application-registry.json')));
reg.applications=reg.applications.filter(m=>m.id!=='compatibility');write('application-registry.json',JSON.stringify(reg,null,2));
delete v.modules.compatibility;
write('version.json',JSON.stringify({...v,suiteVersion:'1.0.7',commit,sha:commit,built,environment:'PRODUCTION',sourceCommit:source,phase:'production',modules:v.modules},null,2));
const sw=fs.readFileSync(path.join(input,'sw.js'),'utf8');
let worker=sw.replace(source,commit).replace(/^const physical=.*\n/m,'').replace("const CACHE='fg-suite-test-v1-'+BUILD+(physical?'-physical2':'');","const CACHE='fg-suite-production-v1-'+BUILD;").replace(/^const assets=(\[.*\]);$/m,(_,s)=>'const assets='+JSON.stringify(JSON.parse(s).filter(x=>!blocked(x)).map(iconName))+';');
assert.match(worker,/const CACHE='fg-suite-production-v1-'\+BUILD/);assert.doesNotMatch(worker,/physical|fixtures\/|compatibility\//);write('sw.js',worker);
const files={};for(const f of fs.readdirSync(output,{recursive:true}).sort())if(fs.statSync(path.join(output,f)).isFile())files[f]=hash(fs.readFileSync(path.join(output,f)));
write('asset-manifest.json',JSON.stringify({commit,built,sourceCommit:source,files},null,2));
for(const f of Object.keys(files))assert.ok(!blocked(f));
for(const f of ['order/app.js','inventory/app.js','prep/calculator.mjs','prep/import.mjs','prep/backup.mjs'])assert.equal(files[f],manifest.files[f],f+' calculation/backup implementation must be unchanged');
assert.match(read('shared/storage.js'),/const DB='fg-suite-production-v1'/);
assert.match(read('prep/storage.mjs'),/DB_NAME='fg-suite-production-module-prep'/);
assert.match(read('prep/module.mjs'),/AFTERNOON_DB='fg-suite-production-module-prep-afternoon'/);
assert.match(read('prep/app.mjs'),/PREP_ENVIRONMENT='PRODUCTION', backupNames=backupFilenames\(PREP_ENVIRONMENT\)/);assert.doesNotMatch(read('prep/app.mjs'),/PREP_ENVIRONMENT='TEST'|download\(['"]prep-test-backup/);
assert.match(read('prep/app.mjs'),/Manager field trial/);assert.match(read('prep/app.mjs'),/mapping certification remains pending/);
assert.doesNotMatch(read('index.html')+read('settings/index.html'),/Feasibility|Synthetic backup migration|Prepare controlled TEST|Operations Hub TEST/);
// Guard the production-only navigation transform on every launchable route.
for(const f of ['index.html','inventory/index.html','order/index.html','prep/index.html','migration/index.html','settings/index.html']){
 const nav=read(f).match(/<div class="suite-nav"[^]*?<\/div>/)?.[0];assert.ok(nav,f+' navigation');
 const links=[...nav.matchAll(/<a [^>]*>([^]*?)<\/a>/g)];
 assert.equal(links.length,4,f+' primary link count');
 assert.deepEqual(links.map(x=>x[1].match(/<span>([^<]+)<\/span>/)?.[1]),['Operations Hub','Inventory','Order','Prep']);
 assert.equal((nav.match(/<img /g)||[]).length,4);
 const active=(nav.match(/aria-current="page"/g)||[]).length;
 assert.equal(active,['migration/index.html','settings/index.html'].includes(f)?0:1,f+' active link');
 assert.doesNotMatch(nav,/data-developer|data-utility|migration\/|settings\//);
}
const home=read('index.html');
assert.match(home,/<article class="actions"><a class="secondary" href="migration\/">Bring over your data<\/a><a class="secondary" href="settings\/">Build diagnostics<\/a><\/article>/);
assert.ok(home.indexOf('class="actions"')>home.indexOf('Open Prep'));
for(const f of Object.keys(files).filter(x=>x.endsWith('.png')))assert.equal(files[f],manifest.files[f.replace('-production-','-test-')],f+' exact branded artwork');
assert.equal(files['favicon.ico'],manifest.files['favicon.ico']);
assert.equal(files['shared/suite.css'],manifest.files['shared/suite.css'],'Certified scroll-stability CSS remains intact');
console.log('Stamped and verified '+Object.keys(files).length+' production assets from '+source);

