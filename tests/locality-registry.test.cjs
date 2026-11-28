'use strict';
// Locality identity (Beta 0.6 groundwork): stable ids, old slot mappings frozen, accents and same-name search, distances, map topology, save upgrade.
const assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {load}=require('./helpers/engine.cjs');
const H=load();let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
// 1. catalogue is internally consistent
const problems=H.geo.validate();ok(problems.length===0,'catalogue problems: '+problems.slice(0,5).join(' | '));
// 2. coordinates sit inside a loose box of their country (catches a swapped sign or a typo)
const BOX={PT:[36.8,42.2,-9.6,-6.1],ENG:[49.9,55.9,-6.5,1.9],FR:[41.3,51.2,-5.2,9.7],ES:[35.9,43.9,-9.4,4.4],DE:[47.2,55.1,5.8,15.1],IT:[36.5,47.1,6.5,18.6],NL:[50.7,53.6,3.3,7.3],BE:[49.4,51.6,2.5,6.5],US:[24.4,49.5,-125,-66.8],BR:[-33.8,5.3,-74,-34.7],EG:[22,31.7,24.6,36.9],IN:[6.7,35.7,68,97.5],JP:[30,45.6,129.4,145.9],AU:[-43.7,-10.6,113,153.7]};
for(const o of H.geo.options()){const b=BOX[o.id];ok(!!b,o.id+': a bounding box is defined for the check');for(const p of H.geo.list(o.id))ok(p.lat>=b[0]&&p.lat<=b[1]&&p.lon>=b[2]&&p.lon<=b[3],p.id+' ('+p.lat+', '+p.lon+') is outside '+o.id);}
// 3. frozen mappings: old saves point at these
const gold=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','locality-golden.json'),'utf8')).countries;
for(const [c,def] of Object.entries(gold)){
  const now=H.geo.list(c);ok(JSON.stringify(now.slice(0,4).map(p=>p.id))===JSON.stringify(def.base),c+': the four legacy base places or their order changed');
  for(const [id,[slot,lat,lon]] of Object.entries(def.places)){const p=now.find(x=>x.id===id);ok(!!p,c+': locality '+id+' was removed (saves may point at it)');ok(p.slot===slot,id+': slot class changed '+slot+' → '+p.slot);ok(p.lat===lat&&p.lon===lon,id+': coordinates changed');}
}
// 4. every locality can be a birthplace: valid geography, one base slot replaced, round trip, no leakage between games
const names0=['hollowford','stonebridge','merrowport','highcrest'].map(k=>H.PLACES[k].name);
let geos=0;
for(const o of H.geo.options())for(const p of H.geo.list(o.id)){const g=H.geo.create(o.id,p.id);ok(!!g&&H.geo.normalize(g),p.id+': create gives a valid geography');
  const ps=H.geo.places(g);ok(ps.length===4&&ps.filter(x=>x.id===p.id).length===1,p.id+': the birthplace is one of the four places');ok(H.geo.birthplace(g).id===p.id,p.id+': birthplace resolves');
  const same=ps.filter(x=>x.slot===p.slot)[0];ok(same.id===p.id,p.id+' sits in its own slot class');geos++;
  ok(JSON.stringify(H.geo.upgrade(g))===JSON.stringify(H.geo.normalize(g)),p.id+': a version 2 geography is unchanged by upgrade');
  const L=H.geo.locality(p.id);ok(L&&L.country===o.id&&L.id===p.id&&L.source==='curated','locality() finds '+p.id);}
H.geo.activate(null);ok(['hollowford','stonebridge','merrowport','highcrest'].every((k,i)=>H.PLACES[k].name===names0[i]),'deactivating restores the original place names (no leakage between games)');
// 5. search: accents, case, same-name, region, partial
const probes=[['PT','evora','pt-evora'],['PT','Évora','pt-evora'],['PT','SETUBAL','pt-setubal'],['BR','sao paulo','br-sao-paulo'],['BR','São Paulo','br-sao-paulo'],['FR','eguisheim','fr-eguisheim'],['ES','albarracin','es-albarracin'],['FR','ile-de-france','fr-paris'],['ENG','combe','eng-castle-combe']];
for(const [c,q,id] of probes){const r=H.geo.search(c,q);ok(r.some(p=>p.id===id),'search "'+q+'" in '+c+' finds '+id);}
for(const o of H.geo.options())for(const p of H.geo.list(o.id)){const r=H.geo.search(o.id,p.name);ok(r[0]&&H.geo.fold(r[0].name).startsWith(H.geo.fold(p.name).slice(0,3)),p.id+': searching its own name ranks a name match first');ok(r.some(x=>x.id===p.id),p.id+': found by its own name');ok(H.geo.search(o.id,H.geo.fold(p.name)).some(x=>x.id===p.id),p.id+': found without accents');}
ok(H.geo.search('PT','zzzzqqqq').length===0,'a nonsense query finds nothing');
// 6. distances: zero to itself, symmetric, triangle inequality, known values
for(const o of H.geo.options()){const g=H.geo.create(o.id,H.geo.list(o.id)[0].id);const S=['hollowford','stonebridge','merrowport','highcrest'];
  for(const a of S){ok(H.geo.distance(g,a,a)===0,o.id+' distance to itself');for(const b of S){ok(H.geo.distance(g,a,b)===H.geo.distance(g,b,a),o.id+' distance symmetric');for(const c of S)ok(H.geo.distance(g,a,c)<=H.geo.distance(g,a,b)+H.geo.distance(g,b,c)+2,o.id+' triangle inequality');}}}
const km=(a,b)=>H.geo.km(H.geo.locality(a),H.geo.locality(b));
const known=[['pt-lisboa','pt-porto',274],['eng-london','fr-paris',null],['us-new-york','us-washington',330],['es-madrid','es-barcelona',505],['jp-tokyo','jp-kyoto',null]];
for(const [a,b,exp] of known){if(exp===null||!H.geo.locality(a)||!H.geo.locality(b))continue;const d=km(a,b);ok(Math.abs(d-exp)<=exp*0.06,a+'–'+b+' is '+Math.round(d)+' km, expected about '+exp);}
// 7. map topology: every possible geography plots inside the view, with no two places on top of each other
let plots=0;
for(const o of H.geo.options())for(const p of H.geo.list(o.id)){const pl=H.geo.plot(H.geo.create(o.id,p.id));ok(pl.length===4,p.id+': four plotted points');
  for(const q of pl){ok(q.x>=0&&q.x<=320&&q.y>=0&&q.y<=216,p.id+': '+q.id+' plotted at ('+Math.round(q.x)+', '+Math.round(q.y)+') outside the 320×216 view');}
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)ok(Math.hypot(pl[i].x-pl[j].x,pl[i].y-pl[j].y)>=15.5,p.id+': '+pl[i].id+' and '+pl[j].id+' plotted closer than 15.5 px (cannot be tapped separately)');plots++;}
// 8. upgrade of a version 1 save keeps exactly the places it showed
for(const o of H.geo.options()){const base=H.geo.list(o.id).slice(0,4);for(const b of base){const g1={version:1,country:o.id,birthplace:b.id};const u=H.geo.upgrade(g1);ok(!!u&&u.version===2,o.id+' '+b.id+': v1 upgrades');ok(JSON.stringify(H.geo.places(g1))===JSON.stringify(H.geo.places(u)),o.id+' '+b.id+': same four places after upgrade');ok(H.geo.birthplace(u).id===b.id,'same birthplace after upgrade');ok(JSON.stringify(H.geo.upgrade(u))===JSON.stringify(u),'upgrade is idempotent');}}
ok(H.geo.upgrade(null)===null&&H.geo.upgrade({version:9})===null&&H.geo.upgrade({version:1,country:'PT',birthplace:'pt-evora'})===null&&H.geo.upgrade({version:1,country:'XX',birthplace:'x'})===null,'invalid geographies are refused');
console.log(n+' assertions passed ('+geos+' birthplaces, '+plots+' map layouts, '+Object.keys(gold).length+' countries frozen)');
