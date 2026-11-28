'use strict';
// Turns the raw cohort file into the tables used by docs/BALANCE-REPORT-0.5.md.  Usage: node tools/balance/report.cjs cohorts.json > tables.md
const fs=require('node:fs');const {load}=require('../../tests/helpers/engine.cjs');const H=load();
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const rows=d.rows;
const med=a=>{a=a.filter(x=>x!==undefined&&x!==null&&Number.isFinite(x)).sort((x,y)=>x-y);if(!a.length)return null;const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const q=(a,p)=>{a=a.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;return a[Math.min(a.length-1,Math.floor(p*a.length))];};
const fmt=x=>x===null||x===undefined?'–':Math.round(x).toString();const pct=(a,b)=>b?Math.round(100*a/b)+'%':'–';
const out=[];const w=s=>out.push(s);
w('Cohort file: '+d.runs+' campaigns ('+d.seeds+' seeds × 16 start dates × 3 origins × policies '+d.policies.join(' + ')+'), up to '+d.years+' years each, '+d.seconds+' s. Errors: '+rows.filter(r=>r.error).length+'.\n');
for(const policy of d.policies){
  const P=rows.filter(r=>r.policy===policy);
  w('### Survival and wealth, policy "'+policy+'"\n');
  w('| Start | Year | Runs | Dynasty ended | Median years | Median generations | Gold +10 y | Gold +20 y | Gold +40 y | Passive net per year at +10 y (rents, wages of others, minus upkeep; before your own work) |');w('|---|---|---|---|---|---|---|---|---|---|');
  for(const sc of H.SCENARIO_ORDER){const R=P.filter(r=>r.scenario===sc);
    w('| '+sc+' | '+H.SCENARIOS[sc].year+' | '+R.length+' | '+pct(R.filter(r=>r.extinct).length,R.length)+' | '+fmt(med(R.map(r=>r.years)))+' | '+fmt(med(R.map(r=>r.gen)))+' | '+fmt(med(R.map(r=>r.gold[10])))+' | '+fmt(med(R.map(r=>r.gold[20])))+' | '+fmt(med(R.map(r=>r.gold[40])))+' | '+fmt(med(R.map(r=>r.net[10])))+' |');}
  w('');
  w('By origin (all start dates): '+H.ORIGIN_ORDER.map(o=>{const R=P.filter(r=>r.origin===o);return o+': ended '+pct(R.filter(r=>r.extinct).length,R.length)+', median gold at +20 y '+fmt(med(R.map(r=>r.gold[20])))+', median years '+fmt(med(R.map(r=>r.years)));}).join(' · ')+'\n');
  const ext=P.filter(r=>r.extinct);const ei=ext.map(r=>r.endInfo).filter(Boolean);if(ei.length){w('Why dynasties ended ('+ei.length+'): never married '+ei.filter(e=>!e.marriedBefore).length+'; married but no child alive '+ei.filter(e=>e.marriedBefore&&e.kids===0).length+'; had children but none able to inherit '+ei.filter(e=>e.kids>0&&e.eligible===0).length+'; median age at death '+fmt(med(ei.map(e=>e.ageAtDeath)))+'; median gold left '+fmt(med(ei.map(e=>e.goldAtDeath)))+'.\n');}
w('Dynasties that ended: '+ext.length+' of '+P.length+' ('+pct(ext.length,P.length)+'); median years survived '+fmt(med(ext.map(r=>r.years)))+', median generations '+fmt(med(ext.map(r=>r.gen)))+'; earliest ended after '+fmt(Math.min(...ext.map(r=>r.years)))+' years.\n');
  w('Money problems: runs that ever had negative gold: '+P.filter(r=>r.negYears>0).length+'; lowest gold ever: '+fmt(Math.min(...P.map(r=>r.minGold)))+'; runs whose gold at +40 y was below 100: '+P.filter(r=>r.gold[40]!==undefined&&r.gold[40]<100).length+' of '+P.filter(r=>r.gold[40]!==undefined).length+'.\n');
}
const B=rows.filter(r=>r.policy==='builder');
if(B.length){
  w('### Progression of the "builder" policy\n');
  w('| Start | First house upgrade (years after start, median) | First income property (median) | House level at the end (median) | Properties at the end (median) | Rank at the end (median) |');w('|---|---|---|---|---|---|');
  for(const sc of H.SCENARIO_ORDER){const R=B.filter(r=>r.scenario===sc);const st=r=>r.start;
    w('| '+sc+' | '+fmt(med(R.map(r=>r.houseYears[0]!==undefined?r.houseYears[0]-r.start:null)))+' | '+fmt(med(R.map(r=>r.landYears[0]!==undefined?r.landYears[0]-r.start:null)))+' | '+fmt(med(R.map(r=>r.houseLvl)))+' | '+fmt(med(R.map(r=>r.props)))+' | '+fmt(med(R.map(r=>r.rank)))+' |');}
  w('');
}
w('### Price level against pay (controlled, no randomness): how long a first-generation worker needs to afford each step\n');
w('| Start | Work income per action | Actions per year | Base yearly upkeep | Cabin price | Years of full-time work to buy a cabin | Manor price | Years of full-time work to buy a manor |');w('|---|---|---|---|---|---|---|---|');
for(const sc of H.SCENARIO_ORDER){H.setRng(H.seeded(5));const s=H.newGame({name:'E',house:'T',origin:'craftsman',scenario:sc,geography:H.geo.create('PT','pt-sacavem')});
  const inc=H.income(s,s.p.trade),acts=H.actsPerYear(s),up=H.upkeep(s),cab=H.housePrice(s,H.HOUSES[1]),man=H.housePrice(s,H.HOUSES[3]);const net=Math.max(1,inc*acts-up);
  w('| '+sc+' | '+fmt(inc)+' | '+acts+' | '+up+' | '+cab+' | '+(cab/net).toFixed(1)+' | '+man+' | '+(man/net).toFixed(1)+' |');}
w('');
console.log(out.join('\n'));
