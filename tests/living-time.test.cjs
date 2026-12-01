'use strict';
// Living Time (Heirs AI 5.0, Beta 0.13.0). Dependency-free: node tests/living-time.test.cjs
//  A  the classic year is untouched: with world-time.js loaded, a classic game is the same game, draw for draw, as without it
//  B  switching a game between the classic year and the living calendar, and saves
//  C  every deed takes its days; deeds that no longer fit are switched off with the reason; a steward makes deeds a third quicker
//  D  the calendar: date, season, letting a day, a week or a month pass, the end of the year
//  E  balance: the same games in both modes end in the same order of wealth and prestige; earning deeds still take half a year
//  F  no loophole: quick buying and selling loses money; gifts to the Church give less each time
//  G  the AI layer in days: a conversation takes a day, a project its months, and the game master may interrupt the days that pass
//  H  long games with the living calendar and the AI on: no error, valid saves, same seed gives the same game
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const clone=o=>JSON.parse(JSON.stringify(o));
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
const GEO=H=>H.geo.create('PT','pt-sacavem');
function fresh(H,sc,seed,extra){H.setRng(H.seeded(seed));if(H.ai)H.ai.clock=()=>new Date('2026-12-01T10:00:00Z');return H.newGame(Object.assign({name:'Zebedee',house:'Quillfeather',origin:'craftsman',scenario:sc,geography:GEO(H),history:'recorded'},extra||{}));}
function living(H,sc,seed){const s=fresh(H,sc,seed);ok(H.time.set(s,'living'),'(the living calendar is switched on)');return s;}
function bot(H,s,years,seed){const {step}=makeBot(H);H.setRng(H.seeded(seed||1));const end=s.year+years;let i=0;while(s.phase!=='end'&&s.year<end&&i++<40000)step(s);return s;}

(async()=>{
// ---------- A: the classic year is untouched ----------
{
  const play=(H,sc,seed,own)=>{const {run}=makeBot(H);const r=run({name:'Det',house:'Test',origin:'craftsman',scenario:sc,geography:GEO(H),history:own?'unique':'recorded',worldSeed:own?seed*977:undefined},{years:60},seed);return {err:r.err,d:digest(r.s),end:r.end};};
  for(const [sc,seed,own] of [['foundation',1,false],['plague',2,true],['empire',3,false],['industrial',4,true],['modern',5,false],['global',6,true]]){
    const a=play(load(),sc,seed,own),b=play(load({skip:/^world-time/}),sc,seed,own);
    ok(!a.err&&!b.err,sc+': both engines played 60 years'+(a.err?' — '+a.err:'')+(b.err?' — '+b.err:''));
    ok(a.d===b.d&&a.end===b.end,sc+': a classic game is the same game, draw for draw, with or without the living calendar loaded ('+a.d+' vs '+b.d+')');
  }
  const H=load(),s=fresh(H,'empire',7);ok(!('time' in s)&&!H.time.living(s),'a new game uses the classic year');
  ok(H.listActions(s).every(a=>a.days===undefined),'classic actions carry no durations');ok(H.time.cost(s,'work')===1&&H.actsPerYear(s)===2,'a classic deed is one of two actions');
}

// ---------- B: switching and saves ----------
{
  const H=load(),s=fresh(H,'empire',8);
  ok(H.time.set(s,'living')&&s.acts===365&&s.time.mode==='living','at the start of a year the living calendar gives 365 days');
  ok(!H.time.set(s,'living'),'switching to the mode already in use does nothing');
  ok(H.time.set(s,'classic')&&s.acts===2&&!('time' in s),'and back: two actions, and the save looks as before');
  s.acts=1;H.time.set(s,'living');ok(s.acts===183,'half the year left (one action of two) is about half the days ('+s.acts+')');
  s.acts=100;H.time.set(s,'classic');ok(s.acts===1,'100 days left become one action');s.acts=0;H.time.set(s,'living');ok(s.acts===0,'nothing left stays nothing');
  const e=fresh(H,'empire',9);e.phase='event';ok(!H.time.set(e,'living'),'no switching while an event waits for an answer');
  const L=living(H,'empire',10);bot(H,L,3,2);const c=clone(L);ok(H.valid(c)&&!H.checkImport(clone(L)),'a save with the living calendar is valid and passes the import check');
  ok(H.time.living(c)&&c.acts<=365,'and loads as living');
  const bad=clone(L);bad.time={mode:'warp'};bad.acts=365;H.time.repair(bad);ok(!('time' in bad)&&bad.acts<=3,'an unknown mode is read as the classic year');
  const big=clone(L);big.acts=99999;H.time.repair(big);ok(big.acts===365,'more days than a year has are brought back');
}

// ---------- C: durations ----------
{
  const H=load(),s=living(H,'empire',11);s.gold=50000;s.rank=3;
  const A=H.listActions(s);ok(A.every(a=>typeof a.days==='number'&&a.days>=1&&a.dur),'every action says how long it takes');
  const d=id=>(A.find(a=>a.id===id)||{}).days;
  ok(d('work')===182&&d('learn')===182&&(d('cargo')===undefined||d('cargo')===182),'work, lessons and cargo still take half a year');
  ok(d('donate')===7&&(d('treat')===undefined||d('treat')===14)&&(d('stock')===undefined||d('stock')===7),'short deeds take days (a gift to the Church a week)');
  ok(H.time.days(s,'some_future_deed')===182,'a deed the calendar does not know takes half a year (never cheaper by accident)');
  const before=s.acts;ok(H.act(s,'donate'),'a gift to the Church');ok(s.acts===before-7,'costs exactly its days');
  s.acts=10;const B=H.listActions(s),w=B.find(a=>a.id==='work');ok(!w.on&&/half a year/.test(w.why)&&/10 days left/.test(w.why),'a deed that does not fit is switched off, and says why ("'+w.why+'")');
  ok(!H.act(s,'work')&&s.acts===10,'and cannot be done');ok(B.find(a=>a.id==='donate').on,'while a short one still can');
  const st=living(H,'empire',12);st.staff=st.staff||{};st.staff.steward=1;ok(H.time.days(st,'work')===121&&H.time.days(st,'donate')===5,'with a steward deeds take a third less time (three seasons of work fit, as three classic actions did)');
  ok(H.actsPerYear(st)===365,'the year still has 365 days');
}

// ---------- D: the calendar ----------
{
  const H=load(),s=living(H,'empire',13);
  ok(H.time.dateText(s)==='1 January '+s.year&&H.time.season(s)===1,'the year begins on 1 January, in winter');
  s.acts=365-31-28-14;ok(H.time.dateText(s)==='15 March '+s.year&&H.time.season(s)===0&&H.seasonIdx(s)===0,'mid-March is spring (the engine\'s season follows the date)');
  s.acts=365-200;ok(H.time.shortDate(s)==='20 Jul'&&H.season(s).short==='Summer','day 200 is 20 July, summer');
  s.acts=40;ok(H.time.season(s)===1,'late in the year it is winter again');
  s.acts=365;ok(H.time.wait(s,'week')&&s.acts===358&&H.time.wait(s,'month')&&s.acts===328&&H.time.wait(s,'day')&&s.acts===327,'a day, a week and a month can be let pass');
  s.acts=3;H.time.wait(s,'month');ok(s.acts===0,'never past the end of the year');ok(!H.time.wait(s,'day'),'with no days left there is nothing to wait for');
  const c=fresh(H,'empire',14);ok(!H.time.wait(c,'week'),'the classic year has no waiting');
  const y=s.year;let g=0;while(s.year===y&&g++<20){if(s.phase==='year')H.passYear(s);else if(s.phase==='event')H.chooseEvent(s,Math.max(0,s.event.options.findIndex(o=>o.on!==false)));else break;}
  ok(s.year===y+1&&s.acts===365,'ending the year brings a new one of 365 days');
  ok(H.time.duration(1)==='1 day'&&H.time.duration(14)==='2 weeks'&&H.time.duration(30)==='1 month'&&H.time.duration(182)==='half a year','durations read naturally');
}

// ---------- E: balance ----------
{
  const r={c:{gold:0,pres:0},l:{gold:0,pres:0}};let games=0,errs=0;
  for(const sc of ['foundation','empire','industrial'])for(let seed=1;seed<=4;seed++){
    for(const mode of ['c','l']){const H=load(),s=fresh(H,sc,seed);if(mode==='l')H.time.set(s,'living');try{bot(H,s,100,seed);}catch(e){errs++;}r[mode].gold+=s.gold;r[mode].pres+=s.prestige;}
    games++;}
  ok(errs===0,'24 games of 100 years in both modes without error');
  const gr=r.l.gold/r.c.gold,pr=r.l.pres/r.c.pres;
  ok(gr>0.5&&gr<2,'the living calendar does not make a family much richer or poorer (gold living/classic: '+gr.toFixed(2)+')');
  ok(pr>0.6&&pr<1.6,'nor much more or less famous (prestige living/classic: '+pr.toFixed(2)+')');
  const H=load(),s=living(H,'empire',15);['work','learn','child','cargo','ships','tech_research'].forEach(id=>ok(H.time.days(s,id)*3>365,id+': still at most two a year'));
}

// ---------- F: no loophole ----------
{
  const H=load(),s=living(H,'empire',2);s.gold=1000;s.rank=2;const g0=s.gold;
  for(let i=0;i<20;i++){const st=H.listActions(s).find(a=>a.id==='stock');const o=st&&st.choice.find(o=>o.on);if(!o)break;H.act(s,'stock',o.arg);if(H.listActions(s).find(a=>a.id==='sellstock'))H.act(s,'sellstock','0');}
  ok(s.gold<g0,'buying and selling again and again in one year loses money ('+g0+' → '+s.gold+')');
  const t=living(H,'empire',3);t.gold=100000;const gains=[];for(let i=0;i<8;i++){const p=t.prestige;if(!H.act(t,'donate'))break;gains.push(t.prestige-p);}
  ok(gains.length>=5&&gains[gains.length-1]<gains[0],'gifts to the Church can be many in a year, but each gives less ('+gains.join(', ')+')');
}

// ---------- G: the AI layer in days ----------
{
  const H=load(),s=living(H,'empire',20);H.ai.enable(s,true);s.gold=9000;s.rank=3;
  const p=s.ai.mem.people;p.push({id:900,name:'Duarte',role:'sailor',bond:10,met:s.year,last:s.year});s.ai.seq=901;
  ok(H.ai.time.canAct(s,'talk')&&H.ai.canTalk(s,900)==='','with the living calendar a conversation is possible');
  ok(/1 day/.test(H.ai.time.costText(s,'talk')),'and takes a day ("'+H.ai.time.costText(s,'talk')+'")');
  const before=s.acts;const r=await H.ai.talk(s,900,'news',{provider:'fake'});ok(r.ok&&s.acts===before-1,'a conversation costs one day, not half a year');
  H.chooseEvent(s,Math.max(0,s.event.options.findIndex(o=>o.on!==false)));ok(s.phase==='year'&&s.acts===before-1,'answering it returns to the same day');
  s.acts=0;ok(/days left/.test(H.ai.canTalk(s,900)),'with no days left, the reason is given in days');
  s.acts=365;H.ai.will.plan(s,'venture');const b0=s.acts;ok(H.ai.will.begin(s,'small')===''&&s.acts===b0-14,'beginning a project takes two weeks');
  const pr=s.ai.will.projects[0],A=H.listActions(s).find(a=>a.id==='aiproject');ok(A&&A.days===30,'a year of work on a small project takes a month');
  ok(H.act(s,'aiproject',pr.id)&&s.acts===b0-14-30,'and costs exactly that');
  // the game master interrupts the days that pass
  const t=living(H,'empire',21);H.ai.enable(t,true);H.ai.set(t,'freq','veryhigh');H.ai.fromReserve(t,6);t.ai.last=null;
  H.setRng(()=>0.01);let waited=0;while(t.phase==='year'&&t.acts>0&&waited++<12)H.time.wait(t,'month');H.setRng(H.seeded(5));
  ok(t.phase==='event'&&t.event.id==='ai.event'&&t.event.act&&t.event.data.paused,'letting months pass, the game master interrupted with a story ('+(t.event&&t.event.data.paused)+')');
  const left=t.acts;H.chooseEvent(t,Math.max(0,t.event.options.findIndex(o=>o.on!==false)));ok(t.phase==='year'&&t.acts===left,'after answering, the year goes on from the same date');
  const u=living(H,'empire',22);H.ai.enable(u,true);H.ai.fromReserve(u,6);H.ai.enable(u,false);H.setRng(()=>0.01);for(let i=0;i<12&&u.acts>0;i++)H.time.wait(u,'month');H.setRng(H.seeded(5));ok(u.phase==='year','with the AI off nothing interrupts');
}

// ---------- H: long games with the living calendar and the AI on ----------
{
  for(const [sc,seed] of [['foundation',31],['empire',32],['industrial',33]]){
    const run=async()=>{const H=load(),s=living(H,sc,seed);H.ai.enable(s,true);const {step}=makeBot(H);H.setRng(H.seeded(seed));const end=s.year+150;let err=null,i=0;
      try{while(s.phase!=='end'&&s.year<end&&i++<40000){if(s.phase==='year'&&s.acts>30&&H.r()<0.3)H.time.wait(s,'month');step(s);if(H.ai.wantsRefill(s))await H.ai.request(s,{provider:'fake'});while(H.ai.world.wantsWriting(s))await H.ai.world.write(s,{provider:'fake'});
        if(i%60===0){if(!H.valid(clone(s)))throw new Error('invalid save at '+s.year);const why=H.checkImport(clone(s));if(why)throw new Error('import: '+why);}}}catch(e){err=e;}
      return {s,err};};
    const a=await run(),b=await run();
    ok(!a.err,sc+': 150 years with the living calendar and the AI on, no error'+(a.err?' — '+a.err.message:''));
    ok(H_living(a.s)&&a.s.acts<=365,sc+': still the living calendar at the end');
    ok(digest(a.s)===digest(b.s),sc+': the same seed gives the same game');
  }
  function H_living(s){return !!(s.time&&s.time.mode==='living');}
}

console.log(n+' assertions passed (classic untouched in six ages; switching and saves; durations; calendar; balance in 24 games; no loophole; the AI layer in days; long games)');
})().catch(e=>{console.error(e);process.exit(1);});
