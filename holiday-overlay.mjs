// Production-only integration of the newly certified standalone Prep source.
// The immutable Hub TEST reference and its full regression suites are retained.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [inputArg,prepArg,checkoutArg]=process.argv.slice(2);
const input=path.resolve(inputArg),prep=path.resolve(prepArg),checkout=path.resolve(checkoutArg);
const pin=JSON.parse(fs.readFileSync(new URL('./prep-holiday-pin.json',import.meta.url)));
const old=JSON.parse(fs.readFileSync(new URL('./production-pins.json',import.meta.url))).prep;
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(execFileSync('git',['-C',prep,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),pin.commit);
const files=execFileSync('git',['-C',prep,'ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
assert.deepEqual(files,Object.keys(pin.files).sort());
for(const f of files)assert.equal(hash(fs.readFileSync(path.join(prep,f))),pin.files[f],f);
const {transformPrep,descriptor,assets}=await import(pathToFileURL(path.join(checkout,'integration/prep.mjs')));
const d=descriptor(prep),prior=descriptor(path.join(checkout,'upstream/prep'));
for(const k of ['id','contract','storageSchema','backupSchema','capabilities'])assert.deepEqual(d[k],prior[k]);
assert.equal(d.version,pin.version);
for(const f of ['storage.mjs','backup.mjs','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'])assert.equal(pin.files['public/'+f],old.files['public/'+f],f);
const read=f=>fs.readFileSync(path.join(input,f));
const manifest=JSON.parse(read('asset-manifest.json'));
const version=JSON.parse(read('version.json'));
assert.equal(manifest.commit,'40ad76f46483fe2d31cd321c11397ccf951e2bcb');
assert.equal(version.commit,manifest.commit);assert.equal(version.modules.prep.commit,old.commit);
for(const [f,h] of Object.entries(manifest.files))assert.equal(hash(read(f)),h,f);
const priorFiles={...manifest.files};
const html=read('prep/index.html').toString(),start=html.indexOf('<div class="suite-bar">'),end=html.indexOf('<header class="app-header">',start);
assert.ok(start>=0&&end>start);
const bar=html.slice(start,end);
const transformed=transformPrep(prep,bar);
for(const f of assets){
 const rel='prep/'+f;assert.ok(Object.hasOwn(manifest.files,rel));
 const bytes=Object.hasOwn(transformed,f)?Buffer.from(transformed[f]):fs.readFileSync(path.join(prep,'public',f));
 fs.writeFileSync(path.join(input,rel),bytes);manifest.files[rel]=hash(bytes);
 if(['backup.mjs','storage.mjs','icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'].includes(f))assert.equal(manifest.files[rel],priorFiles[rel],f);
}
version.modules.prep={...version.modules.prep,...pin};
const bytes=Buffer.from(JSON.stringify(version,null,2)+'\n');fs.writeFileSync(path.join(input,'version.json'),bytes);manifest.files['version.json']=hash(bytes);
for(const [f,h] of Object.entries(priorFiles))if(!f.startsWith('prep/')&&f!=='version.json')assert.equal(manifest.files[f],h,f);
fs.writeFileSync(path.join(input,'asset-manifest.json'),JSON.stringify(manifest,null,2));
console.log('Verified '+files.length+'/'+files.length+' newly pinned standalone Prep files; transformed runtime only; Inventory, Order and Hub baseline assets unchanged.');
