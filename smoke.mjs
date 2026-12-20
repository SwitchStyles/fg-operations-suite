import { chromium, firefox, webkit } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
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
 assert.equal(await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(location.pathname);return new URL(r.scope).pathname}),scope);
 const response=await p.request.get(base+'version.json');const v=await response.json();assert.equal(v.environment,'PRODUCTION');assert.equal(v.suiteVersion,'1.0.1');
 for(const [tab,heading] of [['Inventory',/^Inventory Calculator$/],['Order',/Order Calculator/],['Prep',/Prep Calculator/]]){
   await p.getByRole('link',{name:'Open '+tab,exact:true}).click();
   await p.getByRole('heading',{name:heading,level:1}).waitFor();
   await p.waitForFunction(()=>window.suiteModuleReady===true);
   const id=tab.toLowerCase(),icon=p.locator(tab==='Prep'?'.brand img':'.app-mark'),meta=p.locator(tab==='Prep'?'.brand small':'.brand-meta');
   assert.equal(await meta.textContent(),'v'+v.modules[id].version);
   assert.equal(v.modules[id].version,tab==='Prep'?'1.2.1':'2.0.1');
   await icon.waitFor();await p.waitForFunction(sel=>{const i=document.querySelector(sel);return i?.complete&&i.naturalWidth===192},tab==='Prep'?'.brand img':'.app-mark');
   const href=await icon.evaluate(i=>i.src);assert.deepEqual(await (await p.request.get(href)).body(),await fs.readFile(path.join(folder,id,'icon-192.png')));
   assert.equal(await p.locator('#network').textContent(),'Online');assert.equal(await p.locator('#network').getAttribute('role'),'status');assert.equal(await p.locator('#network').getAttribute('aria-live'),'polite');
   for(const width of [320,375,390,430,844]){
    await p.setViewportSize({width,height:844});const r=await icon.boundingBox();assert.equal(r.width,44);assert.equal(r.height,44);const title=await p.locator(tab==='Prep'?'.brand h1':'.brand-name').boundingBox(),toggle=await p.locator('#themeToggle').boundingBox();assert.ok(r.x+r.width<=title.x+1&&title.x+title.width<=toggle.x+1&&toggle.x+toggle.width<=width+1);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }
   await p.setViewportSize({width:390,height:844});
   await p.locator('#themeToggle').click();await p.evaluate(()=>window.suiteStorage.flush());
   const appearance=await p.locator('#themeToggle').getAttribute('aria-label');
   await p.reload();await p.waitForFunction(()=>window.suiteModuleReady===true);
   assert.equal(await p.locator('#themeToggle').getAttribute('aria-label'),appearance);
   try{await c.setOffline(true);await p.waitForFunction(()=>document.getElementById('network').textContent==='Offline')}finally{await c.setOffline(false)}
   if(tab==='Prep'){
     await p.getByRole('button',{name:/Switch to afternoon prep/i}).click();
     await p.getByText(/Manager field trial: verify quantities/i).first().waitFor();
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
 await p.reload({waitUntil:'domcontentloaded'});
 for(const tab of ['Inventory','Order','Prep']){
   await p.getByRole('link',{name:'Open '+tab,exact:true}).click();
   await p.waitForFunction(()=>window.suiteModuleReady===true);
   await p.waitForFunction(sel=>{const i=document.querySelector(sel);return i?.complete&&i.naturalWidth===192},tab==='Prep'?'.brand img':'.app-mark');
   await p.getByRole('link',{name:'Operations Hub',exact:true}).click();
 }
 console.log(engine+': production routing, isolated installation, morning/afternoon mode persistence and three-module offline handoff passed');
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
