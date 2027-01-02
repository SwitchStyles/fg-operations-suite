import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [checkout,pinsDir]=process.argv.slice(2);
const lock=JSON.parse(fs.readFileSync(path.join(checkout,'module-lock.json')));
const pins=JSON.parse(fs.readFileSync(new URL('./production-pins.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(lock.suiteVersion,'1.0.8');
assert.equal(lock.environment,'TEST');
assert.equal(lock.storageSchema,1);
assert.equal(lock.historicalMetadataException,undefined,'All pinned snapshots must now be complete');
let verified=0;
for(const [id,pin] of Object.entries(pins)){
 const dir=path.join(pinsDir,id);
 assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin.commit);
 const files=execFileSync('git',['-C',dir,'ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
 assert.deepEqual(files,Object.keys(pin.files).sort());
 for(const k of ['version','commit','repository','files'])assert.deepEqual(lock.modules[id][k],pin[k],id+' '+k);
 // Verify each immutable standalone source and exact TEST snapshot, read-only.
 for(const f of files){
  const expected=pin.files[f],snapshot=path.join(checkout,'upstream',id,f);
  assert.equal(hash(fs.readFileSync(path.join(dir,f))),expected,id+'/'+f);
  assert.equal(hash(fs.readFileSync(snapshot)),expected,'Certified snapshot '+id+'/'+f);
  verified++;
 }
}
assert.equal(verified,151);
console.log('Reconciled 151/151 pinned production files and exact certified TEST snapshots; no exceptions.');
