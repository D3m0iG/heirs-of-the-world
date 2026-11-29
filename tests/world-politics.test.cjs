'use strict';
// Country politics, public budgets, federations, conquest and demography over long seeded campaigns (Beta 0.5).
// Rules only; whether the simulated world is historically right is a design question reported in docs/BALANCE-REPORT-0.5.md.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),{step}=makeBot(H);let n=0;const problems=[];
const ok=(c,m)=>{n++;if(!c&&problems.length<20)problems.push(m);};
const REG=Object.keys(H.politics.regimes);
function yearCheck(s,ctx){
  const p=s.politics;
  for(const c of Object.values(p.countries)){
    ok(REG.includes(c.regime),ctx+' '+c.name+': unknown regime '+c.regime);
    ok(c.since<=s.year,ctx+' '+c.name+': regime since '+c.since+' is in the future');
    if(H.politics.regimes[c.regime].elective){ok(c.nextElection>=s.year&&c.nextElection<=s.year+12,ctx+' '+c.name+': next election '+c.nextElection+' in '+s.year+' ('+c.regime+')');}
  }
  const hy=p.history.map(h=>h.year);ok(hy.every((y,i)=>i===0||y>=hy[i-1]),ctx+': political history out of order');
  const g=s.globalPower;
  for(const [name,b] of Object.entries(g.budgets)){ok(b.treasury>=-1e-6||b.debt>0,ctx+' '+name+': negative treasury without debt')}
  // 0.6 (P3): no simulated state hoards more than 20 years of revenue (the rule aims at 15–16; revenue moves from year to year)
  for(const [name,b] of Object.entries(g.budgets)){if(name!==g.home&&b.last)ok(b.treasury<=b.last.revenue*20+5,ctx+' '+name+': treasury '+Math.round(b.treasury)+' is '+(b.treasury/b.last.revenue).toFixed(1)+' years of revenue')}
  const q=s.conquest.domains;for(const [name,d] of Object.entries(q)){ok(d.controller!==name,ctx+' '+name+' controls itself');}
  const lv=s.living;if(lv&&lv.countries)for(const [name,c] of Object.entries(lv.countries)){ok(c.population>0,ctx+' '+name+': population '+c.population);ok(c.births>=0&&c.deaths>=0,ctx+' '+name+' births/deaths');}
}
let runs=0;
for(const [sc,seed] of [['reason',31],['modern',32],['postwar',33],['global',34],['global',35],['digital',36]]){
  const ctx=sc+'/'+seed;H.setRng(H.seeded(seed));
  const s=H.newGame({name:'Pol',house:'Test',origin:'craftsman',scenario:sc,geography:H.geo.create('PT','pt-sacavem')});
  const stop=H.SCENARIOS[sc].year+(sc==='global'?150:100);let steps=0,last=-1,transitions=0,prev={};
  while(s.phase!=='end'&&s.year<stop&&steps++<40000){step(s);if(s.phase==='year'&&s.year!==last){last=s.year;yearCheck(s,ctx+'@'+s.year);for(const c of Object.values(s.politics.countries)){if(prev[c.name]&&prev[c.name]!==c.regime)transitions++;prev[c.name]=c.regime;}}}
  ok(s.phase==='end'||s.year>=stop,ctx+': campaign did not reach the target year');
  ok(transitions>0,ctx+': in '+(s.year-H.SCENARIOS[sc].year)+' years no country ever changed regime (political simulation inactive?)');
  runs++;
}
if(problems.length)console.error(problems.join('\n'));
assert.strictEqual(problems.length,0,problems.length+' problem(s); first: '+problems[0]);
console.log(n+' checks passed over '+runs+' long campaigns (politics, budgets, conquest, demography)');
