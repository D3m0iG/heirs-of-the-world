'use strict';
// Save compatibility: round-trips, older schema upgrade, export-code round-trip and rejection of corrupt data.
const assert=require('node:assert/strict');
const {load}=require('./helpers/engine.cjs');
const H=load();
let n=0;
H.setRng(H.seeded(5));
const s=H.newGame({name:'Tést Ñame',house:'Barros',origin:'craftsman',scenario:'global',geography:H.geo.create('PT','pt-sacavem')});
assert.equal(H.VERSION,6);n++; // schema must not change in 0.4.3
const copy=JSON.parse(JSON.stringify(s));
assert.ok(H.valid(copy));assert.equal(JSON.stringify(copy),JSON.stringify(s));n+=2;
// Export code equivalent to game.js encodeSave/decodeSave (HOTW1: + base64 JSON, UTF-8 safe)
const code='HOTW1:'+Buffer.from(JSON.stringify(s),'utf8').toString('base64');
const back=JSON.parse(Buffer.from(code.replace(/^HOTW1:/,''),'base64').toString('utf8'));
assert.equal(JSON.stringify(back),JSON.stringify(s));assert.ok(H.valid(back));n+=2;
// Older schemas (v2–v5) lose fields added later and must still load and be upgraded.
for(const v of [2,3,4,5]){
  const old=JSON.parse(JSON.stringify(s));old.v=v;
  for(const k of ['guild','council','talentQ','best','staff','faith','perks','tips','hints','offers','builds','stock','mkt','seed','realm','daily','goals','arms','scenario','start','cargoTrips'])delete old[k];
  assert.ok(H.valid(old),'v'+v+' save rejected');assert.equal(old.v,H.VERSION);assert.ok(old.realm&&old.goals&&old.arms);n+=3;
}
// Corrupt or hostile inputs must not be accepted nor throw.
for(const bad of [null,undefined,0,'',[],{},{v:6},{v:99,p:{},year:1,kids:[],log:[],props:{},rivals:[]}]){
  let r;try{r=H.valid(bad);}catch(e){r='throws';}
  assert.equal(r,false,'accepted: '+JSON.stringify(bad));n++;
}
// Classic (no geography) games still start.
H.setRng(H.seeded(1));const classic=H.newGame({name:'T',house:'L'});
assert.ok(classic.p&&H.PLACES[classic.place].name);n++;
console.log(n+' assertions passed');
