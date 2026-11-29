'use strict';
// Beta 0.6 (owner decisions P1 and P2): last-resort heirs. Controlled fixtures: the head's health is set to 0 to force the death.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),{step}=makeBot(H);let n=0;const ok=(c,m)=>{n++;assert.ok(c,m);};
function fresh(seed,sc){H.setRng(H.seeded(seed));return H.newGame({name:'Life',house:'Line',origin:'craftsman',scenario:sc||'standard',geography:H.geo.create('PT','pt-sacavem')});}
function kill(s){s.kids=[];s.grand=[];let g=0;while(s.phase!=='death'&&s.phase!=='end'&&g++<400){if(s.phase==='year'){s.p.health=0;s.p.age=Math.max(s.p.age,1);if(!H.passYear(s))break;}else step(s);s.kids=s.phase==='death'?s.kids:[];}}
const spouse=s=>({name:'Wed',sex:s.p.sex==='m'?'f':'m',age:s.p.age,traits:[],gen:H.randomGenome(),lv:{}});
let cousins=0,wards=0,ends=0,born=0;
for(let seed=1;seed<=12;seed++)for(const sc of ['standard','modern']){
  // P1: an unmarried founder under 25 dies childless: a cousin follows, once
  let s=fresh(seed,sc);s.spouse=null;s.p.age=18;kill(s);
  if(!(s.lifeline&&(s.lifeline.cousin||s.lifeline.ward))&&s.kids.length){born++;continue;} // an orphan was taken in during the final year: ordinary succession
  ok(s.phase==='death',sc+'/'+seed+': young founder with no heir ended the game ('+s.phase+')');
  ok(s.lifeline&&s.lifeline.cousin&&!s.lifeline.ward,'cousin flag');const hs=H.listHeirs(s);ok(hs.length===1&&hs[0].age>=16&&hs[0].age<=20,'one adult cousin offered');
  ok(H.valid(JSON.parse(JSON.stringify(s)))&&!H.checkImport(JSON.parse(JSON.stringify(s))),'save with a lifeline no longer loads');
  ok(H.succeed(s,hs[0].id)&&s.phase==='year'&&s.gen===2,'cousin could not take over');cousins++;
  // the second time (not a founder any more, unmarried): the house ends
  s.spouse=null;kill(s);ok(s.phase==='end','an unmarried second head with no heir did not end the house');ends++;

  // P2: a married head dies childless: the spouse adopts a ward, once, for 30% of the gold and 15 prestige
  s=fresh(seed+100,sc);s.p.age=40;s.spouse=spouse(s);s.gold=1000;s.prestige=50;kill(s);
  if(!(s.lifeline&&s.lifeline.ward)&&s.kids.length){born++;continue;} // a child was born in the very year of the death: the ordinary succession applies
  ok(s.phase==='death'&&s.lifeline&&s.lifeline.ward&&!s.lifeline.cousin,sc+'/'+seed+': married childless head: no ward ('+s.phase+')');
  const w=H.listHeirs(s);ok(w.length===1&&w[0].age>=8&&w[0].age<=16,'one ward offered');
  ok(s.log.some(l=>/adopts a ward/.test(l.t)&&/−\d+ gold, −15 prestige/.test(l.t)),'the adoption and its cost are in the chronicle');
  ok(H.succeed(s,w[0].id)&&s.phase!=='end','ward could not take over');wards++;
  // the ward's line gets no second ward
  let g=0;while(s.phase!=='year'&&s.phase!=='end'&&g++<50)step(s);
  if(s.phase==='year'){s.spouse=spouse(s);const used=s.lifeline.ward,wardLogs=s.log.filter(l=>/adopts a ward/.test(l.t)).length;kill(s);ok(s.lifeline.ward===used&&s.log.filter(l=>/adopts a ward/.test(l.t)).length===wardLogs,'a second ward was granted');if(!s.kids.length&&!s.grand.length){ok(s.phase==='end','house did not end with nobody to inherit');ends++;}else born++;}
}
// a founder of 25 or more, unmarried, still ends the house (P1 is only for the very young)
{const s=fresh(500);s.spouse=null;s.p.age=30;kill(s);ok(s.phase==='end'&&!(s.lifeline&&s.lifeline.cousin),'an older unmarried founder got a cousin');}
// someone with a living child is untouched by the rule
{const s=fresh(501);s.p.age=40;s.spouse=spouse(s);let g=0;s.p.health=100;while(s.kids.length===0&&g++<400&&s.phase!=='end'){if(s.phase==='year'){s.p.health=100;const a=H.listActions(s).find(x=>x.id==='child'&&x.on);if(a)H.act(s,'child');else H.passYear(s);}else step(s);}
 if(s.kids.length){const keep=s.kids.slice();let k=0;while(s.phase!=='death'&&s.phase!=='end'&&k++<300){if(s.phase==='year'){s.p.health=0;H.passYear(s);}else step(s);}ok(!s.lifeline||(!s.lifeline.ward&&!s.lifeline.cousin),'lifeline used although a child lives');ok(s.phase==='death'&&s.kids.length>=keep.length,'child lost');}}
console.log(n+' assertions passed ('+cousins+' cousins, '+wards+' wards, '+ends+' houses still ended, '+born+' cases where a child or orphan arrived in the final year)');ok(wards>=12&&cousins>=12,'too few cases were exercised');
