import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const basedir=process.argv[2],commit=process.env.GITHUB_SHA;
const base='https://switchstyles.github.io/fg-operations-suite/';
const data=readFileSync(basedir+'/asset-manifest.json');
const manifest=JSON.parse(data);
assert.equal(manifest.commit,commit);
const hash=b=>createHash('sha256').update(b).digest('hex');
const paths={...manifest.files,'asset-manifest.json':hash(data)};
for(const f of Object.keys(paths)){if(f==='index.html'||f.endsWith('/index.html'))paths[f.slice(0,-'index.html'.length)]=paths[f]}
for(let attempt=0;attempt<24;attempt++){
 try{await Promise.all(Object.entries(paths).map(async([f,h])=>{
   const r=await fetch(base+f+'?verify='+commit,{cache:'no-store',signal:AbortSignal.timeout(15000)});
   assert.ok(r.ok,f+' HTTP '+r.status);assert.equal(hash(Buffer.from(await r.arrayBuffer())),h,f);
 }));
 const v=JSON.parse(readFileSync(basedir+'/version.json'));assert.equal(v.environment,'PRODUCTION');
 console.log('Verified '+Object.keys(paths).length+' live URLs for production build '+commit+'; Prep '+v.modules.prep.version);process.exit(0);
 }catch(e){if(attempt===23)throw e;console.log('Waiting for Pages: '+e.message);await new Promise(r=>setTimeout(r,5000));}
}
