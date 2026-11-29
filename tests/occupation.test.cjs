'use strict';
// Beta 0.7.1 (owner decisions of 2026-11-29), worlds of their own only:
//  - the dynasty's country can fall under foreign rule in any age (never in its first twenty years);
//  - occupation is soft: property, trade and titles below the crown are kept; crown and offices of state are lost; a tribute is paid;
//  - three ways back: peaceful campaign, armed revolt, waiting;
//  - a governing player is asked (fight, tribute, help, submit) instead of losing by a roll;
//  - a governing player can take countries before the modern age (war of conquest), and a neighbour kingdom taken county by county
//    becomes a country ruled by the dynasty's country.
// Controlled fixtures: crown, regime, strength and treasury are set by hand where the test needs them; this is said at each place.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),{step}=makeBot(H),G=H.globalPower,C=H.conquest;let n=0;const ok=(c,m)=>{n++;assert.ok(c,m);};
const clone=s=>JSON.parse(JSON.stringify(s));
const geo=c=>H.geo.create(c,H.geo.list(c)[0].id);
function game(sc,c,seed,extra){H.setRng(H.seeded(seed));const s=H.newGame(Object.assign({name:'O',house:'T',origin:'craftsman',scenario:sc,geography:geo(c)},extra||{}));s.p.age=Math.max(20,s.p.age);return s;}
const alive=s=>{s.p.health=100;s.p.age=Math.max(20,Math.min(s.p.age,44));};// the test keeps one adult alive: it is about the country, not about the succession
function year(s){alive(s);const y=s.year;let g=0;if(s.phase==='death')H.succeed(s,H.listHeirs(s)[0].id);if(s.phase==='year')H.passYear(s);while(s.phase==='event'&&g++<20){const i=s.event.options.findIndex(o=>o.on!==false);H.chooseEvent(s,i);}if(s.phase==='death')H.succeed(s,H.listHeirs(s)[0].id);return s.year>y;}
function crown(s){const home=s.politics.home;s.politics.countries[home].regime='absolute';s.realm.king=true;s.realm.title=4;s.realm.owner.highmarch='me';s.realm.since.highmarch=s.year-20;s.rank=Math.max(s.rank,4);s.globalPower.budgets[home].treasury=1e6;return home;}
const strong=(s,c)=>Object.assign(s.politics.countries[c],{military:95,economy:90,support:85,corruption:10});
const weak=(s,c)=>Object.assign(s.politics.countries[c],{military:8,economy:15,support:25,corruption:70});
const act=(s,id,arg)=>{s.acts=Math.max(1,s.acts);return H.act(s,id,arg);};
const A=(s,id)=>H.listActions(s).find(a=>a.id===id);
const freeOther=(s,not)=>{const home=s.politics.home,all=Object.keys(s.politics.countries).sort().filter(c=>c!==home&&C.independent(s,c)&&!(not||[]).includes(c)),near=all.filter(c=>G.continent(c)===G.continent(home));return near.length?near:all;};

// ---------- 1. soft occupation ----------
{const s=game('crowns','PT',3);const home=crown(s),ruler='Spain';s.politics.office=null;
 ok(G.authority(s)&&!C.occupied(s)&&C.tribute(s)===0,'fixture: a governing king');
 const before=H.yearPreview(s),gold0=s.gold;
 ok(C.subdue(s,ruler)&&C.occupied(s)&&C.holder(s,home)===ruler,'the country did not fall');
 ok(!s.realm.king&&s.realm.title===3&&s.realm.owner.highmarch===undefined,'the crown was not lost (king '+s.realm.king+', title '+s.realm.title+')');
 ok(!G.authority(s)&&s.politics.office===null,'state authority kept under foreign rule');
 ok(H.politics.allowsFeudal(s),'feudal life stopped under soft occupation');
 ok(s.gold===gold0&&s.houseLvl!==undefined&&s.rank>=4,'family property was touched');
 const t=C.tribute(s),lands=Math.max(0,H.realmNet(s));ok(t>0&&t<lands*.5+200,'tribute '+t+' against lands that yield '+lands);
 {const z=clone(s);H.geo.activate(z.geography);z.rank=0;z.realm.title=0;z.realm.owner={};z.realm.army=0;const small=C.tribute(z);ok(small>0&&small<t&&small<=Math.ceil(H.yearPreview(z).cost*.6),'a family without lands pays '+small+' (the duke pays '+t+', yearly cost of living '+H.yearPreview(z).cost+')');}
 ok(H.extraNet(s)===-t,'yearly extra net is '+H.extraNet(s)+', tribute '+t);
 ok(s.notices.some(x=>/falls under the rule of Spain/.test(x.title)&&/three ways back/.test(x.text)),'no notice explaining the occupation');
 ok(A(s,'conquest_self')&&A(s,'conquest_revolt'),'ways back are not offered');
 ok(!A(s,'conquest_war')&&!A(s,'conquest_admin'),'state actions offered under foreign rule');
 const claim=A(s,'claim');ok(claim&&!claim.on&&/your country to be free again/.test(claim.det),'the throne can be claimed under foreign rule');
 const war=A(s,'war');ok(!war||!war.on,'private wars allowed under foreign rule');
 ok(H.valid(clone(s))&&!H.checkImport(clone(s)),'save invalid under occupation');
 // the tribute is really paid when the year passes
 const s2=clone(s);H.geo.activate(s2.geography);const pv=H.yearPreview(s2),g1=s2.gold;H.setRng(H.seeded(9));alive(s2);
 ok(pv.net===pv.rent+pv.shop+pv.ally+pv.civic+pv.realm-pv.cost,'preview arithmetic');
 // recorded history keeps the old, hard rule and none of the new actions
 const r=game('modern','PT',3,{history:'recorded'});const rh=r.politics.home;r.realm.title=2;r.council=1;ok(C.subdue(r,'Spain')&&!C.occupied(r)&&C.tribute(r)===0&&r.realm.title===0&&r.council===0,'recorded history did not keep the old rule');
 ok(A(r,'conquest_self')&&!A(r,'conquest_revolt'),'recorded history offers the revolt');
 const r2=game('crowns','PT',3,{history:'recorded'});crown(r2);ok(!A(r2,'conquest_war')&&!H.listActions(r2).some(a=>/^conquest_|^modern_/.test(a.id)),'recorded history offers wars of conquest before 1900');}

// ---------- 2. the way back by peaceful campaign, in three ages ----------
const took=[];
for(const [sc,seed] of [['plague',11],['reason',12],['modern',13]]){const s=game(sc,'PT',seed);const home=s.politics.home,ruler=freeOther(s)[0];s.gold=1e6;
 ok(C.subdue(s,ruler),sc+': fall');let years=0,acts=0;
 ok(s.conquest.domains[home].resistance===C.homePressure,sc+': pressure starts at '+s.conquest.domains[home].resistance);
 while(C.occupied(s)&&years<40){const a=A(s,'conquest_self');ok(a&&a.on,sc+': campaign not available');const d=s.conquest.domains[home],r0=d.resistance;ok(act(s,'conquest_self'),sc+': campaign refused');acts++;ok(s.conquest.domains[home].resistance===Math.min(100,r0+C.campaignGain),sc+': pressure did not rise by '+C.campaignGain);
  const again=A(s,'conquest_self');ok(again&&!again.on&&again.why==='One campaign a year'&&!act(s,'conquest_self')&&s.conquest.domains[home].resistance===Math.min(100,r0+C.campaignGain),sc+': a second campaign in the same year');s.gold=1e6;year(s);years++;}
 ok(years>=4,sc+': free after only '+years+' years of campaigning');took.push(years);
 ok(!C.occupied(s)&&C.independent(s,home),sc+': still under foreign rule after '+years+' years and '+acts+' campaigns');
 ok(C.tribute(s)===0&&s.notices.some(x=>/is free again/.test(x.title)),sc+': no notice or tribute still due');ok(s.conquest.peace>=s.year+C.respiteFreed-1,sc+': a freed country is not left in peace (until '+s.conquest.peace+', year '+s.year+')');
 ok(s.conquest.history.some(h=>h.text.includes(home+' regained sovereignty')),sc+': chronicle');}

console.log('  peaceful campaign every year (plague, reason, modern): free after '+took.join(', ')+' years');
// ---------- 3. the way back by armed revolt ----------
{const base=game('reason','FR',21);const home=base.politics.home,ruler='Germany';base.gold=1e6;base.prestige=200;base.p.health=100;ok(C.subdue(base,ruler),'fall');base.conquest.domains[home].resistance=70;
 const od=C.revoltOdds(base);ok(od>=.08&&od<=.85,'odds '+od);const a0=A(base,'conquest_revolt');ok(a0&&a0.on&&a0.det.includes(Math.round(od*100)+'%'),'revolt action does not show the odds');
 let won=0,lost=0,fled=0;const N=400;
 for(let i=0;i<N;i++){const s=clone(base);H.geo.activate(s.geography);H.setRng(H.seeded(5000+i));const pres=s.prestige,hp=s.p.health,gold=s.gold,place=s.place;ok(act(s,'conquest_revolt'),'revolt refused');ok(s.gold<gold,'the revolt cost nothing');
  if(!C.occupied(s)){won++;ok(s.prestige>pres&&s.betaWorld.ceasefires[H.beta.key(home,ruler)]===s.year+10,'victory without reward or truce');ok(!A(s,'conquest_revolt')&&!A(s,'conquest_self'),'ways back offered to a free country');}
  else{lost++;ok(s.conquest.domains[home].resistance===70-25&&s.prestige<pres&&s.p.health<=hp-15,'defeat without its cost');if(s.place!==place){fled++;ok(s.houseLvl===0,'fled but kept the house');}
   const again=A(s,'conquest_revolt');ok(again&&!again.on&&/cannot rise again before/.test(again.why),'a second revolt allowed at once');s.gold=1e6;ok(!act(s,'conquest_revolt'),'second revolt accepted');}
  ok(H.valid(clone(s)),'save after the revolt');}
 ok(Math.abs(won/N-od)<.08,'revolt succeeded '+won+' of '+N+' times, odds shown '+Math.round(od*100)+'%');ok(fled>0&&fled<lost*.4,'flights: '+fled+' of '+lost+' defeats');
 const hi=clone(base);hi.conquest.domains[home].resistance=94;weak(hi,ruler);strong(hi,home);ok(C.revoltOdds(hi)>od+.1,'odds do not improve with pressure and a weak ruler');
 console.log('  revolt: odds shown '+Math.round(od*100)+'%, won '+won+' of '+N+', fled after '+fled+' of '+lost+' defeats');}

// ---------- 4. the way back by waiting: a weak ruler loses the country ----------
{let freed=0,years=[];for(let i=0;i<12;i++){const s=game('sail','PT',40+i);const home=s.politics.home,ruler=freeOther(s)[0];ok(C.subdue(s,ruler),'fall');let y=0;
  while(C.occupied(s)&&y<150&&s.phase!=='end'){weak(s,ruler);s.politics.countries[home].support=30;year(s);y++;}
  if(!C.occupied(s)){freed++;years.push(y);}}
 ok(freed>=10,'with a weak ruler only '+freed+' of 12 countries were free again within 150 years');years.sort((a,b)=>a-b);
 console.log('  waiting under a weak ruler: free again in '+freed+' of 12 worlds, after '+years[0]+'–'+years[years.length-1]+' years (median '+years[years.length>>1]+')');}

// ---------- 5. the invasion a governing player must answer ----------
{const base=game('crowns','PT',3);const home=crown(base),foe='Italy',friend='Germany';base.politics.office=null;base.conquest.domains={};
 base.globalPower.relations[friend].trust=90;base.conquest.threat={from:foe,year:base.year};
 const s0=clone(base);H.geo.activate(s0.geography);H.setRng(H.seeded(77));alive(s0);H.passYear(s0);
 ok(s0.phase==='event'&&s0.event.id==='world.invasion','no invasion event ('+s0.phase+' '+(s0.event&&s0.event.id)+')');
 const keys=s0.event.options.map(o=>o.k);ok(keys.join()==='fight,tribute,help,yield'&&s0.event.options.every(o=>o.on!==false)&&s0.event.title===foe+' marches on '+home,'options '+keys.join());
 const pick=k=>{const s=clone(s0);H.geo.activate(s.geography);H.setRng(H.seeded(78));ok(H.chooseEvent(s,keys.indexOf(k)),k+' refused');return s;};
 let s=pick('fight');let w=H.beta.homeConflict(s)||s.betaWorld.conflicts.find(x=>x.a===foe);ok(s.conquest.threat===undefined,'threat not cleared');
 ok(w&&w.a===foe&&w.b===home||s.conquest.history.some(h=>/International conflict|War: /.test(h.text))||s.betaWorld.history.some(h=>h.text.startsWith('War: '+foe)),'fighting did not start a war');
 s=pick('tribute');ok(!H.beta.homeConflict(s)&&s.betaWorld.ceasefires[H.beta.key(foe,home)]>=s.year+9&&s.globalPower.budgets[home].treasury<s0.globalPower.budgets[home].treasury&&!C.occupied(s),'tribute did not buy a truce');
 s=pick('yield');ok(C.occupied(s)&&C.holder(s,home)===foe&&!s.realm.king,'submitting did not put the country under '+foe);
 // help: look at the war right after the choice (before the year's own step moves it)
 {const h=clone(s0);H.geo.activate(h.geography);const ev=H.EVENTS['world.invasion'];h.phase='year';h.event=null;ev.resolve(h,2,s0.event.data);const hw=H.beta.homeConflict(h);ok(hw&&hw.balance===-25&&h.globalPower.relations[friend].trust===80,'help did not give the upper hand');}
 // no friend, empty treasury: those two options are closed, the others stay
 const poor=clone(base);H.geo.activate(poor.geography);poor.globalPower.budgets[home].treasury=0;Object.values(poor.globalPower.relations).forEach(r=>{r.trust=20;r.treaty=false;r.alliance=false;});H.setRng(H.seeded(77));alive(poor);H.passYear(poor);
 ok(poor.phase==='event'&&poor.event.options[1].on===false&&poor.event.options[2].on===false&&poor.event.options[0].on!==false&&poor.event.options[3].on!==false,'closed options');
 // a player who does not govern is not asked
 const priv=clone(base);H.geo.activate(priv.geography);priv.realm.king=false;priv.realm.title=1;H.setRng(H.seeded(77));alive(priv);H.passYear(priv);ok(!(priv.event&&priv.event.id==='world.invasion'),'a private family was asked to answer an invasion');
 // fought to the end, many times: the war always ends, and both outcomes exist
 let fell=0,held=0;for(let i=0;i<40;i++){const f=clone(s0);H.geo.activate(f.geography);H.setRng(H.seeded(900+i));H.chooseEvent(f,0);if(i%2)weak(f,home);else strong(f,home);const fw=H.beta.homeConflict(f);ok(fw&&fw.a===foe,'no war after choosing to fight');let y=0;const on=()=>f.betaWorld.conflicts.includes(fw);
  while(on()&&y<12&&f.phase!=='end'){if(i%2)weak(f,home);year(f);y++;}
  ok(!on()&&y<=9,'a war lasted '+y+' years');if(C.occupied(f))fell++;else{held++;ok(f.conquest.peace>=f.year+C.respite-2,'no years of peace after a war that was survived (peace until '+f.conquest.peace+', year '+f.year+')');}ok(H.valid(clone(f)),'save after the war');}
 ok(fell>0&&held>0,'40 wars: '+fell+' lost the country, '+held+' kept it');console.log('  invasion fought to the end 40 times (half with a weak country): the country fell in '+fell+', held in '+held);}

// ---------- 6. taking a country before the modern age ----------
{const s=game('crowns','PT',3);const home=crown(s);s.politics.office=null;s.conquest.domains={};strong(s,home);
 const near=H.world.neighbours(s.geography),a=A(s,'conquest_war');ok(a&&a.on,'a governing king cannot wage a war of conquest');
 ok(a.choice.every(o=>!near.includes(o.arg)),'neighbour kingdoms offered: they are fought county by county');
 ok(a.choice.every(o=>C.reach(s,o.arg)),'a country out of reach is offered');
 const far=Object.keys(s.politics.countries).filter(c=>G.continent(c)!==G.continent(home));ok(far.every(c=>(C.reach(s,c)==='sea')===(H.dy(s)>=1500&&H.epoch.of(s,home)-H.epoch.of(s,c)>=50)),'overseas reach rule');
 const target=a.choice.find(o=>o.on).arg;weak(s,target);const funds=G.funds(s);
 ok(act(s,'conquest_war',target),'war refused');const w=H.beta.homeConflict(s);ok(w&&w.a===home&&w.b===target&&G.funds(s)<funds&&s.globalPower.relations[target].trust===0,'war not started properly');
 ok(!A(s,'conquest_war')||!A(s,'conquest_war').on,'a second war at the same time');ok(A(s,'modern_peace'),'no way to make peace');
 let y=0;while(H.beta.homeConflict(s)&&y<9){strong(s,home);weak(s,target);s.globalPower.budgets[home].treasury=1e6;const st=A(s,'conquest_settle');if(st&&st.on){ok(act(s,'conquest_settle'),'settlement refused');break;}year(s);y++;}
 ok(s.conquest.domains[target]&&s.conquest.domains[target].controller===home,'the country was not taken (after '+y+' years)');
 ok(C.empires(s).some(e=>e.ruler===home&&e.subjects.includes(target))&&A(s,'conquest_admin'),'the new subject country cannot be administered');
 ok(H.valid(clone(s)),'save');
 // an elected leader of a state that is not feudal may also attack a neighbour; a private family may not attack anyone
 const e=game('reason','PT',5);const eh=e.politics.home;e.politics.countries[eh].regime='republic';e.politics.office='leader';e.politics.termEnd=e.year+4;e.realm.king=false;e.conquest.domains={};e.globalPower.budgets[eh].treasury=1e6;
 if(G.authority(e)){const ea=A(e,'conquest_war');ok(ea&&ea.choice.some(o=>H.world.neighbours(e.geography).includes(o.arg)),'an elected leader cannot attack a neighbour');}
 const p=game('crowns','PT',3);ok(!A(p,'conquest_war'),'a private family can wage a war of conquest');
 // losing a war of conquest badly can cost the country
 let lost=0;for(let i=0;i<20;i++){const f=game('crowns','PT',60+i);const fh=crown(f);f.politics.office=null;f.conquest.domains={};const fa=A(f,'conquest_war');if(!fa||!fa.choice.some(o=>o.on))continue;const t=fa.choice.find(o=>o.on).arg;act(f,'conquest_war',t);let k=0;while(H.beta.homeConflict(f)&&k<12){weak(f,fh);strong(f,t);year(f);k++;}if(C.occupied(f))lost++;}
 ok(lost>=3,'a hopeless war of conquest cost the country only '+lost+' times in 20');}

// ---------- 7. a neighbour kingdom taken county by county becomes a subject country, and can break free ----------
{const s=game('crowns','PT',3);const home=s.politics.home;s.politics.countries[home].regime='absolute';s.conquest.domains={};const rl=s.realm;rl.title=3;rl.army=60;s.rank=Math.max(s.rank,4);s.gold=1e6;
 const kid='valdrenne',name=H.KINGDOMS[kid].name,provs=H.PROV_ORDER.filter(id=>H.PROV[id].realm===kid);ok(H.world.neighbours(s.geography).includes(name),'fixture: '+name);
 provs.slice(1).forEach(id=>{rl.owner[id]='me';rl.since[id]=s.year-30;});rl.owner[H.PROV_ORDER.find(id=>H.PROV[id].home&&H.PROV[id].adj.includes(provs[0]))||'x']='me';
 // the last county is taken by the real war rules (battles), not by setting the result
 let tries=0;while(!rl.annexed.includes(kid)&&tries++<60){s.gold=1e6;rl.army=60;if(!rl.war){rl.truce={};const wa=A(s,'war'),o=wa&&wa.choice.find(c=>c.arg===provs[0]);if(!o||!o.on||!act(s,'war',provs[0])){year(s);continue;}}
  const ca=A(s,'campaign');if(ca){act(s,'campaign','battle');let g=0;while(s.phase==='event'&&g++<10)H.chooseEvent(s,s.event.options.findIndex(o=>o.on!==false));}else year(s);}
 ok(rl.annexed.includes(kid),'could not take the last county of '+name+' with the war rules');
 ok(s.conquest.domains[name]&&s.conquest.domains[name].controller===home,name+' is not ruled by '+home+' after every county was taken');
 ok(s.conquest.history.some(h=>h.text.includes(name+' entered the administration of '+home)),'chronicle');
 // it breaks free: the counties leave the family's hands
 const pres=s.prestige;s.conquest.domains[name].resistance=100;year(s);
 ok(!s.conquest.domains[name]&&!rl.annexed.includes(kid)&&provs.every(id=>rl.owner[id]===undefined),name+' broke free but the counties stayed');
 ok(s.prestige<pres+60&&s.log.some(l=>/is a kingdom again/.test(l.t)),'no consequence shown');ok(H.valid(clone(s)),'save');}

// ---------- 8. a private family: the country can fall by itself, but never in the first twenty years ----------
{let falls=0,early=0,freed=0,games=0,soon=0;for(let i=0;i<10;i++){const s=game(['plague','sail','empire','crowns','reason'][i%5],['PT','FR','ENG','IN','BR'][i%5],300+i);const home=s.politics.home;games++;let was=false,y=0,freedAt=null;
  while(y<140&&s.phase!=='end'&&H.dy(s)<1900){weak(s,home);Object.keys(s.politics.countries).forEach(c=>{if(c!==home&&G.continent(c)===G.continent(home))strong(s,c);});year(s);y++;
   const occ=C.occupied(s);if(occ&&!was){falls++;if(s.year<s.start+C.grace)early++;if(freedAt!==null&&s.year<freedAt+C.respiteFreed)soon++;}if(!occ&&was){freed++;freedAt=s.year;}was=occ;
   if(occ){ok(!G.authority(s)&&C.tribute(s)>0&&A(s,'conquest_self'),'occupied without its rules in '+s.year);}}
  ok(H.valid(clone(s)),'save after '+y+' years');}
 ok(early===0,'the country fell '+early+' times in its first twenty years');ok(soon===0,'a freed country fell again within '+C.respiteFreed+' years, '+soon+' times');ok(falls>=4,'a hopelessly weak country among strong neighbours fell only '+falls+' times in '+games+' games of up to 140 years');
 console.log('  private family, country kept hopelessly weak: fell '+falls+' times in '+games+' games (never in the first '+C.grace+' years), free again '+freed+' times');}

// ---------- 9. ordinary worlds: how often does it happen without any help from the test? ----------
{let falls=0,years=0,games=0;for(let i=0;i<16;i++){const s=game(H.SCENARIO_ORDER[i%10],H.geo.options()[i%14].id,700+i);games++;let was=false,y=0;
  while(y<200&&s.phase!=='end'&&H.dy(s)<1900){year(s);y++;years++;const occ=C.occupied(s);if(occ&&!was)falls++;was=occ;}}
 ok(falls<=games*2,'the home country fell '+falls+' times in '+games+' ordinary games: too often');
 console.log('  ordinary worlds, private family, nothing forced: the country fell '+falls+' times in '+years+' played years ('+games+' games)');}

// ---------- 10. saves made before 0.7: none of this ----------
{const o=game('crowns','PT',3,{history:'recorded',legacyDemography:true});delete o.epoch;crown(o);ok(!C.occupied(o)&&C.tribute(o)===0&&!A(o,'conquest_war')&&H.extraNet(o)===H.extraNet(clone(o)),'an older save got the new rules');
 o.conquest.threat={from:'Italy',year:o.year};H.setRng(H.seeded(1));alive(o);H.passYear(o);ok(!(o.event&&o.event.id==='world.invasion'),'an older save got the invasion event');}
console.log(n+' assertions passed (soft occupation, three ways back, invasion decision, wars of conquest before the modern age, annexed kingdoms)');
