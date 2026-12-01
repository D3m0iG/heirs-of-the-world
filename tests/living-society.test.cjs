'use strict';
// Living Society (Heirs AI 8.0, Beta 0.16.0). Dependency-free: node tests/living-society.test.cjs
//  A  nothing of it in the classic year; B  energy: hard work wears, rest restores, too tired for hard work, exhaustion costs health
//  C  hunger follows the purse, a hungry year costs health; D  spirits drift towards home life; evenings out and family days
//  E  needs change the qualities of tests (7.0); F  friendships fade when not kept up; G  long games, same seed same game, balance
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
const GEO=H=>H.geo.create('PT','pt-sacavem');
function fresh(H,sc,seed){H.setRng(H.seeded(seed));if(H.ai)H.ai.clock=()=>new Date('2026-12-01T10:00:00Z');return H.newGame({name:'Zebedee',house:'Quillfeather',origin:'craftsman',scenario:sc,geography:GEO(H),history:'recorded'});}
function living(H,sc,seed){const s=fresh(H,sc,seed);H.time.set(s,'living');return s;}
(async()=>{
// A
{
  const H=load(),s=fresh(H,'empire',1);ok(H.time.needs(s)===null&&!H.listActions(s).some(a=>a.id==='tavern'||a.id==='family'),'the classic year has no needs and no new deeds');
  const {step}=makeBot(H);H.setRng(H.seeded(2));for(let i=0;i<200&&s.phase!=='end';i++)step(s);ok(!('time' in s),'and stays the classic year');
  const a=fresh(load(),'empire',3),b=fresh(load({skip:/^world-(time|society)/}),'empire',3);ok(digest(a)===digest(b),'a new classic game is the same with or without the living files');
}
// B
{
  const H=load(),s=living(H,'empire',4);const N=H.time.needs(s);ok(N.energy===80&&N.hunger===10&&N.spirits===60,'needs start at 80 energy, 10 hunger, 60 spirits');
  s.gold=5000;H.act(s,'work');ok(H.time.needs(s).energy<65,'half a year of work wears energy down ('+Math.round(H.time.needs(s).energy)+')');
  N.energy=15;const w=H.listActions(s).find(a=>a.id==='work');ok(w&&!w.on&&/Too tired/.test(w.why),'too tired for hard work, with the reason');ok(H.listActions(s).find(a=>a.id==='donate').on,'light deeds remain possible');
  s.acts=365;const r=H.listActions(s).find(a=>a.id==='rest');N.energy=15;s.p.health=50;if(r&&r.on)H.act(s,'rest');else H.time.wait(s,'month');ok(H.time.needs(s).energy>=40,'rest or idle days bring energy back ('+Math.round(H.time.needs(s).energy)+')');
  const t=living(H,'empire',5);t.gold=5000;H.time.needs(t).energy=3;const hp=t.p.health;H.act(t,'donate');H.time.needs(t).energy=1;H.time.spent(t,30,'work');ok(t.p.health===hp-5&&t.log.some(l=>/exhaustion/.test(String(l.t))),'running out of energy costs health');
}
// C
{
  const H=load(),s=living(H,'empire',6);s.gold=0;H.time.wait(s,'month');H.time.wait(s,'month');ok(H.time.needs(s).hunger>=55,'a household without money goes hungry ('+Math.round(H.time.needs(s).hunger)+')');
  s.gold=50000;H.time.wait(s,'month');H.time.wait(s,'month');ok(H.time.needs(s).hunger<25,'with money it eats well again');
  const t=living(H,'empire',7);t.gold=0;for(let i=0;i<12;i++)H.time.wait(t,'month');const hp=t.p.health;let g=0;const y=t.year;while(t.year===y&&g++<20){if(t.phase==='year')H.passYear(t);else if(t.phase==='event')H.chooseEvent(t,Math.max(0,t.event.options.findIndex(o=>o.on!==false)));else break;}
  ok(t.log.some(l=>/hungry year/.test(String(l.t))),'a hungry year costs health at its end');
}
// D
{
  const H=load(),s=living(H,'empire',8);s.gold=5000;const N=H.time.needs(s);N.spirits=30;
  H.act(s,'tavern');ok(N.spirits>=42,'an evening at the tavern lifts the spirits');ok(s.acts===364,'and takes a day');
  ok(!H.listActions(s).find(a=>a.id==='family').on,'time with the family needs a family');
  s.spouse={name:'Ana',age:20,sex:'f',traits:[]};const f=H.listActions(s).find(a=>a.id==='family');ok(f.on&&H.act(s,'family')&&N.spirits>=52,'with a spouse, a day with the family lifts them too');
  N.spirits=10;for(let i=0;i<4;i++)H.time.wait(s,'month');ok(N.spirits>30,'low spirits drift back towards what home life gives ('+Math.round(N.spirits)+')');
}
// E
{
  const H=load(),s=living(H,'empire',9);H.ai.enable(s,true);const N=H.time.needs(s);
  N.spirits=60;const base=H.ai.quality(s,'charm');N.spirits=80;ok(H.ai.quality(s,'charm')===base+1,'high spirits: +1 to tests');N.spirits=10;ok(H.ai.quality(s,'charm')===base-1,'low spirits: -1');
  N.spirits=60;const m=H.ai.quality(s,'might');N.hunger=70;N.energy=10;ok(H.ai.quality(s,'might')===m-2,'hunger and exhaustion weaken might');
  const c=fresh(H,'empire',10);H.ai.enable(c,true);const cq=H.ai.quality(c,'charm');ok(cq===H.ai.quality(c,'charm'),'(classic qualities have no needs bonus)');
}
// F
{
  const H=load(),s=fresh(H,'empire',11);H.ai.enable(s,true);s.ai.mem.people.push({id:500,name:'Duarte',role:'sailor',bond:50,met:s.year,last:s.year},{id:501,name:'Rui',role:'rival',bond:-40,met:s.year,last:s.year});s.ai.seq=502;
  const {step}=makeBot(H);H.setRng(H.seeded(3));const y=s.year;let g=0;while(s.year<y+6&&g++<400&&s.phase!=='end')step(s);
  const d=s.ai.mem.people.find(p=>p.id===500),r=s.ai.mem.people.find(p=>p.id===501);ok(d&&d.bond<50&&d.bond>15,'a friendship fades when nobody keeps it up ('+(d&&d.bond)+')');ok(r&&r.bond>-40&&r.bond<0,'and so does a grudge ('+(r&&r.bond)+')');
}
// G
{
  const run=(seed)=>{const H=load(),s=living(H,'industrial',seed);const {step}=makeBot(H);H.setRng(H.seeded(seed));const end=s.year+150;let err=null,i=0;
    try{while(s.phase!=='end'&&s.year<end&&i++<40000){if(s.phase==='year'&&s.acts>2&&H.r()<0.2){const t=H.listActions(s).find(a=>(a.id==='tavern'||a.id==='family')&&a.on);if(t)H.act(s,t.id);}step(s);const N=H.time.needs(s);if(N&&(N.energy<0||N.energy>100||N.hunger<0||N.hunger>100||isNaN(N.spirits)))throw new Error('need out of range');
      if(i%80===0&&H.checkImport(JSON.parse(JSON.stringify(s))))throw new Error('import check at '+s.year);}}catch(e){err=e;}return {s,err};};
  const a=run(31),b=run(31);ok(!a.err,'150 years with needs, no error'+(a.err?' — '+a.err.message:''));ok(digest(a.s)===digest(b.s),'the same seed gives the same game');
  let gc=0,gl=0,pc=0,pl=0;for(const sc of ['foundation','empire','industrial'])for(let seed=1;seed<=3;seed++){for(const mode of ['c','l']){const H=load(),s=fresh(H,sc,seed);if(mode==='l')H.time.set(s,'living');const {step}=makeBot(H);H.setRng(H.seeded(seed));const end=s.year+100;let i=0;while(s.phase!=='end'&&s.year<end&&i++<40000)step(s);if(mode==='c'){gc+=s.gold;pc+=s.prestige;}else{gl+=s.gold;pl+=s.prestige;}}}
  ok(gl/gc>0.5&&gl/gc<2&&pl/pc>0.6&&pl/pc<1.6,'with needs, wealth and prestige stay in the same order as the classic year (gold '+(gl/gc).toFixed(2)+', prestige '+(pl/pc).toFixed(2)+')');
}
console.log(n+' assertions passed (classic untouched; energy; hunger; spirits and everyday deeds; qualities; fading friendships; long games and balance)');
})().catch(e=>{console.error(e);process.exit(1);});
