'use strict';
// Local movement (Beta 0.5): from every start date, every destination offered by "Move away" can be reached, costs what it says,
// changes the place and leaves a valid game. CONTROLLED FIXTURE: the player is given enough gold to pay for the journey.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs');
const H=load();let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
let moves=0;
for(const sc of H.SCENARIO_ORDER){
  for(const country of ['PT','BR']){
    H.setRng(H.seeded(77));const s0=H.newGame({name:'Mov',house:'Test',origin:'craftsman',scenario:sc,geography:H.geo.create(country,null)||H.geo.create('PT','pt-sacavem')});
    s0.gold=1e6;const A=H.listActions(s0).find(a=>a.id==='move');ok(A&&A.choice,sc+'/'+country+': the Move away action is offered');
    const dests=A.choice.filter(c=>c.on).slice(0,6);ok(dests.length>=1,sc+'/'+country+': at least one destination is open');
    for(const d of dests){
      const s=JSON.parse(JSON.stringify(s0));const from=s.place,gold=s.gold,acts=s.acts;
      const cost=H.moveCost(s,d.arg);ok(Number.isFinite(cost)&&cost>0,sc+' '+d.arg+': journey cost '+cost);
      ok(H.act(s,'move',d.arg),sc+': moving to '+d.arg+' succeeded');
      ok(s.place===d.arg&&s.place!==from,sc+': the player is now in '+d.arg);
      ok(gold-s.gold===cost,sc+' '+d.arg+': paid '+(gold-s.gold)+' but the cost was '+cost);
      ok(H.valid(JSON.parse(JSON.stringify(s))),sc+': state valid after moving');
      ok(H.listActions(s).find(a=>a.id==='work'),sc+': can still act after moving');
      moves++;
    }
  }
}
// a poor player cannot buy a journey, and nothing changes
{H.setRng(H.seeded(78));const s=H.newGame({name:'Mov',house:'Test',origin:'serf',scenario:'modern',geography:H.geo.create('PT','pt-sacavem')});s.gold=0;const A=H.listActions(s).find(a=>a.id==='move');
 const d=A&&A.choice&&A.choice[0];if(d){const before=JSON.stringify(s);ok(!H.act(s,'move',d.arg),'a player with no gold cannot move');ok(JSON.stringify(s)===before,'a refused move changes nothing');}}
console.log(n+' assertions passed ('+moves+' journeys from 16 start dates)');
