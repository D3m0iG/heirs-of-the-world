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
// Import check (stricter than valid): real saves pass, incomplete or damaged ones are rejected with a reason.
const fresh=()=>JSON.parse(JSON.stringify(s));
assert.equal(H.checkImport(fresh()),'');n++;
for(const v of [2,3,4,5]){const old=fresh();old.v=v;for(const k of ['guild','council','talentQ','best','staff','faith','perks','tips','hints','offers','builds','stock','mkt','seed','realm','daily','goals','arms','scenario','start','cargoTrips'])delete old[k];assert.equal(H.checkImport(old),'','v'+v+' export must be importable');n++;}
const damage={
  'empty character':o=>{o.p={};},
  'no name':o=>{o.p.name='';},
  'bad sex':o=>{o.p.sex='x';},
  'age NaN':o=>{o.p.age=NaN;},
  'unknown trade':o=>{o.p.trade='nonexistent';},
  'no gold':o=>{delete o.gold;},
  'gold negative':o=>{o.gold=-5;},
  'year string':o=>{o.year='1250';},
  'year absurd':o=>{o.year=99999;},
  'no rank':o=>{delete o.rank;},
  'bad phase':o=>{o.phase='nope';},
  'bad place':o=>{o.place='atlantis';},
  'kids not list':o=>{o.kids={};},
  'event phase without event':o=>{o.phase='event';o.event=null;},
  'event with no options':o=>{o.phase='event';o.event={id:'ch.orphan.1',options:[]};}
};
for(const [name,fn] of Object.entries(damage)){const o=fresh();fn(o);const why=H.checkImport(o);assert.ok(why&&typeof why==='string','not rejected: '+name);n++;}
// Classic (no geography) games still start.
H.setRng(H.seeded(1));const classic=H.newGame({name:'T',house:'L'});
assert.ok(classic.p&&H.PLACES[classic.place].name);n++;
console.log(n+' assertions passed');
