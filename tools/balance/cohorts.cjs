'use strict';
// Economy / survival cohorts (Beta 0.5). Plays real multi-generation campaigns with seeded randomness and NO injected wealth.
// Two policies: "naive" (tests/helpers/bot.cjs: work, rest, marry, children — never buys anything) and
// "builder" (the same, plus: learns its trade, upgrades the house, buys income property, joins the burgesses, stands for council).
// Usage: node tools/balance/cohorts.cjs [out.json] [--seeds=5] [--years=150] [--only=scenarioId,...] [--policy=naive,builder] [--history=unique|recorded]
// 0.7: --history=recorded plays the history-book timeline (must reproduce the 0.6.1 numbers); the default is a world of its own per game.
const fs=require('node:fs'),path=require('node:path');
const {load}=require('../../tests/helpers/engine.cjs');
const H=load();
const arg=process.argv.slice(2);const OUT=arg.find(a=>!a.startsWith('--'))||'cohorts.json';
const opt=(k,d)=>{const a=arg.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const SEEDS=Number(opt('seeds',5)),YEARS=Number(opt('years',150));const ONLY=opt('only','');const POLICIES=opt('policy','naive,builder').split(',');
const HISTORY=opt('history','unique');
const scenarios=H.SCENARIO_ORDER.filter(id=>!ONLY||ONLY.split(',').includes(id));
const {baseStep,yearActions}=require('./policy.cjs')(H);
function play(scenarioId,origin,seed,policy){
  H.setRng(H.seeded(seed));
  const C=H.SCENARIOS[scenarioId];const s=H.newGame({name:'Coh',house:'Test',origin,scenario:scenarioId,history:HISTORY,geography:H.geo.create('PT','pt-sacavem')});
  const stat={scenario:scenarioId,origin,seed,policy,history:HISTORY,start:s.year,devStart:H.dy(s),gold:{},net:{},income:{},houseYears:[],landYears:[],negYears:0,minGold:s.gold};
  const cp=[5,10,20,40,80];let steps=0,err=null,last=s.year;
  try{
    while(s.phase!=='end'&&s.year<s.start+YEARS&&steps++<40000){
      if(s.phase==='year'){
        const off=s.year-s.start;if(cp.includes(off)&&stat.gold[off]===undefined){stat.gold[off]=Math.round(s.gold);const pv=H.yearPreview(s);stat.net[off]=pv.net;stat.income[off]=Math.round(H.income(s,s.p.trade||'farmer'));}
        yearActions(s,policy,stat);
        if(s.phase==='year'&&!H.passYear(s))throw new Error('passYear false');
      }else baseStep(s);
      if(s.spouse&&stat.marriedAfter===undefined)stat.marriedAfter=s.year-stat.start;if(s.gold<0)stat.negYears++;stat.minGold=Math.min(stat.minGold,s.gold);last=s.year;
    }
  }catch(e){err=e.message;}
  if(s.phase==='end'){const last=s.ancestors[s.ancestors.length-1]||{};stat.endInfo={ageAtDeath:last.age,kids:s.kids.length,spouse:!!s.spouse,eligible:H.eligibleKids(s).length,goldAtDeath:Math.round(last.gold||0),marriedBefore:stat.marriedAfter!==undefined};}
  Object.assign(stat,{end:s.year,devEnd:H.dy(s),years:s.year-stat.start,gen:s.gen,extinct:s.phase==='end',error:err,rank:s.rank,houseLvl:s.houseLvl,props:Object.values(s.props||{}).reduce((a,b)=>a+b,0),prestige:Math.round(s.prestige),finalGold:Math.round(s.gold),won:!!s.won});
  return stat;
}
const rows=[];const t0=Date.now();let n=0;
for(const policy of POLICIES)for(const sc of scenarios)for(const origin of H.ORIGIN_ORDER)for(let k=0;k<SEEDS;k++){rows.push(play(sc,origin,7000+k*13+n%7,policy));n++;}
fs.writeFileSync(OUT,JSON.stringify({when:new Date().toISOString(),history:HISTORY,seeds:SEEDS,years:YEARS,policies:POLICIES,runs:rows.length,seconds:Math.round((Date.now()-t0)/1000),rows}));
const errs=rows.filter(r=>r.error);console.log(rows.length+' runs in '+Math.round((Date.now()-t0)/1000)+' s -> '+OUT+'; errors: '+errs.length+(errs.length?' e.g. '+errs[0].scenario+'/'+errs[0].origin+'/'+errs[0].seed+': '+errs[0].error:''));
process.exit(errs.length?1:0);
