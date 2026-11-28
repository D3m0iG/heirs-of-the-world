'use strict';
// Runs every test in tests/ (dependency-free) and prints a summary. Exit code 1 if any fails.
// Usage: node tests/run-all.cjs        (HOTW_FULL=1 for the longer campaigns)
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const files=fs.readdirSync(__dirname).filter(f=>/(\.test\.(js|cjs)|^painterly-[a-z]+\.cjs)$/.test(f)).sort();
let failed=0;const rows=[];
for(const f of files){
  const t0=Date.now();const r=spawnSync(process.execPath,[path.join(__dirname,f)],{encoding:'utf8',env:process.env,timeout:600000});
  const ok=r.status===0,last=((r.stdout||'').trim().split('\n').pop()||'').slice(0,90);
  if(!ok){failed++;process.stdout.write('---- '+f+' FAILED\n'+(r.stdout||'')+(r.stderr||'')+'\n');}
  rows.push((ok?'PASS ':'FAIL ')+f.padEnd(34)+((Date.now()-t0)/1000).toFixed(1).padStart(6)+'s  '+last);
}
console.log(rows.join('\n'));console.log(failed?failed+' of '+files.length+' test files FAILED':'All '+files.length+' test files passed');
process.exit(failed?1:0);
