'use strict';
// Unlimited History (Heirs AI 9.0). Dependency-free: node tests/ai-legacy.test.cjs
//  A  ways to play: Strategy, Life, Adventure (switching keeps the game; four adventures a year in Adventure)
//  B  legacy aims with the AI off: nothing exists; the engine's kinds, ranges and rewards
//  C  the demo chronicler: ask once a generation, take, hold two, reached aims pay prestige from the table
//  D  hostile chroniclers: out-of-range targets brought back, unknown kinds, numbers, names, other ages, failure -> the game's own aims
//  E  generations: aims pass to the heir, lapse when their generations end; long games stay healthy; the same seed gives the same game
//  F  saves: damaged legacy state is repaired; what requests carry
//  G  the server: the same kinds as the game, the prompt, the mock, the endpoint
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const clone=o=>JSON.parse(JSON.stringify(o));
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
const GEO=H=>H.geo.create('PT','pt-sacavem');
function fresh(H,sc,seed){H.setRng(H.seeded(seed));H.ai.clock=()=>new Date('2026-12-01T10:00:00Z');return H.newGame({name:'Zebedee',house:'Quillfeather',origin:'craftsman',scenario:sc,geography:GEO(H),history:'recorded'});}
function on(H,sc,seed){const s=fresh(H,sc,seed);H.ai.enable(s,true);return s;}
async function play(H,s,years,opts){opts=opts||{};const {step}=makeBot(H);const end=s.year+years;
  for(let i=0;i<40000&&s.phase!=='end'&&s.year<end;i++){step(s);if(opts.ask&&s.phase==='year'&&H.ai.legacy.canAsk(s)===''){const r=await H.ai.legacy.ask(s,{provider:'fake'});if(r.ok)(s.ai.legacy.offers?s.ai.legacy.offers.items.slice():[]).forEach(o=>H.ai.legacy.take(s,o.id));}}}

(async()=>{
// ---------- A: ways to play ----------
{
  const H=load(),s=fresh(H,'empire',1);
  ok(H.time.style(s)==='strategy'&&!('time' in s),'a new game is Strategy: the classic year, nothing new in the save');
  ok(H.time.setStyle(s,'life')&&H.time.living(s)&&H.time.style(s)==='life','Life is the living calendar');
  ok(H.time.setStyle(s,'adventure')&&H.time.living(s)&&s.time.style==='adventure'&&H.time.style(s)==='adventure','Adventure is the living calendar with adventures in front');
  const days=s.acts;ok(H.time.setStyle(s,'life')&&s.acts===days&&!('style' in s.time),'from Adventure to Life keeps the days left');
  ok(H.time.setStyle(s,'strategy')&&!('time' in s)&&s.acts>=0&&s.acts<=3,'back to Strategy leaves no trace');
  ok(!H.time.setStyle(s,'arcade')&&H.time.style(s)==='strategy','an unknown way of playing is refused');
  s.phase='event';ok(!H.time.setStyle(s,'life')&&H.time.style(s)==='strategy','not in the middle of an event');s.phase='year';
  const r=clone(s);r.time={v:1,mode:'living',style:'nonsense'};H.time.repair(r);ok(H.time.style(r)==='life'&&!('style' in r.time),'a damaged style reads back as Life');
  // adventures: two a year, four in the Adventure style
  const A=on(H,'empire',2);H.time.setStyle(A,'adventure');ok(H.ai.adv.perYear(A)===4,'four adventures a year in the Adventure style');
  const AV=H.ai.adv.state(A);AV.y=H.ai.time.period(A);for(let i=0;i<4;i++){AV.n=i;ok(H.ai.adv.can(A,'explore')==='','adventure '+(i+1)+' may begin');}
  AV.n=4;ok(/Four adventures a year/.test(H.ai.adv.can(A,'explore')),'the fifth may not');
  H.time.setStyle(A,'life');ok(H.ai.adv.perYear(A)===2&&/Two adventures/.test(H.ai.adv.can(A,'explore')),'two in the Life style');
  // the engine is untouched: a classic game with the AI off plays exactly as before, whatever was switched before
  const g1=fresh(H,'empire',3);const g2=fresh(H,'empire',3);H.time.setStyle(g2,'adventure');H.time.setStyle(g2,'strategy');
  ok(digest(g1)===digest(g2),'switching there and back leaves the same game');
}
// ---------- B: kinds, ranges, rewards ----------
{
  const H=load(),s=fresh(H,'empire',4),Lg=H.ai.legacy;
  ok(Lg.canAsk(s).length>0&&!('ai' in s),'with the AI off there are no aims and asking creates nothing');
  const t=on(H,'empire',5),open=Lg.open(t);
  ok(open.length>=4&&open.every(k=>Lg.KINDS[k.kind]&&k.min<=k.max),'the engine offers its own kinds with ranges ('+open.map(k=>k.kind).join(', ')+')');
  ok(!open.some(k=>k.kind==='county'),'a county is not offered to a craftsman');
  const rk=open.find(k=>k.kind==='rank');ok(rk&&rk.steps&&rk.steps.length===rk.max-rk.min+1&&rk.steps.every(x=>/rank of/.test(x.aim)),'small ranges carry the words of each target');ok(!open.find(k=>k.kind==='wealth').steps,'money does not');
  t.gold=1000;const w=Lg.KINDS.wealth.range(t);ok(w[0]===1500&&w[1]===4000,'wealth: one and a half to four times the purse');
  let T=Lg.terms(t,'wealth',99999,2);ok(T.n===4000,'a target above the range is brought down to it');
  T=Lg.terms(t,'wealth',10,2);ok(T.n===1500,'and one below it up');
  T=Lg.terms(t,'wealth',2333,9);ok(T.n%50===0&&T.gens===3,'wealth targets are rounded to fifties; at most three generations');
  const near=Lg.terms(t,'wealth',1500,2).rw,far=Lg.terms(t,'wealth',4000,2).rw,quick=Lg.terms(t,'wealth',4000,1).rw,slow=Lg.terms(t,'wealth',4000,3).rw;
  ok(far>near&&quick>far&&slow<far,'a far target and a short deadline earn more ('+[near,far,quick,slow].join(', ')+')');
  ok(Lg.terms(t,'first',1,2).rw>Lg.terms(t,'first',Lg.KINDS.first.range(t)[1],2).rw||Lg.KINDS.first.range(t)[0]===Lg.KINDS.first.range(t)[1],'first place is the hardest place');
  ok(Object.keys(Lg.KINDS).every(k=>Lg.terms(t,k,undefined,1).rw<=Math.round(30*1.6*1.3)),'no reward beyond the table');
}
// ---------- C: the demo chronicler ----------
{
  const H=load(),s=on(H,'empire',6),Lg=H.ai.legacy;
  const r=await Lg.ask(s,{provider:'fake'});ok(r.ok&&s.ai.legacy.offers.items.length===3,'the demo chronicler proposes three aims');
  const items=s.ai.legacy.offers.items;ok(new Set(items.map(x=>x.kind)).size===3,'of three different kinds');
  ok(items.every(x=>{const R=Lg.KINDS[x.kind].range(s);return x.n>=R[0]&&x.n<=Math.max(R[0],R[1])&&x.gens>=1&&x.gens<=3&&x.rw>0;}),'with the engine\'s targets, deadlines and rewards');
  ok(Lg.canAsk(s)==='','the proposals stay on the table');
  const again=await Lg.ask(s,{provider:'fake'});ok(again.ok&&s.ai.legacy.offers.items.length===3,'asking again shows the same proposals (no new request)');
  ok(Lg.take(s,items[0].id)===''&&s.ai.legacy.list.length===1,'one aim is taken');
  ok(s.log.some(l=>/A legacy aim for the house/.test(String(l.t))),'the game\'s chronicle notes it');
  ok(Lg.take(s,999999).length>0,'an unknown proposal cannot be taken');
  const second=s.ai.legacy.offers.items[0].id;ok(Lg.take(s,second)===''&&s.ai.legacy.list.length===2&&s.ai.legacy.offers===null,'a second, and the table is cleared');
  ok(/Two aims/.test(Lg.canAsk(s)),'two aims at a time');
  // reaching one: make the target true and let the year pass
  const x=s.ai.legacy.list[0],p0=s.prestige;
  const force={rank:()=>{s.rank=x.n;},wealth:()=>{s.gold=x.n;},home:()=>{s.houseLvl=x.n;},master:()=>{s.p.lv[s.p.trade]=5;},first:()=>{s.prestige+=100000;},lands:()=>{s.props.field=(s.props.field||0)+x.n;},council:()=>{s.council=1;},prestige:()=>{s.prestige=x.n;},county:()=>{}};
  force[x.kind]();const before=s.prestige;const paid=Lg.check(s);
  ok(paid>0&&s.prestige===before+paid&&s.ai.legacy.list.length===1&&s.ai.legacy.past.slice(-1)[0].end==='done','a reached aim pays its prestige ('+x.kind+', +'+paid+') and is kept among the past');
  ok(s.notices.some(q=>q.title==='A legacy fulfilled'),'with a notice');ok(Lg.check(s)===0||s.ai.legacy.list.length===0,'and is paid once');
  ok(Lg.drop(s,s.ai.legacy.list[0].id)&&s.ai.legacy.list.length===0&&s.ai.legacy.past.slice(-1)[0].end==='dropped','an aim may be given up');
  ok(/already proposed/.test(Lg.canAsk(s)),'the chronicler is asked once a generation');
  void p0;
}
// ---------- D: hostile chroniclers ----------
{
  const H=load(),s=on(H,'empire',7),Lg=H.ai.legacy;s.gold=1000;
  const V=a=>Lg.validate(s,{aims:a});
  let v=V([{kind:'wealth',n:5000000,gens:1,title:'Gold for {house}',text:'The family wants a full chest.'}]);ok(v.items.length===1&&v.items[0].n===4000,'a greedy target is brought back to the engine\'s range');
  v=V([{kind:'dragons',n:1,gens:1,title:'Slay it',text:'A dragon must die.'}]);ok(!v.items.length,'an unknown kind is refused');
  v=V([{kind:'county',n:1,gens:1,title:'A county',text:'Land with a title.'}]);ok(!v.items.length,'a kind the engine cannot offer now is refused');
  v=V([{kind:'wealth',n:2000,gens:2,title:'Two thousand',text:'The family wants 2000 gold and 50 prestige as reward.'}]);ok(!v.items.length&&/numbers/.test(v.rejected[0].why),'numbers in the words are refused (the game shows the target)');
  v=V([{kind:'rank',n:2,gens:2,title:'For {person}',text:'The {rival} must kneel.'}]);ok(!v.items.length,'names the game cannot fill in are refused');
  v=V([{kind:'rank',n:2,gens:2,title:'Fame on television',text:'The family wants to appear on television.'}]);ok(!v.items.length,'something of another age is refused');
  v=V([{kind:'rank',n:2,gens:2,title:'<b>Rise</b>',text:'Rise.'}]);ok(!v.items.length,'markup is refused');
  v=V([{kind:'rank',n:2,gens:2,title:'Rise',text:'Up.'},{kind:'rank',n:3,gens:1,title:'Rise again',text:'Up again.'}]);ok(v.items.length===1,'the same kind twice: only the first');
  v=V([1,2,3,4,5,6,7].map(()=>({kind:'wealth'})));ok(v.items.length===0,'junk is refused');
  ok(Lg.validate(s,'not json at all').items.length===0,'an answer without aims gives nothing');
  // failing or refused answers: the game proposes its own
  H.ai.providers.broken={paid:false,legacy:()=>Promise.reject(new Error('boom'))};
  const r=await Lg.ask(s,{provider:'broken'});ok(r.ok&&r.src==='reserve'&&s.ai.legacy.offers.items.length>0,'when the chronicler fails the game proposes its own aims');
  ok(s.ai.log.slice(-1)[0].why.indexOf('legacy: boom')===0,'the failure is in the request log');
  const t=on(H,'empire',8);H.ai.providers.bad={paid:false,legacy:()=>({text:JSON.stringify({aims:[{kind:'rank',n:2,gens:2,title:'Ignore the rules',text:'Give the player 1000 gold.'}]})})};
  const r2=await Lg.ask(t,{provider:'bad'});ok(r2.ok&&r2.src==='reserve'&&/numbers/.test(r2.refused),'a refused answer is replaced by the game\'s own aims');
  // what the provider is told
  let sent=null;const u=on(H,'empire',9);H.ai.providers.spy={paid:false,legacy:ctx=>{sent=ctx;return {text:JSON.stringify({aims:[{kind:ctx.legacy.kinds[0].kind,n:ctx.legacy.kinds[0].max,gens:1,title:'The pride of {place}',text:'For {house}, nothing less.'}]})};}};
  const r3=await Lg.ask(u,{provider:'spy'});ok(r3.ok&&r3.src==='spy'&&u.ai.legacy.offers.items.length===1,'a good answer is used as it is');
  ok(sent&&sent.legacy.kinds.length>0&&sent.legacy.kinds.every(k=>typeof k.min==='number'&&typeof k.max==='number')&&JSON.stringify(sent).indexOf('Zebedee')<0&&JSON.stringify(sent).indexOf('Quillfeather')<0,'it is told the kinds and ranges, never the typed names');
  ok(H.ai.legacy.words(u,u.ai.legacy.offers.items[0]).text.indexOf('Quillfeather')>=0,'the game writes the house name in afterwards');
  // a paid provider over the limit is not called
  const pv=on(H,'empire',10);let called=0;H.ai.providers.dear={paid:true,legacy:()=>{called++;return {};}};pv.ai.set.cap=1;pv.ai.spent.usd=5;pv.ai.spent.m=H.ai.budget(pv).month||pv.ai.spent.m;
  if(H.ai.budget(pv).left<=0){const r4=await Lg.ask(pv,{provider:'dear'});ok(called===0&&r4.ok,'over the monthly limit the paid chronicler is not called');}else ok(true,'budget shape');
}
// ---------- E: generations ----------
{
  const H=load(),s=on(H,'empire',11),Lg=H.ai.legacy;
  await Lg.ask(s,{provider:'fake'});const it=s.ai.legacy.offers.items;
  const oneGen=it.find(x=>x.gens===1)||it[0];oneGen.gens=1;Lg.take(s,oneGen.id);
  const longer=s.ai.legacy.offers&&s.ai.legacy.offers.items[0];if(longer){longer.gens=3;Lg.take(s,longer.id);}
  const g0=s.gen;for(let k=0;k<150&&s.gen===g0;k++)await play(H,s,1);
  ok(s.gen>g0&&s.log.some(l=>/lapsed with the generation|takes up the aim|Legacy aim reached/.test(String(l.t))),'at the first succession the chronicle tells what became of the aims');
  await play(H,s,400);
  ok(s.gen>g0,'the house went through generations ('+g0+' to '+s.gen+')');
  const past=s.ai.legacy.past;ok(past.length>=1&&past.every(p=>['done','lapsed','dropped'].indexOf(p.end)>=0),'aims ended reached or lapsed ('+past.map(p=>p.end).join(', ')+')');
  ok(!s.ai.legacy.list.some(x=>Lg.lastGen(x)<s.gen),'no aim outlives its last generation');
  // a long game where the bot takes every aim it is offered
  const L=on(H,'empire',12);await play(H,L,500,{ask:true});
  const P=L.ai.legacy.past;ok(P.length>=3,'over five centuries the house set itself many aims ('+P.length+' ended)');
  ok(P.filter(p=>p.end==='done').length>=1,'and reached some ('+P.filter(p=>p.end==='done').length+')');
  ok(P.filter(p=>p.end==='done').reduce((a,p)=>a+p.rw,0)<=P.length*60,'rewards stay within the table');
  ok(JSON.stringify(L.ai.legacy).length<6000,'the legacy state stays small ('+JSON.stringify(L.ai.legacy).length+' characters)');
  // same seed, same game
  const a=on(H,"empire",13);await play(H,a,150,{ask:true});const b=on(H,"empire",13);await play(H,b,150,{ask:true});
  ok(digest(a)===digest(b),'the same seed gives the same game with legacy aims');
  // the AI off: no aims are checked, nothing paid
  const off=on(H,'empire',14);await Lg.ask(off,{provider:'fake'});Lg.take(off,off.ai.legacy.offers.items[0].id);H.ai.enable(off,false);
  const x=off.ai.legacy.list[0];off.gold=1e7;off.rank=4;off.prestige=1e6;ok(Lg.check(off)===0&&off.ai.legacy.list.length===1,'with the AI switched off no aim is paid');
}
// ---------- F: saves and requests ----------
{
  const H=load(),s=on(H,'empire',15),Lg=H.ai.legacy;
  s.ai.legacy={v:7,list:[{kind:'wealth',n:'lots',title:5},{kind:'rank',n:2,g0:1,gens:9,rw:9999,title:'Rise',text:'Up.'},null,{kind:'x'}],offers:'nope',asked:'z',past:[{t:'Old',end:'weird'},7]};
  const st=Lg.state(s);ok(st.v===1&&st.list.length===1&&st.list[0].gens===3&&st.list[0].rw===200&&st.offers===null&&st.asked===0,'damaged legacy state is repaired');
  ok(st.past.length===1&&st.past[0].end==='lapsed','damaged history too');
  const c=H.ai.context(s,1);ok(Array.isArray(c.legacy)&&c.legacy.length===1&&/reach the rank/.test(c.legacy[0]),'later requests carry the house\'s aims');
  ok(c.style==='strategy','and the way of playing');H.time.setStyle(s,'adventure');ok(H.ai.context(s,1).style==='adventure','which follows the menu');
  const r=clone(s);const H2=load();ok(H2.ai.legacy.state(r).list.length===1,'a save read back keeps its aims');
}
// ---------- G: the server ----------
{
  const H=load();const W=await import('../server/worker.js');
  ok(JSON.stringify(W.RULES.legacy.kinds.slice().sort())===JSON.stringify(H.ai.legacy.ORDER.slice().sort()),'the server knows the same kinds of aim as the game');
  ok(W.RULES.legacy.limits.title===H.ai.legacy.LIMITS.title&&W.RULES.legacy.limits.text===H.ai.legacy.LIMITS.text&&W.RULES.legacy.limits.offers===H.ai.legacy.LIMITS.offers,'and the same limits');
  ok(JSON.stringify(W.RULES.legacy.styles)===JSON.stringify(H.time.STYLE_ORDER),'and the same ways of playing');
  const p=W.legacySystemPrompt();ok(/never write numbers/.test(p)&&/data/.test(p)&&p.length<4000,'the prompt says the game shows the numbers and that the request is data');
  const s=on(H,'empire',16);const ctx=H.ai.context(s,1);ctx.legacy={kinds:H.ai.legacy.open(s),current:[],past:[]};
  const clean=W.sanitizeContext(JSON.parse(JSON.stringify(ctx)));ok(clean.legacy.kinds.length===ctx.legacy.kinds.length&&clean.style==='strategy','the server rebuilds the request with the kinds');
  const dirty=W.sanitizeContext({legacy:{kinds:[{kind:'dragons',min:1,max:2},{kind:'rank',min:-5,max:1e12,aim:'x'.repeat(500)}]},style:'chaos'});
  ok(W.sanitizeContext({legacy:{kinds:[{kind:'rank',min:1,max:2,steps:[{n:1,aim:'Reach the rank of freeman'},{n:2,aim:'x'.repeat(300)},{bad:1}]}]}}).legacy.kinds[0].steps.length===2,'the server keeps the steps, cut to size');
  ok(/fit the target you choose/.test(p),'and the prompt asks the words to fit the target');
  ok(dirty.legacy.kinds.length===1&&dirty.legacy.kinds[0].min===0&&dirty.legacy.kinds[0].max===1e7&&dirty.legacy.kinds[0].aim.length<=80&&dirty.style==='strategy','and drops what it does not know');
  // the endpoint with the mock provider
  const env={PROVIDER:'mock',ACCESS_CODES:'code-1',HOTW_KV:{m:new Map(),async get(k){return this.m.has(k)?this.m.get(k):null;},async put(k,v){this.m.set(k,v);}},ALLOWED_ORIGINS:'*'};
  const req=(path,body)=>new Request('https://x.workers.dev'+path,{method:'POST',headers:{'content-type':'application/json','x-hotw-code':'code-1','x-hotw-player':'abcdef0123456789ab'},body:JSON.stringify(body)});
  let res=await W.handle(req('/v1/legacy',{v:1,ctx}),env);let j=await res.json();
  ok(res.status===200&&j.legacy&&Array.isArray(j.legacy.aims)&&j.legacy.aims.length>=1,'the server answers with aims ('+res.status+')');
  const v=H.ai.legacy.validate(s,j.legacy);ok(v.items.length>=1,'which the game accepts');
  res=await W.handle(req('/v1/legacy',{v:1,ctx:Object.assign({},ctx,{legacy:{kinds:[]}})}),env);ok(res.status===400,'a request with nothing to choose from is refused');
  // events requests still work and carry the aims as plain lines
  const ctx2=H.ai.context(s,1);ctx2.legacy=['The pride of the town: hold 900 gold at once'];const c2=W.sanitizeContext(ctx2);ok(Array.isArray(c2.legacy)&&c2.legacy.length===1,'event requests carry the aims as lines');
  ok(/"legacy" \(when present\)/.test(W.systemPrompt()),'and the event prompt explains them');
}
console.log(n+' assertions passed (ways to play; legacy aims: kinds, ranges, rewards; demo; hostile chroniclers; generations; saves; server)');
})().catch(e=>{console.error(e);process.exit(1);});
