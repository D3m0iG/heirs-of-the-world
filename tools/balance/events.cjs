'use strict';
// Event frequency (Beta 0.5): how many yearly events (decisions AND automatic ones) happen per year in each era, and which events never appear.
// Usage: node tools/balance/events.cjs [--seeds=4] [--years=60]   (plays both policies; an event counts as reachable if either policy meets it)
const {load}=require('../../tests/helpers/engine.cjs');
const H=load();const {baseStep,yearActions}=require('./policy.cjs')(H);
const arg=process.argv.slice(2),opt=(k,d)=>{const a=arg.find(x=>x.startsWith('--'+k+'='));return a?Number(a.slice(k.length+3)):d;};
const SEEDS=opt('seeds',4),YEARS=opt('years',60);const seen={};const perEra=[];
function stepOne(s,policy){if(s.phase==='year'){yearActions(s,policy,{});if(s.phase==='year')H.passYear(s);}else baseStep(s);}
for(const sc of H.SCENARIO_ORDER){let events=0,years=0;
  for(let k=0;k<SEEDS;k++)for(const policy of ['naive','builder']){H.setRng(H.seeded(900+k*31));const s=H.newGame({name:'Ev',house:'Test',origin:H.ORIGIN_ORDER[k%3],scenario:sc,geography:H.geo.create('PT','pt-sacavem')});const stop=s.year+YEARS;let last=s.year,g=0;
    let prev=Object.assign({},s.last);
    while(s.phase!=='end'&&s.year<stop&&g++<30000){stepOne(s,policy);for(const id of Object.keys(s.last))if(s.last[id]!==prev[id]){events++;seen[id]=(seen[id]||0)+1;prev[id]=s.last[id];}if(s.year!==last){years+=s.year-last;last=s.year;}}}
  perEra.push([sc,H.SCENARIOS[sc].year,years,events,(events/Math.max(1,years)).toFixed(2)]);}
console.log('| Start | Year | Years played | Events happened | Events per year |\n|---|---|---|---|---|');for(const r of perEra)console.log('| '+r.join(' | ')+' |');
const all=Object.keys(H.EVENTS);const never=all.filter(id=>!seen[id]);
console.log('\nDistinct events seen: '+(all.length-never.length)+' of '+all.length+' defined. Never seen in '+SEEDS*32+' campaigns of '+YEARS+' years: '+never.length+(never.length?' ('+never.slice(0,40).join(', ')+(never.length>40?', …':'')+')':''));
const top=Object.entries(seen).sort((a,b)=>b[1]-a[1]).slice(0,8);console.log('Most frequent: '+top.map(([k,v])=>k+' '+v).join(', '));
