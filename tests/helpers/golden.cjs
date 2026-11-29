'use strict';
// Golden-state runner: plays seeded campaigns and returns a hash of the complete game state at fixed checkpoints.
// Used to prove that a refactor did not change the game when the "recorded history" timeline is chosen
// (tests/recorded-identity.test.cjs compares against tests/fixtures/recorded-golden-0.6.1.json, written with the 0.6.1 engine).
const crypto=require('node:crypto');
function cases(H){
  const list=[];const countries=H.geo.options().map(o=>o.id);
  H.SCENARIO_ORDER.forEach((sc,i)=>{
    for(const seed of [11,12]){const c=countries[(i*2+seed)%countries.length];
      list.push({id:sc+'/'+c+'/'+seed+'/naive',policy:'naive',seed,opts:{name:'Gold',house:'Standard',origin:H.ORIGIN_ORDER[(i+seed)%3],scenario:sc,geography:H.geo.create(c,H.geo.list(c)[(i+seed)%8].id),history:'recorded',legacyDemography:true}});}
    const c=countries[(i*3+5)%countries.length];
    list.push({id:sc+'/'+c+'/13/builder',policy:'builder',seed:13,opts:{name:'Gold',house:'Standard',origin:'craftsman',scenario:sc,geography:H.geo.create(c,H.geo.list(c)[i%8].id),history:'recorded',legacyDemography:true}});
  });
  // the original game without real-world geography must not change either
  for(const sc of ['standard','plague','crowns'])list.push({id:sc+'/aldermere/14/naive',policy:'naive',seed:14,opts:{name:'Gold',house:'Standard',origin:'serf',scenario:sc}});
  return list;
}
function strip(s){const c=JSON.parse(JSON.stringify(s));delete c.epoch;return c;}
function hash(s){return crypto.createHash('sha256').update(JSON.stringify(strip(s))).digest('hex').slice(0,16);}
function run(H,c,years,every){
  const {makeBot}=require('./bot.cjs');const {step}=makeBot(H);const pol=require('../../tools/balance/policy.cjs')(H);
  H.setRng(H.seeded(c.seed));const s=H.newGame(JSON.parse(JSON.stringify(c.opts)));
  const out={start:s.year,marks:[hash(s)]};const stop=s.year+years;let next=s.year+every,g=0;
  while(s.phase!=='end'&&s.year<stop&&g++<40000){
    if(c.policy==='builder'){if(s.phase==='year'){pol.yearActions(s,'builder',{});if(s.phase==='year')H.passYear(s);}else pol.baseStep(s);}
    else step(s);
    if(s.phase==='year'&&s.year>=next){out.marks.push(hash(s));next+=every;}
  }
  out.end=s.year;out.phase=s.phase;out.final=hash(s);return out;
}
module.exports={cases,run,hash,strip};
