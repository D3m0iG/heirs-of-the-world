'use strict';
// Space programme (Beta 0.5), CONTROLLED FIXTURE: national authority and public funds are forced on, so this checks the rules of the
// seven missions, research order, lunar base and Mars colony from the Global Age to development year 2160 - not whether a normal player can afford them
// (that is measured separately in the balance report).
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load();let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
H.globalPower.authority=()=>true;H.globalPower.funds=()=>1e9;H.globalPower.pay=()=>true;
const {step}=makeBot(H);
const IDS=H.technology.missions.map(m=>m.id);ok(IDS.length===7,'seven missions');
// 0.7: run both with the recorded timeline (exact dates) and in worlds of their own (dates are development years of the home country;
// 20 years of slack because national fortunes shift the clock a little after the fact)
const devAt=(s,y)=>H.epoch.of(s,s.epoch.home,y),slack=s=>H.epoch.unique(s)?20:0;
function campaign(seed,history){
  H.setRng(H.seeded(seed));
  const s=H.newGame({name:'Spc',house:'Test',origin:'craftsman',scenario:'global',history,geography:H.geo.create('PT','pt-sacavem')});
  let supplyBuys=0,steps=0,launches=0,minPop=1e9;
  while(s.phase!=='end'&&H.dy(s)<2160&&s.year<s.start+600&&steps++<60000){
    if(s.phase==='year'){
      s.p.health=100;s.p.age=Math.min(s.p.age,44); /* fixture: the player's line does not die out; the world is what is under test */
      const A=H.listActions(s),get=id=>A.find(a=>a.id===id&&a.on);
      if(get('space_agency'))H.act(s,'space_agency');
      const sm=get('space_mission');if(sm){const c=sm.choice.find(c=>c.on);if(c&&H.act(s,'space_mission',c.arg))launches++;}
      const sup=get('space_supply');const col=H.technology.colony(s);if(sup&&col&&col.supplies<60&&H.act(s,'space_supply'))supplyBuys++;
      const ex=get('space_expand');if(ex&&col&&col.population>=col.capacity*0.9)H.act(s,'space_expand');
      if(col){minPop=Math.min(minPop,col.population);ok(col.population>=0&&col.population<=col.capacity,'colony population within 0..capacity in '+s.year+' ('+col.population+'/'+col.capacity+')');ok(col.supplies>=0&&col.supplies<=100,'colony supplies in range in '+s.year);}
      const lun=s.technology.program&&s.technology.program.lunar;if(lun){ok(lun.population>=0&&lun.population<=lun.capacity,'lunar population within capacity');ok(lun.supplies>=0&&lun.supplies<=100,'lunar supplies in range');}
    }
    step(s);
  }
  return {s,launches,supplyBuys,minPop};
}
for(const [seed,history] of [[1,'recorded'],[2,'recorded'],[3,'recorded'],[1,'unique'],[2,'unique'],[3,'unique'],[5,'unique']]){
  const {s,launches,supplyBuys}=campaign(seed,history);const t=s.technology,p=t.program;
  ok(p,'seed '+seed+': a space agency was established');
  const order=Object.entries(p.completed).sort((a,b)=>a[1]-b[1]);
  for(const [id,yr] of order){const m=H.technology.missions.find(x=>x.id===id);ok(devAt(s,yr)>=m.from-slack(s),id+' completed in '+yr+' (development year '+devAt(s,yr)+') not before '+m.from);for(const need of m.tech)ok(t.discovered[need]!==undefined&&t.discovered[need]<=yr,id+' needs '+need+' discovered first');if(m.after)ok(p.completed[m.after]!==undefined&&p.completed[m.after]<=yr,id+' completed before '+m.after);}
  ok(IDS.every(id=>p.completed[id]),'seed '+seed+' '+history+': all seven missions completed by '+s.year+' (development year '+H.dy(s)+'; completed: '+Object.keys(p.completed).join(', ')+')');
  ok(launches>=7,'at least one launch per mission ('+launches+' launches; failures are retried)');
  ok(p.colony&&devAt(s,p.colony.founded)>=2055-slack(s),'seed '+seed+' '+history+': Mars colony founded '+(p.colony&&p.colony.founded));
  ok(!p.active||p.active.end>=s.year-1,'no mission left hanging');
  const hist=t.history.map(h=>h.year);ok(hist.every((y,i)=>i===0||y>=hist[i-1]),'history is in date order');
  ok(supplyBuys>0,'resupply was used');
}
// governorship is not hereditary
{const {s}=campaign(4,'unique');const c=s.technology.program.colony;c.governor=true;c.termEnd=s.year+5;s.p.age=80;s.p.health=0;
 let g=0;while(s.phase!=='death'&&s.phase!=='end'&&g++<20){if(s.phase==='year')H.passYear(s);else step(s);}
 if(s.phase==='death'){const hs=H.listHeirs(s);H.succeed(s,hs[0].id);ok(!H.technology.colony(s).governor,'the Mars governorship does not pass to the heir');}}
console.log(n+' assertions passed (7 missions; 3 recorded and 4 own-world campaigns up to development year 2160; controlled fixture)');
