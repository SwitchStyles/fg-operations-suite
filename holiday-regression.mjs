// Run the complete certified holiday logic suite against the actual final Hub
// Prep runtime rather than a mocked or standalone calculator implementation.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [siteArg,pinArg]=process.argv.slice(2),site=path.resolve(siteArg),pin=path.resolve(pinArg);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hub-holiday-'));
try{
 fs.cpSync(path.join(site,'prep'),path.join(tmp,'public'),{recursive:true});
 fs.mkdirSync(path.join(tmp,'tests'));fs.mkdirSync(path.join(tmp,'scripts'));
 for(const f of ['tests/holiday.test.mjs','tests/afternoon-fixtures.mjs','scripts/fixtures.mjs'])fs.copyFileSync(path.join(pin,f),path.join(tmp,f));
 const output=execFileSync(process.execPath,['--test','--test-reporter=tap','tests/holiday.test.mjs'],{cwd:tmp,encoding:'utf8'});
 console.log(output);for(const expected of ['# tests 33','# pass 33','# fail 0','# skipped 0'])assert.ok(output.split('\n').includes(expected),expected);
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
