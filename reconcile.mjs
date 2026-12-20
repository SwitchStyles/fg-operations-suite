import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [checkout,pinsDir]=process.argv.slice(2);
const lockPath=path.join(checkout,'module-lock.json');
const lock=JSON.parse(fs.readFileSync(lockPath));
const pins=JSON.parse(fs.readFileSync(new URL('./production-pins.json',import.meta.url)));
assert.equal(lock.suiteVersion,'1.0.1');
for(const [id,pin] of Object.entries(pins)){
 const dir=path.join(pinsDir,id);
 assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin.commit);
 const files=execFileSync('git',['-C',dir,'ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
 assert.deepEqual(files,Object.keys(pin.files).sort());
 const dest=path.join(checkout,'upstream',id);
 // Preserve the certified TEST checkout for reference/mapped gates; this is
 // called only after those gates, in the independent production build job.
 fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
 for(const f of files){
  const data=fs.readFileSync(path.join(dir,f));
  assert.equal(createHash('sha256').update(data).digest('hex'),pin.files[f],id+'/'+f);
  const target=path.join(dest,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);
 }
 lock.modules[id]={...lock.modules[id],...pin};
}
fs.writeFileSync(lockPath,JSON.stringify(lock,null,2)+'\n');
function edit(file,fn){const p=path.join(checkout,file);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))}
// New standalone production sources already include the certified header.
// Do not overlay a second graphic, badge, or event listener.
edit('integration/build.mjs',s=>{
 assert.ok(s.includes('markup=standardizeLegacyHeader(markup,module);'));
 return s.replace('markup=standardizeLegacyHeader(markup,module);','const hasHeader=markup.includes(headerStatus);assert.ok(hasHeader,"Certified production header absent"); assert.ok(code.includes("function updateHeaderNetwork()"));')
 .replace("+'<script>'+headerNetwork+'</script>'+ending",'+ending');
});
edit('integration/prep.mjs',s=>{
 const lines=s.split('\n');let omitted=0;
 const out=lines.filter(l=>{if(l.includes("html=replace(html,'<span id=\"network\">Online</span>'")||l.includes('app=replace(app,"function network()')||l.includes('Shared header standard, preserving Prep layout')){omitted++;return false}return true});
 assert.equal(omitted,3);return out.join('\n');
});
console.log('Reconciled and hash-verified all three production module trees.');
