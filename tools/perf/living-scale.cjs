'use strict';
// Living World scaling: how long one simulated year takes as the number of simulated places grows (synthetic places added to the catalogue-sized base).
// Usage: node tools/perf/living-scale.cjs [--sizes=16,160,1600,16000]. Wall-clock in Node, so numbers are indicative, not phone numbers.
const {load}=require('../../tests/helpers/engine.cjs');
const arg=(process.argv.find(a=>a.startsWith('--sizes='))||'').slice(8);const SIZES=(arg||'16,160,1600,16000').split(',').map(Number);
const H=load();H.setRng(H.seeded(7));
const s=H.newGame({name:'Perf',house:'Test',origin:'craftsman',scenario:'modern',geography:H.geo.create('PT',H.geo.list('PT')[0].id)});
const base=Object.keys(s.living.places).length;const rows=[];
for(const N of SIZES){
  const q=s.living;const ids=Object.keys(q.places);
  // keep real places, add or drop synthetic clones until the total is N
  for(const id of ids)if(id.indexOf('syn-')===0)delete q.places[id];
  const proto=q.places[ids[0]];
  for(let i=Object.keys(q.places).length;i<N;i++){const c=Object.assign({},proto,{id:'syn-'+i,name:'Synthetic '+i,population:Math.max(25,Math.round(proto.population*(0.2+(i%7)/7)))});q.places[c.id]=c;}
  const times=[];for(let r=0;r<5;r++){s.year++;const t=process.hrtime.bigint();H.living.advance(s);times.push(Number(process.hrtime.bigint()-t)/1e6);}
  times.sort((a,b)=>a-b);rows.push({places:Object.keys(q.places).length,medianMs:+times[2].toFixed(2),worstMs:+times[4].toFixed(2),saveKB:+(JSON.stringify(q).length/1024).toFixed(1)});
}
console.log('base catalogue places: '+base);console.table(rows);
