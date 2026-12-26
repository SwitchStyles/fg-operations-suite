// Capture the actual preceding stamped production build, not a synthetic recreation.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir=path.resolve(process.argv[2]),base='https://switchstyles.github.io/fg-operations-suite/';
const prior='a20a8b5d2df0a8b5feba60f8ab657fbb53a3b8a8';
const hash=b=>createHash('sha256').update(b).digest('hex');
async function get(f){
 const r=await fetch(base+f+'?prior='+prior,{cache:'no-store',signal:AbortSignal.timeout(30000)});
 assert.ok(r.ok,f+' HTTP '+r.status);return Buffer.from(await r.arrayBuffer());
}
const bytes=await get('asset-manifest.json'),m=JSON.parse(bytes);
assert.equal(m.commit,prior,'Live production must still be the exact preceding verified release');
assert.equal(m.sourceCommit,'66e14d4759c67a3f3dd8c73a68fcb8d97602a71d');
await fs.mkdir(dir,{recursive:false});await fs.writeFile(path.join(dir,'asset-manifest.json'),bytes);
for(const [f,h] of Object.entries(m.files)){
 assert.match(f,/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/);assert.ok(f.split('/').every(x=>x!=='.'&&x!=='..'&&x.length));
 assert.match(h,/^[a-f0-9]{64}$/);const b=await get(f);assert.equal(hash(b),h,f);
 const target=path.join(dir,f);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,b);
}
const v=JSON.parse(await fs.readFile(path.join(dir,'version.json'),'utf8'));
assert.equal(v.commit,prior);assert.equal(v.environment,'PRODUCTION');assert.equal(v.suiteVersion,'1.0.5');assert.equal(v.modules.prep.version,'1.3.0');
assert.deepEqual(await get('asset-manifest.json'),bytes,'Live manifest changed during capture');
console.log('Verified actual preceding production build '+prior+' with '+Object.keys(m.files).length+' exact assets');
