'use strict';
// Beta 0.7 regression guard. The development clock touched every rule that depends on the year. With the "recorded history" timeline
// (and in the original Aldermere game) the game must be byte-for-byte what it was in 0.6.1: same seed, same complete state at every checkpoint.
// The reference hashes were written with the unmodified 0.6.1 engine (commit 35565e5) by tests/helpers/golden.cjs.
// If a later version changes a rule on purpose, this test must be updated on purpose: regenerate the fixture and say why in the changelog.
const assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/engine.cjs'),G=require('./helpers/golden.cjs');
const H=load(),gold=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','recorded-golden-0.6.1.json'),'utf8'));
let n=0,marks=0;const bad=[];
for(const c of G.cases(H)){
  const want=gold.cases[c.id];assert.ok(want,'no reference for '+c.id);
  const got=G.run(H,c,gold.years,gold.every);n++;marks+=got.marks.length+1;
  if(JSON.stringify(got)!==JSON.stringify(want)){const i=got.marks.findIndex((m,k)=>m!==want.marks[k]);bad.push(c.id+': differs '+(got.start!==want.start?'at the start year ('+got.start+' vs '+want.start+')':i>=0?'from checkpoint '+i+' (year '+(got.start+i*gold.every)+')':'at the end ('+got.end+' '+got.phase+' vs '+want.end+' '+want.phase+')'));}
}
if(bad.length)console.error(bad.slice(0,12).join('\n'));
assert.strictEqual(bad.length,0,bad.length+' of '+n+' campaigns differ from 0.6.1; first: '+bad[0]);
assert.strictEqual(n,Object.keys(gold.cases).length,'case list changed');
console.log(n+' campaigns identical to '+gold.engine+' in '+marks+' complete-state checkpoints (recorded history and Aldermere)');
