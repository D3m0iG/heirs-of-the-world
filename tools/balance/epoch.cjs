'use strict';
// Measures the development clock of Beta 0.7 over many worlds (no gameplay, only the clock): how far the dynasty's country is from the
// calendar at given years, in which calendar year each starting age begins, how far apart the leading and the last country are,
// and how often each country leads. Usage: node tools/balance/epoch.cjs [--worlds=400] [--home=Portugal]
const {load}=require('../../tests/helpers/engine.cjs');const H=load(),E=H.epoch;
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const N=Number(arg('worlds',400)),home=arg('home','Portugal'),names=E.names();
const q=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*a.length))];};
const era=y=>H.ERAS[H.eraIdx(Math.floor(y))].short;
const at={1250:[],1500:[],1750:[],2000:[]},gap={1500:[],2000:[]},starts={},lead={},homeRank=[];
H.SCENARIO_ORDER.forEach(id=>starts[id]=[]);
for(let i=1;i<=N;i++){const seed=i*7919+13;const e={version:1,mode:'unique',seed,home,adj:{}};
  for(const y of Object.keys(at))at[y].push(E.raw(e,home,Number(y)));
  for(const y of Object.keys(gap)){const v=names.map(n=>E.raw(e,n,Number(y)));gap[y].push(Math.max(...v)-Math.min(...v));}
  for(const id of H.SCENARIO_ORDER)starts[id].push(E.create(seed,home,H.SCENARIOS[id].year).start);
  const r=names.map(n=>[E.raw(e,n,2000),n]).sort((a,b)=>b[0]-a[0]);lead[r[0][1]]=(lead[r[0][1]]||0)+1;homeRank.push(r.findIndex(x=>x[1]===home)+1);
}
console.log(N+' worlds, home country '+home+'\n');
console.log('Development year of the home country at a calendar year (2% / 10% / median / 90% / 98% of worlds):');
for(const y of Object.keys(at)){const a=at[y],c={};a.forEach(v=>{const e=era(v);c[e]=(c[e]||0)+1;});
  console.log('  calendar '+y+': '+[.02,.1,.5,.9,.98].map(p=>Math.round(q(a,p))).join(' / ')+'   ages: '+H.ERAS.map(e=>e.short).filter(k=>c[k]).map(k=>k+' '+Math.round(c[k]/N*100)+'%').join(', '));}
console.log('\nDevelopment years between the most and the least advanced country (10% / median / 90%):');
for(const y of Object.keys(gap))console.log('  calendar '+y+': '+[.1,.5,.9].map(p=>Math.round(q(gap[y],p))).join(' / '));
console.log('\nCalendar year in which each starting age begins for the home country (2% / median / 98%):');
for(const id of H.SCENARIO_ORDER)console.log('  '+(H.SCENARIOS[id].name.replace(/,\s*\d{4}$/,'')+' ('+H.SCENARIOS[id].year+')').padEnd(38)+[.02,.5,.98].map(p=>q(starts[id],p)).join(' / '));
console.log('\nHome country rank at calendar 2000 (1 = most advanced of '+names.length+'): 10% / median / 90% = '+[.1,.5,.9].map(p=>q(homeRank,p)).join(' / '));
const L=Object.entries(lead).sort((a,b)=>b[1]-a[1]);console.log('Leader at calendar 2000: '+L.length+' different countries lead in at least one world; most often '+L.slice(0,3).map(x=>x[0]+' '+Math.round(x[1]/N*100)+'%').join(', ')+'; least often '+L.slice(-2).map(x=>x[0]+' '+Math.round(x[1]/N*100)+'%').join(', '));
