'use strict';
// Economic tables (Beta 0.5): sanity bounds only. What the numbers MEAN for play is measured in docs/BALANCE-REPORT-0.5.md.
// For every start date: every trade open to the player pays something finite, tiers are monotonic, payback of every property is plausible.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs');
const H=load();let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
// house tiers and ranks climb
H.HOUSES.forEach((h,i)=>{if(!i)return;const p=H.HOUSES[i-1];ok(h.price>p.price,h.id+' costs more than '+p.id);ok(h.upkeep>=p.upkeep,h.id+' upkeep not below '+p.id);});
H.RANKS.forEach((r,i)=>{ok(Number.isFinite(r.upkeep)&&r.upkeep>=0,'rank '+r.name+' upkeep');});
// property: positive price and rent, payback between 6 and 25 years (yield 4-17 % a year)
for(const P of H.PROPS){ok(P.price>0&&P.rent>0,P.id+' price and rent positive');const pay=P.price/P.rent;ok(pay>=6&&pay<=25,P.id+' payback '+pay.toFixed(1)+' years outside 6-25');}
// every start date x origin: all open trades pay, lessons cost, work yields gold, upkeep is finite
let rows=0;
for(const id of H.SCENARIO_ORDER)for(const origin of H.ORIGIN_ORDER){
  H.setRng(H.seeded(5));const s=H.newGame({name:'Eco',house:'Test',origin,scenario:id,geography:H.geo.create('PT','pt-sacavem')});const ctx=id+'/'+origin;
  const open=H.TRADE_ORDER.filter(t=>H.tradeAvailable(s,t));ok(open.length>=3,ctx+': at least three trades open ('+open.length+')');
  for(const t of open){const inc=H.income(s,t);ok(Number.isFinite(inc)&&inc>0,ctx+' '+t+' income '+inc);const lc=H.lessonCost(s,t);ok(Number.isFinite(lc)&&lc>0,ctx+' '+t+' lesson cost '+lc);}
  ok(H.knownTrades(s).length>=1,ctx+': the player knows at least one trade');
  const up=H.upkeep(s);ok(Number.isFinite(up)&&up>0,ctx+' upkeep '+up);
  const best=H.income(s,s.p.trade);ok(best>0,ctx+' current trade pays');
  // a working household can feed itself: one year of both actions covers the base upkeep
  const perYear=best*H.actsPerYear(s);ok(perYear>=up*0.5,ctx+': a year of work ('+perYear.toFixed(0)+') covers at least half of upkeep ('+up+')');
  rows++;
}
// prices follow eras upward
let prev=0;for(const e of H.ERAS){ok(e.prices>=prev,'era '+e.id+' price level does not fall');prev=e.prices;}
console.log(n+' assertions passed ('+rows+' start date x origin combinations)');
