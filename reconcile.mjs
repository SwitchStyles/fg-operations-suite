import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [checkout,pinsDir]=process.argv.slice(2);
const lock=JSON.parse(fs.readFileSync(path.join(checkout,'module-lock.json')));
const pins=JSON.parse(fs.readFileSync(new URL('./production-pins.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(lock.suiteVersion,'1.0.2');
assert.deepEqual(lock.historicalMetadataException,{
 module:'order',commit:'c6dd9b06c374113debd1084ca8738f0c81c10548',
 path:'docs/header-standardization-r1-release.md',
 sha256:'875c80979c7ba683b227e3fdfe5328fb0e85dcb578d87130a4a6987bb29e3672',
 scope:'Non-runtime historical release note omitted from TEST checkout; original source digest retained; not evidence of Hub physical verification.'
});
let verified=0;
for(const [id,pin] of Object.entries(pins)){
 const dir=path.join(pinsDir,id);
 assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin.commit);
 const files=execFileSync('git',['-C',dir,'ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
 assert.deepEqual(files,Object.keys(pin.files).sort());
 for(const k of ['version','commit','repository','files'])assert.deepEqual(lock.modules[id][k],pin[k],id+' '+k);
 // Verify the full real source, including the historical note, read-only.
 // The certified TEST snapshot remains untouched; its single approved
 // omitted non-runtime note is never needed in the production site.
 for(const f of files){
  const expected=pin.files[f],snapshot=path.join(checkout,'upstream',id,f);
  assert.equal(hash(fs.readFileSync(path.join(dir,f))),expected,id+'/'+f);
  const exception=lock.historicalMetadataException;
  if(id===exception.module&&f===exception.path){
   assert.equal(expected,exception.sha256);assert.equal(fs.existsSync(snapshot),false);
  }else assert.equal(hash(fs.readFileSync(snapshot)),expected,'Certified snapshot '+id+'/'+f);
  verified++;
 }
}
assert.equal(verified,126);
console.log('Reconciled 126/126 pinned production files; all 125 present TEST snapshots exact; approved historical note independently verified against immutable source.');
