'use strict';
// Beta 0.7, second part: national fortunes, empires before the modern age and the calibrated population model.
// Checks the rules that protect the player (the home country and its three neighbour kingdoms are never taken by the light process),
// the shape of the data, that recorded history and older saves do not get any of it, and that worlds really differ.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),E=H.epoch,{step}=makeBot(H);let n=0;const ok=(c,m)=>{n++;assert.ok(c,m);};
const geo=c=>H.geo.create(c,H.geo.list(c)[0].id);
const REF={Portugal:10.3,Japan:127,Brazil:175,Egypt:68,England:49,'United States':282};
function domainsOk(s,ctx,light){
  const q=s.conquest,home=s.politics.home,near=H.world.neighbours(s.geography);
  for(const [name,d] of Object.entries(q.domains)){
    ok(d.controller!==name&&s.politics.countries[d.controller]&&s.politics.countries[name],ctx+': '+name+' ruled by '+d.controller);
    ok(!q.domains[d.controller],ctx+': '+name+' is ruled by '+d.controller+', which is itself ruled by '+(q.domains[d.controller]||{}).controller);
    ok(d.resistance>=0&&d.resistance<=100&&d.autonomy>=0&&d.autonomy<=100&&d.since<=s.year&&d.since>=1000,ctx+': '+name+' record '+JSON.stringify(d));
    /* 0.7.1: the home country can fall, but never in its first twenty years; a neighbour kingdom is only ever taken by the home country itself (county by county) */
    if(light){ok(name!==home||s.year>=s.start+H.conquest.grace,ctx+': the home country lost its sovereignty in its first twenty years');ok(!near.includes(name)||d.controller===home,ctx+': neighbour kingdom '+name+' was taken by '+d.controller+' before the modern age');}
  }
  ok(q.history.length<=120&&q.history.every(h=>Number.isInteger(h.year)&&typeof h.text==='string'),ctx+': chronicle shape');
  ok(s.politics.pre===undefined,ctx+': temporary pre-history left in the save');
}

// 1. the world on the first day, in every age and many countries
let withEmpires=0,total=0;
for(const [i,sc] of H.SCENARIO_ORDER.entries())for(const k of [0,1,2]){const c=H.geo.options()[(i*3+k)%14].id;H.setRng(H.seeded(600+i*7+k));
  const s=H.newGame({name:'D',house:'T',origin:'craftsman',scenario:sc,geography:geo(c)});const ctx=sc+'/'+c;total++;
  domainsOk(s,ctx,true);if(Object.keys(s.conquest.domains).length)withEmpires++;
  ok(s.living.model===2,ctx+': not the calibrated population model');
  ok(Object.values(s.living.countries).every(x=>x.population>1000&&Number.isFinite(x.population)),ctx+': populations');
  for(const nme of E.names())for(const ch of ['wealth','arms']){const f=H.politics.fortune(s,nme,ch);if(!(f>=-1&&f<=1))assert.fail(ctx+': fortune of '+nme+' = '+f);}n+=54;
  ok(H.conquest.empires(s).every(e=>e.subjects.length>=1&&e.subjects.length<=8),ctx+': an empire holds more than eight countries on the first day');
}
ok(withEmpires>=total*.6,'only '+withEmpires+' of '+total+' new worlds have any empire');

// 2. played before the modern age: the protections hold every year, and the map of the world changes
{let changes=0,years=0;
 for(const [sc,seed,c] of [['plague',31,'PT'],['sail',32,'ENG'],['empire',33,'FR'],['crowns',34,'IN'],['reason',35,'BR'],['reason',36,'JP']]){
  H.setRng(H.seeded(seed));const s=H.newGame({name:'D',house:'T',origin:'craftsman',scenario:sc,geography:geo(c)});let g=0,last=s.year,prev=JSON.stringify(Object.keys(s.conquest.domains).sort().map(k=>k+'>'+s.conquest.domains[k].controller));
  while(s.phase!=='end'&&H.dy(s)<1900&&s.year<s.start+220&&g++<40000){if(s.phase==='year'){s.p.health=100;s.p.age=Math.min(s.p.age,44);}step(s);
    if(s.year!==last){last=s.year;years++;domainsOk(s,sc+'/'+c+'@'+s.year,H.dy(s)<1900);const now=JSON.stringify(Object.keys(s.conquest.domains).sort().map(k=>k+'>'+s.conquest.domains[k].controller));if(now!==prev){changes++;prev=now;}}}
  ok(s.phase!=='end','controlled dynasty ended ('+sc+')');}
 ok(changes>=20,'in '+years+' years before the modern age the map of the world changed only '+changes+' times');
 console.log('  before the modern age: '+changes+' changes of sovereignty in '+years+' played years (6 campaigns)');}

// 3. played in the modern age: the detailed rules take over without breaking the records
for(const [sc,seed,c] of [['modern',41,'PT'],['global',42,'US'],['postwar',43,'EG']]){
  H.setRng(H.seeded(seed));const s=H.newGame({name:'D',house:'T',origin:'craftsman',scenario:sc,geography:geo(c)});let g=0,last=s.year;
  while(s.phase!=='end'&&s.year<s.start+120&&g++<40000){if(s.phase==='year'){s.p.health=100;s.p.age=Math.min(s.p.age,44);}step(s);if(s.year!==last){last=s.year;domainsOk(s,sc+'/'+c+'@'+s.year,false);}}
}

// 4. recorded history and older saves: no fortunes, no early empires
{H.setRng(H.seeded(50));const r=H.newGame({name:'R',house:'T',origin:'craftsman',scenario:'reason',history:'recorded',geography:geo('PT')});
 ok(Object.keys(r.conquest.domains).length===0&&r.conquest.history.length===0,'recorded history starts with empires');
 ok(E.names().every(c=>H.politics.fortune(r,c,'wealth')===0&&H.politics.fortune(r,c,'arms')===0),'recorded history has national fortunes');
 let g=0;while(r.phase!=='end'&&r.year<1760&&g++<20000){if(r.phase==='year'){r.p.health=100;r.p.age=Math.min(r.p.age,44);}step(r);}
 ok(Object.keys(r.conquest.domains).length===0,'recorded history: a country lost its sovereignty before 1900');
 ok(r.living.model===2,'recorded history (new game) does not use the calibrated population model');
 H.setRng(H.seeded(50));const l=H.newGame({name:'L',house:'T',origin:'craftsman',scenario:'reason',history:'recorded',legacyDemography:true,geography:geo('PT')});ok(l.living.model===undefined,'the regression switch does not keep the old population model');
 const old=JSON.parse(JSON.stringify(l));delete old.epoch;g=0;while(old.phase!=='end'&&old.year<1730&&g++<20000){if(old.phase==='year'){old.p.health=100;old.p.age=Math.min(old.p.age,44);}step(old);}
 ok(old.epoch===undefined&&old.living.model===undefined&&Object.keys(old.conquest.domains).length===0,'a save from before 0.7 was given the new rules');}

// 5. worlds differ: 40 new games with the same choices
{const maps=new Set(),strongest={},regimes={},pops=[];
 for(let i=0;i<40;i++){H.setRng(H.seeded(700+i*3));const s=H.newGame({name:'D',house:'T',origin:'craftsman',scenario:'global',geography:geo('PT')});
  maps.add(H.conquest.empires(s).map(e=>e.ruler+'>'+e.subjects.join('+')).join('|'));
  const top=E.names().map(c=>[H.conquest.strength(s,c),c]).sort((a,b)=>b[0]-a[0])[0][1];strongest[top]=1;regimes[s.politics.countries.Portugal.regime]=1;pops.push(s.living.countries.Portugal.population/1e6);}
 ok(maps.size>=34,'40 worlds have only '+maps.size+' different maps of empires');
 ok(Object.keys(strongest).length>=12,'only '+Object.keys(strongest).length+' different countries are ever the strongest');
 ok(Object.keys(regimes).length>=3,'the home country has the same kind of government in almost every world');
 pops.sort((a,b)=>a-b);ok(pops[2]>=REF.Portugal*.45&&pops[37]<=REF.Portugal*2.2,'Portugal in the Global Age has '+pops[2].toFixed(1)+' to '+pops[37].toFixed(1)+' million people (reference '+REF.Portugal+')');
 console.log('  40 worlds, Portugal, Global Age: '+maps.size+' different maps of empires, '+Object.keys(strongest).length+' different strongest countries, population '+pops[2].toFixed(1)+'–'+pops[37].toFixed(1)+' million (5%–95%)');}

// 6. populations are near the reference size when a country reaches the Global Age (typical world, not every world)
{const ratio=[];for(const c of ['PT','JP','BR','EG','ENG','US'])for(let i=0;i<6;i++){H.setRng(H.seeded(800+i*11+c.length));const s=H.newGame({name:'D',house:'T',origin:'craftsman',scenario:'global',geography:geo(c)});const home=s.politics.home;ratio.push(s.living.countries[home].population/1e6/REF[home]);}
 ratio.sort((a,b)=>a-b);const med=ratio[ratio.length>>1];ok(med>=.75&&med<=1.4,'median population is '+med.toFixed(2)+' times the reference');ok(ratio[1]>=.35&&ratio[ratio.length-2]<=2.6,'population ratios range '+ratio[1].toFixed(2)+'–'+ratio[ratio.length-2].toFixed(2));
 console.log('  home population in the Global Age, 6 countries × 6 worlds: '+ratio[1].toFixed(2)+' … '+med.toFixed(2)+' … '+ratio[ratio.length-2].toFixed(2)+' times the reference size');}
console.log(n+' assertions passed (fortunes, empires before the modern age, calibrated populations, recorded history and old saves untouched)');
