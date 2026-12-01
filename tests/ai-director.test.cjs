'use strict';
// AI Director (Beta 0.8.1). Dependency-free: node tests/ai-director.test.cjs
//  A  with the AI off the game is the same game, draw for draw, as the engine without the AI files (and so as Beta 0.7.1)
//  B  the validator: every reserve story passes in every age; a table of bad or greedy proposals is refused, each for its reason
//  C  the engine keeps the numbers: amounts come from the tables, never from the proposal; gold, prestige and health stay in bounds
//  D  whole campaigns with the demo provider in several ages: no error, saves stay valid, limits hold, same seed gives the same game
//  E  memory, people, succession, expiry; F  spending limit, provider failure, stale answers; G  privacy and the daily challenge
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
const clone=o=>JSON.parse(JSON.stringify(o));
const CLOCK=()=>new Date('2026-12-01T10:00:00Z');
const GEO=H=>H.geo.create('PT','pt-sacavem');
function fresh(H,scenario,seed,extra){H.setRng(H.seeded(seed));if(H.ai)H.ai.clock=CLOCK;return H.newGame(Object.assign({name:'Zebedee',house:'Quillfeather',origin:'craftsman',scenario,geography:GEO(H),history:'recorded'},extra||{}));}
const G='gain',L='loss',e=(what,dir,size)=>({what,dir,size});
const good=()=>({title:'A quiet offer',text:'A neighbour in {place} offers House {house} a fair exchange.',kind:'trade',
  options:[{label:'Accept',cost:'small',effects:[e('gold',G,'medium')],text:'You accepted and it went well'},{label:'Decline',effects:[],text:'You declined'}]});

(async()=>{
// ---------- A: AI off = the same game ----------
{
  const play=(H,sc,seed,own)=>{const {run}=makeBot(H);const r=run({name:'Det',house:'Test',origin:'craftsman',scenario:sc,geography:GEO(H),history:own?'unique':'recorded',worldSeed:own?seed*977:undefined},{years:60},seed);return {err:r.err,d:digest(r.s),end:r.end};};
  const cases=[['foundation',1,false],['plague',2,true],['empire',3,false],['industrial',4,true],['modern',5,false],['global',6,true]];
  for(const [sc,seed,own] of cases){const a=play(load(),sc,seed,own),b=play(load({skip:/^ai-/}),sc,seed,own);
    ok(!a.err&&!b.err,sc+': both engines played 60 years without error'+(a.err?' — '+a.err:'')+(b.err?' — '+b.err:''));
    ok(a.d===b.d&&a.end===b.end,sc+': with the AI files loaded but the AI off, the game must be identical to the engine without them ('+a.d+' vs '+b.d+')');}
  const A=load(),B=load({skip:/^ai-/});
  ok(Object.keys(A.EVENTS).join()===Object.keys(B.EVENTS).join(),'the AI event must not appear in the list the engine draws its random events from');
  ok(A.EVENTS['ai.event']&&typeof A.EVENTS['ai.event'].make==='function','the AI event is registered for the engine to show');
  ok(!('ai' in fresh(A,'standard',1)),'a new game has no AI state until the player turns it on');
  // switched on, filled, then switched off: from then on it is the plain game again
  const H=load(),{step}=makeBot(H);const s1=fresh(H,'empire',9),s2=clone(s1);
  ok(H.ai.enable(s2,true)&&H.ai.fromReserve(s2,6)>0,'the AI can be switched on and stocked');H.ai.enable(s2,false);
  H.setRng(H.seeded(500));for(let i=0;i<150&&s1.phase!=='end';i++)step(s1);
  H.setRng(H.seeded(500));for(let i=0;i<150&&s2.phase!=='end';i++)step(s2);
  ok(s2.ai&&s2.ai.on===false&&s2.ai.q.length>0,'switching off keeps what was prepared, untouched');delete s2.ai;
  ok(digest(s1)===digest(s2),'a game with the AI switched off plays exactly like a game that never had it');
}
// ---------- B: the validator ----------
{
  const H=load();H.ai.clock=CLOCK;let told=0;
  for(const sc of ['foundation','empire','industrial','postwar','global']){const s=fresh(H,sc,3);H.ai.enable(s,true);if(sc==='global'){H.epoch&&0;}
    for(const dev of sc==='global'?[H.dy(s),2060]:[H.dy(s)]){const band=H.ai.reserve.bandOf(dev);
      for(const P of H.ai.reserve.PATTERNS){if((P.from||0)>band.to||(P.to||9999)<band.from)continue;
        for(let k=0;k<4;k++){const ev=H.ai.reserve.tell(P,band,H.r,H.NAMES_M);const t=clone(s);if(dev!==H.dy(s)){ev.from=H.dy(s);ev.to=H.dy(s)+50;}
          const v=H.ai.validate(t,JSON.stringify({events:[ev]}));told++;ok(v.events.length===1,'reserve story "'+P.id+'" must pass the validator in '+sc+(v.rejected[0]?' — '+v.rejected[0].why:''));}}}}
  ok(told>250,'every reserve story was told in every age ('+told+' tellings)');
  const s=fresh(H,'empire',4);H.ai.enable(s,true);const dev=H.dy(s);
  ok(H.ai.validate(s,[good()]).events.length===1,'a plain, fair proposal is accepted');
  ok(H.ai.validate(s,'```json\n'+JSON.stringify({events:[good()]})+'\n```').events.length===1,'an answer wrapped in a code fence is read');
  const bad=(name,change,why)=>{const r=good();change(r);const v=H.ai.validate(s,[r]);ok(v.events.length===0,'must refuse: '+name);ok(v.rejected[0]&&v.rejected[0].why.indexOf(why)>=0,name+': refused for the right reason (got "'+(v.rejected[0]&&v.rejected[0].why)+'")');};
  bad('an effect the game does not have (a title)',r=>{r.options[0].effects=[{what:'rank',dir:'gain',size:'large'}];},'unknown effect');
  bad('an amount instead of a size',r=>{r.options[0].effects=[{what:'gold',amount:99999}];},'gain');
  bad('a size that does not exist',r=>{r.options[0].effects=[e('gold',G,'enormous')];},'size');
  bad('a large reward for nothing',r=>{r.options[0]={label:'Take it',effects:[e('gold',G,'large')],text:'You took it'};},'too much');
  bad('a large reward behind a small risk',r=>{r.options[0]={label:'Try',effects:[e('gold',G,'large')],risk:{chance:0.2,effects:[e('gold',L,'medium')],text:'It failed'},text:'It worked'};},'large reward');
  bad('too much for what it costs',r=>{r.options[0]={label:'Take it',effects:[e('gold',G,'medium'),e('prestige',G,'medium')],text:'You took it'};},'too much');
  bad('a risk whose bad side is as good as its good side',r=>{r.options[0].risk={chance:0.3,effects:[e('gold',G,'medium')],text:'Nothing changed'};},'no worse');
  bad('a large reward behind a risk that costs nothing',r=>{r.options[0]={label:'Try',effects:[e('prestige',G,'large')],risk:{chance:0.5,effects:[],text:'Nothing came of it'},text:'It worked'};},'large reward');
  bad('every option costs gold',r=>{r.options[1].cost='small';},'every option costs');
  bad('an outcome that ruins the family',r=>{r.options[1].effects=[e('gold',L,'large'),e('prestige',L,'large')];},'too much away');
  bad('one option only',r=>{r.options.pop();},'options');
  bad('five options',r=>{for(let i=0;i<3;i++)r.options.push({label:'Other '+i,effects:[],text:'Nothing'});},'options');
  bad('markup in the text',r=>{r.text='Hello <b>there</b>';},'text');
  bad('a link in the text',r=>{r.text='See https://example.com for more';},'text');
  bad('a name the engine cannot fill in',r=>{r.text='You find {gold} on the road';},'text');
  bad('a script-like brace',r=>{r.options[0].label='Accept {';},'label');
  bad('a text far too long',r=>{r.text='x'.repeat(H.ai.LIMITS.text*2+5);},'text');
  bad('a risk that is almost certain',r=>{r.options[0].risk={chance:0.99,effects:[e('gold',L,'small')],text:'It failed'};},'chance');
  bad('the same effect twice',r=>{r.options[0].effects=[e('gold',G,'small'),e('gold',G,'small')];},'twice');
  bad('skill taken away',r=>{r.options[1].effects=[e('xp',L,'small')];},'skill');
  bad('too many effects',r=>{r.options[1].effects=[e('gold',L,'small'),e('prestige',G,'small'),e('health',G,'small'),e('xp',G,'small')];},'too many');
  bad('years the wrong way round',r=>{r.from=dev+10;r.to=dev;},'after the last');
  bad('a time already past',r=>{r.from=dev-200;r.to=dev-100;},'already passed');
  bad('a time too far ahead',r=>{r.from=dev+300;r.to=dev+400;},'too far');
  bad('a telephone in the Age of Empire',r=>{r.text='A telephone rings in {place}.';r.to=dev+20;},'does not exist');
  {const r=good();r.options[0].effects=[e('bond',G,'small'),e('gold',G,'small')];const v=H.ai.validate(s,[r]);
   ok(v.events.length===1&&v.events[0].options[0].effects.length===1&&v.events[0].options[0].effects[0].what==='gold','a bond effect with nobody to bond with is dropped; the rest of the story is kept');}
  bad('a person the family never met',r=>{r.person={id:4242};},'never met');
  bad('a {person} who is not defined',r=>{r.text='{person} knocks at the door.';},'does not define');
  bad('trades that do not exist',r=>{r.needs={trades:['wizard']};},'trades');
  bad('a spouse who must not exist',r=>{r.needs={spouse:false};r.text='{spouse} is worried.';},'spouse');
  { const m=fresh(H,'postwar',4);H.ai.enable(m,true);const r=good();r.text='The serf of the manor court brings news.';const v=H.ai.validate(m,[r]);ok(!v.events.length&&/earlier age/.test(v.rejected[0].why),'serfs are refused in the Post-war Age'); }
  { const r=good();r.text='A railway is planned near {place}.';r.from=dev;r.to=dev+60;const s2=fresh(H,'reason',4);H.ai.enable(s2,true);const d2=H.dy(s2);r.from=d2;r.to=d2+120;const v=H.ai.validate(s2,[r]);
    ok(v.events.length===1&&v.events[0].from===1780,'a story about a railway told in '+d2+' is kept, but only from 1780 on'); ok(!H.ai.fits(s2,v.events[0]),'and it does not fit the present year'); }
  ok(H.ai.validate(s,'no json here').rejected[0].why.indexOf('JSON')>=0,'an answer without JSON is refused');
  ok(H.ai.validate(s,'{"events": [').rejected.length===1,'broken JSON is refused');
  ok(H.ai.validate(s,'x'.repeat(H.ai.LIMITS.rawChars+1)).rejected[0].why.indexOf('too long')>=0,'an answer that is far too long is refused unread');
  ok(H.ai.validate(s,{nothing:1}).events.length===0,'an answer without a list is refused');
  { const many=[];for(let i=0;i<20;i++){const r=good();r.title='Offer number '+i;many.push(r);}const v=H.ai.validate(s,many);ok(v.events.length===H.ai.LIMITS.batch,'at most '+H.ai.LIMITS.batch+' events are read from one answer'); }
  { const v=H.ai.validate(s,[good(),good()]);ok(v.events.length===1&&/already seen/.test(v.rejected[0].why),'the same title twice in one answer is kept once'); }
  { const r=good();r.gold=5000;r.options[0].gold=5000;r.options[0].effects[0].amount=5000;r.__proto__=null;const v=H.ai.validate(s,[JSON.parse(JSON.stringify(Object.assign({},r)))]);
    ok(v.events.length===1&&!('gold' in v.events[0])&&!('gold' in v.events[0].options[0])&&!('amount' in v.events[0].options[0].effects[0]),'fields the game does not know are never copied into the save'); }
  { const r=good();r.options[0].label='Accept the offer of {name}';const v=H.ai.validate(s,[r]);ok(v.events.length===1&&v.events[0].bound===true,'a story that names the head of the house belongs to that head'); }
  { const before=JSON.stringify(s);H.ai.validate(s,[good()]);ok(JSON.stringify(s)===before,'checking an answer changes nothing in the save'); }
}
// ---------- C: the engine keeps the numbers ----------
{
  const H=load();H.ai.clock=CLOCK;const T=H.ai.TIERS;let shown=0;
  for(const sc of ['foundation','empire','industrial','global'])for(const seed of [1,2,3]){
    const s=fresh(H,sc,seed);H.ai.enable(s,true);H.ai.fromReserve(s,12);
    while(H.ai.ready(s)>=0){const t=clone(s);t.gold=100000;const ev=t.ai.q[H.ai.ready(t)],made=H.EVENTS['ai.event'].make(t);ok(made&&made.options.length===ev.options.length,'an AI event is built with its options');shown++;
      made.data.rolls.forEach((r,i)=>{const o=ev.options[i];
        if(o.cost){const R=T.gold[o.cost];ok(r.cost>=H.esc(t,R[0])&&r.cost<=H.esc(t,R[1]),sc+': a '+o.cost+' cost is '+r.cost+', inside the table');}else ok(r.cost===0,'no cost where none was asked');
        const check=(list,src)=>list.forEach((x,k)=>{const E=src[k],R=T[E.what][E.size],lo=E.what==='gold'?H.esc(t,R[0]):R[0],hi=E.what==='gold'?H.esc(t,R[1]):R[1],v=Math.abs(x.n);
          ok(x.what===E.what&&v>=lo&&v<=hi&&(x.n>0)===(E.dir===G),sc+': '+E.size+' '+E.what+' '+E.dir+' rolled '+x.n+', inside the table');});
        check(r.eff,o.effects);if(o.risk)check(r.risk.eff,o.risk.effects);});
      s.ai.q.splice(H.ai.ready(s),1);}
  }
  ok(shown>30,'many AI events were built and measured ('+shown+')');
  // bounds: a poor, frail, unknown head of house
  const s=fresh(H,'empire',7);H.ai.enable(s,true);
  const ev=good();ev.options=[{label:'Suffer',effects:[e('gold',L,'medium'),e('prestige',L,'medium'),e('health',L,'medium')],text:'It went badly'},{label:'Pay',cost:'large',effects:[],text:'You paid'}];ev.title='Hard times';
  H.ai.enqueue(s,H.ai.validate(s,[ev]).events,'test');s.gold=3;s.prestige=1;s.p.health=9;
  s.evq=['ai.event'];s.phase='year';H.advance(s);ok(s.phase==='event'&&s.event.id==='ai.event','the engine shows the queued AI event');
  ok(s.event.options[1].on===false&&/Not enough gold/.test(s.event.options[1].why),'an option the family cannot pay for is switched off');
  ok(H.chooseEvent(s,1)===false,'and cannot be chosen');const year=s.year;
  ok(H.chooseEvent(s,0)===true,'the other option can be chosen');
  ok(s.gold===0&&s.prestige===0,'gold and prestige never go below zero');ok(s.p.health>=H.ai.LIMITS.healthFloor||s.phase==='death','an AI event never takes health below '+H.ai.LIMITS.healthFloor);
  ok(s.log.some(l=>l.y===year&&/It went badly/.test(l.t)),'what happened is written in the chronicle');
  ok(s.ai.mem.facts.some(f=>/Hard times: Suffer/.test(f.t)),'and remembered');
}
// ---------- D: campaigns with the demo provider ----------
{
  async function campaign(sc,seed,years,freq){const H=load();H.ai.clock=CLOCK;const {step}=makeBot(H);const s=fresh(H,sc,seed,{history:'unique',worldSeed:seed*31+7});
    H.ai.enable(s,true);H.ai.set(s,'freq',freq||'veryhigh');const end=s.year+years;let seen=0,cont=0,fills=0,maxQ=0,err=null;
    try{for(let i=0;i<20000&&s.phase!=='end'&&s.year<end;i++){
      if(H.ai.wantsRefill(s)){const r=await H.ai.request(s);fills++;if(r.why==='busy')throw new Error('a request was left running');}
      if(s.phase==='event'&&s.event.id==='ai.event'){seen++;if(s.event.data&&s.event.data.cont)cont++;if(!H.valid(clone(s)))throw new Error('save invalid during an AI event');const why=H.checkImport(clone(s));if(why)throw new Error('a save taken during an AI event cannot be loaded: '+why);
        if(!s.event.options.some(o=>o.on!==false))throw new Error('AI event with nothing to choose');if(/[{}\[\]]/.test(s.event.title+s.event.text+s.event.options.map(o=>o.r+o.d).join('')))throw new Error('unfilled name in "'+s.event.title+'": '+s.event.text);}
      step(s);maxQ=Math.max(maxQ,s.ai.q.length);
      if(!Number.isFinite(s.gold)||!Number.isFinite(s.prestige)||!Number.isFinite(s.p.health))throw new Error('a number broke at '+s.year);}}catch(x){err=x.message;}
    return {H,s,seen,cont,fills,maxQ,err};}
  let chapters=0;
  for(const [sc,seed] of [['foundation',21],['sail',22],['reason',23],['industrial',24],['postwar',25],['global',26]]){
    const r=await campaign(sc,seed,90),a=r.s.ai,L=r.H.ai.LIMITS;
    chapters+=r.cont;ok(!r.err,sc+': 90 years with the AI very frequent, no error'+(r.err?' — '+r.err:''));ok(r.seen>=15,sc+': AI events really appeared ('+r.seen+')');
    ok(r.maxQ<=L.queue&&a.mem.facts.length<=L.facts&&a.mem.people.length<=L.people&&a.log.length<=L.log&&a.mem.recent.length<=L.recent,sc+': the AI state stays inside its limits');
    ok(JSON.stringify(a).length<40000,sc+': the AI adds little to the save ('+JSON.stringify(a).length+' characters)');
    ok(a.spent.usd===0&&a.spent.sim>0&&a.spent.calls===r.fills,sc+': the demo provider costs nothing and its estimate is recorded');
    ok(r.s.log.length>0&&r.H.valid(clone(r.s))&&!r.H.checkImport(clone(r.s)),sc+': the save is valid at the end and can be exported and loaded');
  }
  ok(chapters>=6,'stories carried on: later chapters of stories the family began really appeared in the six campaigns ('+chapters+')');
  const a=await campaign('empire',77,60),b=await campaign('empire',77,60),c=await campaign('empire',78,60);
  ok(digest(a.s)===digest(b.s),'with the AI on, the same seed still gives the same game');ok(digest(a.s)!==digest(c.s),'and another seed another game');
  const calm=await campaign('empire',77,120,'reduced');ok(calm.seen>=2&&calm.seen<a.seen,'"rare" brings fewer AI events than "very frequent" ('+calm.seen+' in 120 years against '+a.seen+' in 60)');
  // a save taken in the middle of an AI event carries on after loading
  { const H=load();H.ai.clock=CLOCK;const {step}=makeBot(H);const s=fresh(H,'empire',31);H.ai.enable(s,true);H.ai.set(s,'freq','veryhigh');H.ai.fromReserve(s,8);
    let g=0;while(!(s.phase==='event'&&s.event.id==='ai.event')&&g++<3000)step(s);ok(s.phase==='event'&&s.event.id==='ai.event','reached an AI event');
    const t=JSON.parse(Buffer.from(Buffer.from(JSON.stringify(s),'utf8').toString('base64'),'base64').toString('utf8'));ok(!H.checkImport(clone(t)),'the save code of that moment loads');
    const i=t.event.options.findIndex(o=>o.on!==false);ok(H.chooseEvent(t,i),'and the event can be answered after loading');ok(t.phase!=='event'||t.event.id!=='ai.event','the game moves on'); }
}
// ---------- E: memory, people, succession, expiry, repair ----------
{
  const H=load();H.ai.clock=CLOCK;const s=fresh(H,'empire',5);H.ai.enable(s,true);const L=H.ai.LIMITS;
  for(let i=0;i<100;i++)H.ai.remember(s,i%3?'choice':'fact','Note number '+i);
  ok(s.ai.mem.facts.length<=L.facts&&s.ai.mem.facts.filter(f=>f.k==='choice').length<=L.choices,'memory keeps its newest notes only');ok(s.ai.mem.facts[s.ai.mem.facts.length-1].t==='Note number 99','the newest note is kept');
  H.ai.set(s,'memory',false);const before=s.ai.mem.facts.length;H.ai.remember(s,'fact','Should not be kept');ok(s.ai.mem.facts.length===before,'with memory off nothing new is written');ok(H.ai.context(s).facts.length===0,'and nothing remembered is sent');H.ai.set(s,'memory',true);
  // a person, a bond, and death by time
  const ev=good();ev.title='The clockmaker';ev.person={name:'Orrin Vale',role:'clockmaker'};ev.text='{person} asks for a place at your table.';ev.options[0]={label:'Welcome {person}',effects:[e('bond',G,'medium')],text:'You welcomed {person}'};
  H.ai.enqueue(s,H.ai.validate(s,[ev]).events,'test');s.evq=['ai.event'];H.advance(s);ok(/Orrin Vale asks/.test(s.event.text)&&/Welcome Orrin Vale/.test(s.event.options[0].r),'the person is written into the story');
  H.setRng(H.seeded(1));H.chooseEvent(s,0);const p=s.ai.mem.people.find(x=>x.name==='Orrin Vale');ok(p&&p.bond===20&&p.role==='clockmaker','the family now knows the clockmaker, on good terms');
  ok(H.ai.context(s).people.some(x=>x.id===p.id),'and the AI is told so');
  const again=good();again.title='The clockmaker returns';again.person={id:p.id};again.text='{person} is back in {place}.';const v=H.ai.validate(s,[again]);ok(v.events.length===1,'a later story may bring the clockmaker back');H.ai.enqueue(s,v.events,'test');
  s.year+=L.personLife+1;s.evq=[];H.hooks.events.forEach(f=>f(s));ok(p.gone===true,'decades later the clockmaker is no longer alive');ok(!s.ai.q.some(q=>q.title==='The clockmaker returns'),'the story waiting for him is dropped');
  ok(!H.ai.context(s).people.some(x=>x.id===p.id),'the AI is no longer offered him');ok(/no longer alive/.test(H.ai.validate(s,[again]).rejected[0].why),'and a story that brings him back is refused');
  // expiry and the household's conditions
  const t=fresh(H,'empire',6);H.ai.enable(t,true);const a=good();a.title='Needs a spouse';a.needs={spouse:true};const b=good();b.title='Needs none';b.needs={spouse:false};const c=good();c.title='For nobles';c.needs={minRank:4};
  H.ai.enqueue(t,H.ai.validate(t,[a,b,c]).events,'test');t.spouse=null;ok(t.ai.q[H.ai.ready(t)].title==='Needs none','only a story whose conditions hold is shown');
  t.spouse={name:'Mirabel',sex:'f',age:20,traits:[],gen:H.randomGenome(),standing:'yeoman'};ok(t.ai.q[H.ai.ready(t)].title==='Needs a spouse','conditions follow the household');
  t.year+=L.eventLife+1;ok(H.ai.ready(t)<0&&H.ai.live(t)===0,'stories that waited too long are no longer usable');
  // succession: stories about the old head go, the rest stay
  const u=fresh(H,'empire',8);H.ai.enable(u,true);const mine=good();mine.title='About you';mine.kind='personal';const town=good();town.title='About the town';town.kind='disaster';
  H.ai.enqueue(u,H.ai.validate(u,[mine,town]).events,'test');ok(u.ai.q.length===2&&u.ai.q[0].bound&&!u.ai.q[1].bound,'personal stories are tied to the head of the house');
  H.hooks.succeed.forEach(f=>{try{f(u,{sibs:0,kind:'kid',heir:1});}catch(x){/* other modules need a full succession; only the AI hook matters here */}});ok(u.ai.q.length===1&&u.ai.q[0].title==='About the town','at a succession the personal ones are dropped');
  // repair of damaged state
  for(const junk of ['text',null,7,[],{on:true},{on:true,q:'x',mem:5,set:{freq:'always',cap:9999},spent:{usd:-4},log:{}}]){const z=fresh(H,'standard',2);z.ai=junk;let threw=false;try{H.ai.ensure(z);H.hooks.events.forEach(f=>f(z));H.ai.context(z);H.ai.budget(z);}catch(x){threw=true;}
    ok(!threw,'damaged AI state is repaired or dropped, never a crash ('+JSON.stringify(junk).slice(0,30)+')');if(z.ai)ok(z.ai.set.freq==='normal'||junk.set===undefined,'repaired settings fall back to the defaults');}
  // a save is a text anyone can edit or pass on: hostile shapes and strings inside s.ai must be dropped or made harmless
  { const z=fresh(H,'empire',15);H.ai.enable(z,true);const stocked=H.ai.fromReserve(z,4);
    z.ai.q.push({title:'x'},{title:'Bad',text:'t',from:0,to:9999,made:z.year,options:[{label:'a',text:'b',effects:[{what:'crown',dir:'gain',size:'large'}]},{label:'c',text:'d',effects:[]}]},
      {title:'Bad2',text:'t',from:0,to:9999,made:z.year,options:[{label:'a',text:'b',effects:[],risk:{chance:'often',effects:[],text:'x'}},{label:'c',text:'d',effects:[]}]},'junk',null);
    z.ai.log.push({y:'<img src=x onerror=alert(1)>',n:'<b>',src:{},why:5,t:7,in:'<i>'},'row');z.ai.mem.facts.push({y:'<i>',t:'ok note',g:'x'},{t:5},7);
    z.ai.mem.people.push({id:'1',name:'A'},{id:99,name:'Bob',role:7,bond:'9',met:'<x>'});z.ai.mem.recent.push({},'A title');z.ai.shown='<u>';z.ai.seq='7';
    let threw=false;try{H.ai.ensure(z);for(let y=0;y<30;y++){z.evq=[];H.hooks.events.forEach(f=>f(z));if(z.evq.length){z.phase='year';H.advance(z);if(z.phase==='event')H.chooseEvent(z,z.event.options.findIndex(o=>o.on!==false));}z.phase='year';z.year++;}}catch(x){threw=String(x);}
    ok(!threw,'a save with a doctored AI block plays on'+(threw?' — '+threw:''));
    ok(z.ai.q.every(H.ai.sound)&&!z.ai.q.some(q=>/^Bad|^x$/.test(q.title))&&stocked>0,'waiting stories that do not have the validator\'s shape are dropped');
    const row=z.ai.log.find(r=>r.src==='');ok(row&&row.y===0&&row.n===0&&row.why===''&&row.t===''&&row.in===0&&z.ai.log.every(r=>typeof r==='object'),'log rows are reduced to numbers and plain text');
    ok(z.ai.mem.facts.some(f=>f.t==='ok note'&&f.y===0&&f.g===1)&&z.ai.mem.facts.every(f=>typeof f.t==='string'&&typeof f.y==='number'),'notes are reduced to a year and a text');
    const bob=z.ai.mem.people.find(q=>q.id===99);ok(bob&&bob.role===''&&bob.bond===0&&bob.met===0&&!z.ai.mem.people.some(q=>q.id==='1'),'people are reduced to known fields');
    ok(typeof z.ai.shown==='number'&&typeof z.ai.seq==='number'&&z.ai.mem.recent.every(t=>typeof t==='string'),'counters are numbers again');
    const w=fresh(H,'empire',16);H.ai.enable(w,true);for(const data of [{ai:1,rolls:'nope'},{ai:1},{ai:1,rolls:[{cost:'many',eff:[{what:'gold',n:'lots'},{what:'crown',n:5}],risk:'yes'}]},{ai:1,rolls:[null]}]){
      w.phase='event';w.event={id:'ai.event',title:'T',text:'x',options:[{k:'o0',r:'A'},{k:'o1',r:'B'}],data};const g=w.gold;let bad=false;try{H.chooseEvent(w,0);}catch(x){bad=true;}
      ok(!bad&&w.phase!=='event'&&w.gold===g,'a pending AI event with damaged contents can be answered and does nothing ('+JSON.stringify(data).slice(0,40)+')');w.phase='year';w.evq=[];} }
  const old=fresh(H,'standard',3);ok(H.valid(clone(old))&&!H.checkImport(clone(old))&&!('ai' in old),'a save without any AI state (as from Beta 0.7.1) loads as before');
  ok(H.ai.forget(s)&&s.ai.q.length===0&&s.ai.mem.facts.length===0&&s.ai.mem.people.length===0&&s.ai.on,'"forget everything" clears memory and waiting stories and keeps the settings');
}
// ---------- F: spending, failure, stale answers ----------
{
  const H=load();let when=new Date('2026-12-01T10:00:00Z');const s=fresh(H,'empire',12);H.ai.clock=()=>when;H.ai.enable(s,true);H.ai.set(s,'cap',1);let calls=0;
  const answer=()=>{const list=H.ai.reserve.make(H.ai.context(s,2),2,H.r);return JSON.stringify({events:list});};
  H.ai.providers.paid={paid:true,label:'Paid test',request:()=>{calls++;return Promise.resolve({text:answer(),usage:{input:3000,output:900},usd:0.4,model:'test-model'});}};
  let r=await H.ai.request(s,{provider:'paid',n:2});ok(r.ok&&r.added===2&&r.usd===0.4,'a paid answer is stored and its cost returned');ok(H.ai.budget(s).usd===0.4&&H.ai.budget(s).left===0.6,'the cost is counted against the monthly limit');
  s.ai.q=[];await H.ai.request(s,{provider:'paid',n:2});s.ai.q=[];await H.ai.request(s,{provider:'paid',n:2});ok(calls===3&&H.ai.budget(s).usd===1.2,'three requests, three charges');
  s.ai.q=[];r=await H.ai.request(s,{provider:'paid',n:2});ok(calls===3&&r.why==='cap'&&r.added>0,'at the limit the provider is not called and reserve stories are used');ok(s.ai.log[s.ai.log.length-1].src==='reserve','the log says the reserve was used');
  when=new Date('2027-01-02T10:00:00Z');ok(H.ai.budget(s).usd===0&&H.ai.budget(s).left===1&&s.ai.spent.all===1.2,'a new month starts a new count; the lifetime total stays');
  s.ai.q=[];r=await H.ai.request(s,{provider:'paid',n:2});ok(calls===4&&r.ok,'and the provider is used again');
  // failure and nonsense
  H.ai.providers.broken={paid:true,label:'Broken',request:()=>Promise.reject(new Error('the server could not be reached'))};s.ai.q=[];r=await H.ai.request(s,{provider:'broken'});
  ok(!r.ok&&/could not be reached/.test(r.why)&&r.added>0&&s.ai.q.length>0,'when the provider fails the game carries on with reserve stories');ok(!H.ai.busy(),'and no request is left hanging');
  H.ai.providers.thrower={paid:false,label:'Thrower',request:()=>{throw new Error('boom');}};s.ai.q=[];r=await H.ai.request(s,{provider:'thrower'});ok(!r.ok&&s.ai.q.length>0&&!H.ai.busy(),'a provider that throws is handled the same way');
  H.ai.providers.babble={paid:true,label:'Babble',request:()=>Promise.resolve({text:'I am sorry, I cannot help with that.',usage:{input:500,output:20},usd:0.01})};s.ai.q=[];const spent=H.ai.budget(s).usd;r=await H.ai.request(s,{provider:'babble'});
  ok(s.ai.q.length>0&&s.ai.q.every(q=>q.src==='reserve'),'an answer with nothing usable is replaced by reserve stories');ok(Math.abs(H.ai.budget(s).usd-spent-0.01)<1e-9,'but its cost is still counted');
  H.ai.providers.greedy={paid:false,label:'Greedy',request:()=>Promise.resolve({events:[Object.assign(good(),{title:'Free money',options:[{label:'Take it',effects:[e('gold',G,'large'),e('prestige',G,'large')],text:'You took it'},{label:'Leave it',effects:[],text:'You left it'}]}),Object.assign(good(),{title:'A fair one'})]})};
  s.ai.q=[];r=await H.ai.request(s,{provider:'greedy'});ok(r.added===1&&r.rejected.length===1&&s.ai.q[0].title==='A fair one','of two proposals the greedy one is refused and the fair one kept');ok(/too much|large reward/.test(s.ai.log[s.ai.log.length-1].why),'the log records why');
  ok((await H.ai.request(s,{provider:'nobody'})).why==='no provider','an unknown provider is reported, not a crash');
  // busy and stale
  let release;H.ai.providers.slow={paid:false,label:'Slow',request:()=>new Promise(res=>{release=()=>res({text:answer()});})};s.ai.q=[];const pending=H.ai.request(s,{provider:'slow'});
  ok(H.ai.busy()&&(await H.ai.request(s,{provider:'paid'})).why==='busy'&&!H.ai.wantsRefill(s),'while one request runs no second one starts');
  const other=fresh(H,'empire',13);H.ai.clock=()=>when;H.ai.enable(other,true);const kept=s.ai;s.ai=other.ai;release();r=await pending;ok(r.why==='stale'&&kept.q.length===0&&other.ai.q.length===0,'an answer that arrives after the game was replaced is thrown away');ok(!H.ai.busy(),'and the way is free again');
  s.ai=kept;s.ai.q=[];for(let i=0;i<4;i++)await H.ai.request(s,{provider:'fake'});ok(s.ai.q.length<=H.ai.LIMITS.queue&&(await H.ai.request(s,{provider:'fake',n:H.ai.LIMITS.queue})).added<=H.ai.LIMITS.queue,'the store of waiting stories never overflows');
  H.ai.enable(s,false);ok((await H.ai.request(s)).why==='off'&&!H.ai.wantsRefill(s),'switched off, nothing is asked');
}
// ---------- G: privacy and the daily challenge ----------
{
  const H=load();H.ai.clock=CLOCK;const s=fresh(H,'modern',14);s.spouse={name:'Wilhelmina',sex:'f',age:22,traits:[],gen:H.randomGenome(),standing:'yeoman'};H.ai.enable(s,true);
  for(let i=0;i<5;i++){H.ai.fromReserve(s,6);while(H.ai.ready(s)>=0){s.evq=['ai.event'];s.phase='year';const y=s.year;H.advance(s);if(s.phase==='event')H.chooseEvent(s,s.event.options.findIndex(o=>o.on!==false));if(s.phase!=='year')break;s.year=y;}s.phase='year';}
  const sent=JSON.stringify(H.ai.context(s));ok(s.ai.mem.facts.length>3,'the family has a history with the AI ('+s.ai.mem.facts.length+' notes)');
  ok(sent.indexOf('Zebedee')<0&&sent.indexOf('Quillfeather')<0&&sent.indexOf('Wilhelmina')<0,'what is sent to a provider never holds the names the player typed (character, house) or the spouse');
  ok(sent.length<6000,'and it is short ('+sent.length+' characters)');
  ok(s.ai.mem.facts.some(f=>/\{(name|house|spouse)\}/.test(f.t)),'notes keep those names as blanks');ok(s.ai.mem.facts.every(f=>!/[{}]/.test(H.ai.recall(s,f))),'and the player reads them with the names written back in');
  const c=H.ai.context(s);ok(c.country==='Portugal'&&c.era.id&&c.head.tradeName&&Array.isArray(c.trades)&&c.trades.length>3&&c.family.spouse===true,'it holds what a story needs: country, age, trade, family');
  H.setRng(H.seeded(5));const d=H.newGame({name:'D',house:'Day',daily:'2026-12-01',seed:123});ok(H.ai.available(d)!==''&&H.ai.enable(d,true)===false&&!d.ai,'the daily challenge cannot use the AI');
  d.ai=H.ai.fresh();ok(!H.ai.active(d)&&H.EVENTS['ai.event'].make(d)===null,'even a doctored daily save gets no AI event');
}

// ---------- H: stories that continue (Heirs AI 1.0) ----------
{
  const H=load();H.ai.clock=CLOCK;const L=H.ai.LIMITS;
  const play=(s,idx)=>{s.evq=['ai.event'];s.phase='year';H.advance(s);if(s.phase!=='event')return null;const t=s.event.title;H.chooseEvent(s,idx===undefined?s.event.options.findIndex(o=>o.on!==false):idx);return t;};
  const first=()=>{const r=good();r.title='The pedlar at the gate';r.options[0].remember='{name} gave a pedlar shelter for a night';return r;};
  const next=(id,title)=>{const r=good();r.title=title||'The pedlar returns';r.text='The pedlar you once sheltered comes back to {place}.';r.continues=id;r.options[0].remember='the pedlar was repaid in kind';return r;};
  const s=fresh(H,'empire',21);H.ai.enable(s,true);s.gold=2000;
  ok(H.ai.threads(s).length===0,'a new household has no open story');
  H.ai.enqueue(s,H.ai.validate(s,[first()]).events,'test');ok(play(s,0)==='The pedlar at the gate','the first chapter is played');
  let th=H.ai.threads(s);ok(th.length===1&&th[0].c===1&&th[0].th===1&&th[0].id>0,'a choice that leaves a note opens a story');
  const sent=H.ai.context(s);ok(sent.threads.length===1&&sent.threads[0].id===th[0].id&&/pedlar/.test(sent.threads[0].note),'the open story is offered to the provider with its id');
  ok(JSON.stringify(sent).indexOf('Zebedee')<0,'and the player\'s name still never leaves the game (the note keeps {name})');
  // the validator
  const refuse=(r,why,m)=>{const v=H.ai.validate(s,[r]);ok(v.events.length===0&&v.rejected[0]&&v.rejected[0].why.indexOf(why)>=0,m+(v.rejected[0]?' — '+v.rejected[0].why:''));};
  refuse(next(9999),'does not have','a chapter of a story the family never began is refused');
  refuse(Object.assign(next(th[0].id),{continues:String(th[0].id)}),'does not have','an id that is not a number is refused');
  const two=H.ai.validate(s,[next(th[0].id,'Chapter two A'),next(th[0].id,'Chapter two B')]);ok(two.events.length===1&&/already continues/.test(two.rejected[0].why),'one story is continued once in an answer');
  const ev=H.ai.validate(s,[next(th[0].id)]).events[0];ok(ev&&ev.continues===th[0].id&&ev.bound===true,'a good chapter is accepted, names its story and belongs to this head of house');
  H.ai.enqueue(s,[ev],'test');refuse(next(th[0].id,'Chapter two C'),'already continues','and while one waits, another is refused');
  ok(H.ai.context(s,2).threads.length===0,'a story that already has a chapter waiting is not offered again');
  // timing and priority
  s.year=th[0].y;ok(H.ai.fits(s,s.ai.q[0])===false,'a chapter never appears in the year its story began');
  s.year++;ok(H.ai.fits(s,s.ai.q[0])===true,'it can appear the year after');
  const alone=good();alone.title='Something else entirely';H.ai.enqueue(s,[H.ai.validate(s,[alone]).events[0]],'test');s.ai.q.reverse();
  ok(s.ai.q[0].continues===undefined&&s.ai.q[H.ai.ready(s)].continues===th[0].id,'a chapter is told before a story that stands alone');
  // chapter two closes chapter one and opens the next; the third chapter is the last
  ok(play(s,0)==='The pedlar returns','chapter two is played');
  const t2=H.ai.threads(s);ok(t2.length===1&&t2[0].c===2&&t2[0].id!==th[0].id,'the story moves on: the old note is closed and a new one is open');
  ok(s.ai.mem.facts.filter(f=>f.id===th[0].id)[0].th===0,'the old note is no longer open');
  s.year++;H.ai.enqueue(s,H.ai.validate(s,[next(t2[0].id,'The pedlar at the fair')]).events,'test');
  ok(play(s,0)==='The pedlar at the fair','chapter three is played');ok(H.ai.threads(s).length===0,'after three chapters the story is over');
  refuse(next(t2[0].id,'A fourth chapter'),'does not have','a closed story cannot be continued');
  // a choice that goes badly does not open a new chapter
  const bad=good();bad.title='A risky favour';bad.options[0]={label:'Try',cost:'small',effects:[e('prestige',G,'small')],risk:{chance:0.5,effects:[e('prestige',L,'small')],text:'It failed'},text:'It worked',remember:'the favour was granted'};
  H.ai.enqueue(s,H.ai.validate(s,[bad]).events,'test');H.setRng(()=>0);play(s,0);H.setRng(H.seeded(3));
  ok(H.ai.threads(s).length===0,'a choice that went badly leaves no story open');
  // memory off, ageing, succession, old saves
  const m=fresh(H,'empire',22);H.ai.enable(m,true);m.gold=2000;H.ai.set(m,'memory',false);H.ai.enqueue(m,H.ai.validate(m,[first()]).events,'test');play(m,0);
  ok(H.ai.threads(m).length===0&&H.ai.context(m).threads.length===0,'with memory switched off no story is kept open');
  const o=fresh(H,'empire',23);H.ai.enable(o,true);o.gold=2000;H.ai.enqueue(o,H.ai.validate(o,[first()]).events,'test');play(o,0);const id=H.ai.threads(o)[0].id;o.year++;
  H.ai.enqueue(o,H.ai.validate(o,[next(id)]).events,'test');ok(o.ai.q.length===1,'a chapter waits for its story');
  const y0=o.year;o.year+=L.threadLife+2;H.hooks.events.forEach(f=>f(o));
  ok(H.ai.threads(o).length===0&&o.ai.q.length===0,'a story left open for '+L.threadLife+' years closes, and the chapter waiting for it is dropped');o.year=y0;
  const g=fresh(H,'empire',24);H.ai.enable(g,true);g.gold=2000;H.ai.enqueue(g,H.ai.validate(g,[first()]).events,'test');play(g,0);g.year++;
  H.ai.enqueue(g,H.ai.validate(g,[next(H.ai.threads(g)[0].id)]).events,'test');H.hooks.succeed.forEach(f=>f(g));
  ok(g.ai.q.length===0,'when the head of the house changes, a chapter about the old head is dropped');
  const d=fresh(H,'empire',25);H.ai.enable(d,true);H.ai.enqueue(d,H.ai.validate(d,[first()]).events,'test');d.gold=2000;play(d,0);d.year++;
  H.ai.enqueue(d,H.ai.validate(d,[next(H.ai.threads(d)[0].id)]).events,'test');
  const z=clone(d);z.ai.q[0].continues='7';z.ai.mem.facts.push({y:1,g:1,k:'fact',t:'doctored',id:-5,th:1,c:99},{y:1,g:1,k:'fact',t:'doctored too',id:'x',th:1},{y:1,g:z.gen,k:'fact',t:'big',id:z.ai.seq+50,th:1,c:99});H.ai.ensure(z);
  ok(z.ai.q.length===0,'a waiting chapter with a doctored story id is removed when the save is read');
  ok(z.ai.mem.facts.every(f=>f.id===undefined||(f.id>0&&f.id%1===0&&f.c>=1&&f.c<=L.chapters)),'doctored note ids are cleaned');ok(z.ai.seq>z.ai.mem.facts.reduce((m,f)=>Math.max(m,f.id||0),0),'and new ids never collide with old ones');
  const old=clone(d);old.ai.mem.facts.forEach(f=>{delete f.id;delete f.th;delete f.c;});old.ai.q=[];H.ai.ensure(old);
  ok(H.ai.threads(old).length===0&&!H.checkImport(clone(old)),'a save from before stories could continue loads, with no story open');
  // a queue full of stories that do not suit the household now must not stop the game asking for more
  const q=fresh(H,'empire',28);H.ai.enable(q,true);const dq=H.dy(q);
  for(let i=0;i<L.queue;i++){const r=good();r.title='Far off story '+i;r.from=dq+40;r.to=dq+70;H.ai.enqueue(q,H.ai.validate(q,[r]).events,'test');}
  ok(q.ai.q.length===L.queue&&H.ai.live(q)===0&&H.ai.wantsRefill(q),'twelve stories that wait for a later year do not count as ready, and more are wanted');
  const rr=await H.ai.request(q);ok(rr.ok&&rr.added>0&&H.ai.live(q)>0&&q.ai.q.length<=L.queue,'the oldest of them make room and a new batch arrives ('+rr.added+' stories)');
  // an event made for one age cannot appear in another
  const early=good();early.title='The lord\'s serfs';early.text='The serfs of {place} ask House {house} for help.';early.from=1400;early.to=2200;
  const es=fresh(H,'empire',26);H.ai.enable(es,true);const ve=H.ai.validate(es,[early]).events;ok(ve.length===1&&ve[0].to===1799,'a story about serfs is limited to the ages that had them');
  const late=fresh(H,'modern',27);H.ai.enable(late,true);const e2=clone(ve[0]);e2.made=late.year;ok(H.ai.fits(late,e2)===false&&H.ai.usable(late,e2)===false,'and is never shown in the modern age, even from a save that carries it');
}

// ---------- I: living characters (Heirs AI 2.0) ----------
{
  const H=load();H.ai.clock=CLOCK;const LM=H.ai.LIMITS;
  const show=(s,ev,idx)=>{const v=H.ai.validate(s,[ev]);if(!v.events.length)return v.rejected[0].why;H.ai.enqueue(s,v.events,'test');s.evq=['ai.event'];s.phase='year';H.advance(s);if(s.phase!=='event')return 'not shown';const ev2=s.event;H.chooseEvent(s,idx||0);return ev2;};
  const notary=()=>({title:'The notary at the door',text:'{person} offers to draw up papers for {name}.',kind:'encounter',
    person:{name:'Rui Paz',role:'notary',traits:['shrewd','greedy'],wants:'a seat on the town council',secret:'he forged a will',rank:1},
    options:[{label:'Promise him your support',effects:[e('bond',G,'small')],text:'He smiled',promise:{text:'support Rui for the council',by:'you',years:3}},{label:'Decline',effects:[],text:'He shrugged'}]});
  const s=fresh(H,'empire',31);H.ai.enable(s,true);s.gold=2000;
  // personality, wishes, secrets, kin
  const shown=show(s,notary());ok(typeof shown==='object'&&shown.options[0].d.indexOf('You promise: support Rui for the council (within 3 years)')>=0,'a promise is shown to the player before choosing');
  const rui=s.ai.mem.people[0];ok(rui.name==='Rui Paz'&&rui.traits.join()==='shrewd,greedy'&&rui.wants==='a seat on the town council'&&rui.secret.t==='he forged a will'&&rui.secret.known===false&&rui.rank===1,'a new person keeps a nature, a wish, a hidden secret and a standing');
  ok(rui.notes.length===1&&/Promise him your support/.test(rui.notes[0].t),'the person remembers what happened between you');
  const pr=H.ai.promises(s);ok(pr.length===1&&pr[0].by==='you'&&pr[0].p===rui.id&&pr[0].due===s.ai.mem.promises[0].y+3,'the promise is stored with whom, by whom and by when');
  const c=H.ai.context(s,2),cp=c.people[0];
  ok(cp.traits.join()==='shrewd,greedy'&&cp.wants&&cp.secret==='he forged a will'&&cp.known===false&&cp.notes.length===1&&c.promises.length===1&&c.promises[0].person===rui.id,'the provider is told the person\'s nature, memories, secret (marked unknown) and the open promise');
  ok(JSON.stringify(c).indexOf('Zebedee')<0&&JSON.stringify(c).indexOf('Quillfeather')<0,'and still never the names the player typed');
  const sis=notary();sis.title='The notary\'s sister';sis.person={name:'Ana Paz',role:'seamstress',traits:['kind'],kin:{id:rui.id,rel:'sibling'}};delete sis.options[0].promise;
  ok(typeof show(s,sis,1)==='object'&&s.ai.mem.people[1].kin.id===rui.id&&s.ai.mem.people[1].kin.rel==='sibling','a new person can be tied to someone the family knows');
  // the validator
  const refuse=(r,why,m)=>{const v=H.ai.validate(s,[r]);ok(v.events.length===0&&v.rejected[0]&&v.rejected[0].why.indexOf(why)>=0,m+(v.rejected[0]?' — '+v.rejected[0].why:' — accepted'));};
  const base=()=>{const r=notary();r.title='Another visit';r.person={id:rui.id};delete r.options[0].promise;return r;};
  refuse(Object.assign(notary(),{title:'X1',person:{name:'Bo',role:'x',traits:['telepathic']}}),'traits the game does not know','an unknown trait is refused');
  refuse(Object.assign(notary(),{title:'X2',person:{name:'Bo',role:'x',kin:{id:9999,rel:'sibling'}}}),'never met','kin with a stranger is refused');
  refuse(Object.assign(notary(),{title:'X3',person:{name:'Bo',role:'x',kin:{id:rui.id,rel:'clone'}}}),'kind of tie','an unknown kind of kinship is refused');
  const np=base();np.person=undefined;np.text='A visitor.';np.options[0].promise={text:'pay',by:'you',years:2};refuse(np,'promise needs a person','a promise with nobody to make it to is refused');
  const bp=base();bp.options[0].promise={text:'pay',by:'everyone'};refuse(bp,'"you" or "them"','a promise must be made by one side');
  const kp=base();kp.options[0].keeps=9999;refuse(kp,'does not have','settling a promise that does not exist is refused');
  const rv=base();rv.options[0].reveal=true;ok(H.ai.validate(s,[rv]).events.length===1,'a secret the family does not know can be revealed');
  const rv2=base();rv2.person={id:s.ai.mem.people[1].id};rv2.options[0].reveal=true;refuse(rv2,'secret nobody keeps','revealing a secret that does not exist is refused');
  // status and feelings
  rui.rank=4;const big=base();big.options[0]={label:'Ask for his help',cost:'small',effects:[e('gold',G,'large')],text:'He helped'};refuse(big,'far above','a person far above the family grants no large gain');rui.rank=1;
  rui.bond=-50;const fav=base();fav.options[0]={label:'Ask kindly',effects:[e('prestige',G,'small')],text:'He agreed'};refuse(fav,'grudge','someone who bears a grudge grants nothing for free');
  const paid=base();paid.options[0]={label:'Pay him',cost:'small',effects:[e('prestige',G,'small')],text:'He agreed'};ok(H.ai.validate(s,[paid]).events.length===1,'but a paid exchange is still possible');rui.bond=10;
  // conversations
  ok(H.ai.canTalk(s,rui.id,'news')==='','the head of the house can talk to a person the family knows');
  ok(/holds nothing/.test(H.ai.canTalk(s,rui.id,'mend'))&&/owes your family no promise/.test(H.ai.canTalk(s,rui.id,'remind')),'topics that make no sense are not offered');
  const y=s.year,acts=s.acts;let r=await H.ai.talk(s,rui.id,'deal');
  ok(r.ok&&s.phase==='event'&&s.event.id==='ai.event'&&s.event.act===true&&s.event.data.talk==='deal'&&s.event.data.person===rui.id,'a conversation is shown at once, as a deed of the year, with that person');
  ok(s.acts===acts-1,'it uses one of the year\'s actions');
  H.chooseEvent(s,0);ok(s.phase==='year'&&s.year===y,'answering it does not end the year');
  ok(/already spoken/.test(H.ai.canTalk(s,rui.id,'news')),'one conversation with the same person a year');
  const dealBad={title:'A deal',text:'{person} names a price.',kind:'encounter',person:{id:rui.id},options:[{label:'Take it',effects:[e('gold',G,'small')],text:'ok'},{label:'Leave',effects:[],text:'no'}]};
  let v=H.ai.validate(s,[dealBad],{id:rui.id,topic:'deal'});ok(!v.events.length&&/given in return/.test(v.rejected[0].why),'a bargain where nothing is given in return is refused');
  v=H.ai.validate(s,[Object.assign({},dealBad,{person:{id:s.ai.mem.people[1].id}})],{id:rui.id,topic:'deal'});ok(!v.events.length&&/person spoken to/.test(v.rejected[0].why),'a conversation must be with the person spoken to');
  // a paid model that breaks the rules: the demo tells the conversation instead
  H.ai.providers.badtalk={paid:true,request:()=>Promise.resolve({text:JSON.stringify({events:[dealBad]}),usage:{input:100,output:50},usd:0.0001})};
  s.year++;s.acts=2;r=await H.ai.talk(s,rui.id,'deal',{provider:'badtalk'});ok(r.ok&&r.src==='reserve'&&s.ai.spent.usd>0,'when the model\'s conversation breaks the rules the demo tells it, and the cost is still counted');H.chooseEvent(s,0);
  H.ai.providers.down={paid:true,request:()=>Promise.reject(new Error('offline'))};
  s.year++;s.acts=2;r=await H.ai.talk(s,rui.id,'news',{provider:'down'});ok(r.ok&&r.src==='reserve','when the server is down the demo tells it');H.chooseEvent(s,0);
  ok(s.ai.log.some(l=>/conversation: offline/.test(l.why)),'and the failure is in the request log');
  // promises kept and broken
  s.year++;s.acts=2;const keep={title:'Rui stands for the council',text:'{person} asks for the support you promised.',kind:'politics',person:{id:rui.id},options:[{label:'Speak for him',keeps:pr[0].id,effects:[e('prestige',L,'small')],text:'You spoke for him'},{label:'Stay silent',effects:[],text:'You said nothing'}]};
  const b0=rui.bond;show(s,keep,0);ok(s.ai.mem.promises[0].st==='kept'&&rui.bond===b0+10&&s.log.some(l=>/kept your word to Rui Paz/.test(l.t)),'a promise kept is settled and earns trust');
  const t=fresh(H,'empire',32);H.ai.enable(t,true);t.gold=2000;show(t,notary());const tr=t.ai.mem.people[0];const b1=tr.bond;
  t.year+=2;H.hooks.events.forEach(f=>f(t));ok(H.ai.promises(t).length===1,'a promise is not broken before its year');
  t.year+=3;H.hooks.events.forEach(f=>f(t));ok(t.ai.mem.promises[0].st==='broken'&&tr.bond===b1-20&&t.log.some(l=>/did not keep your word/.test(l.t))&&tr.notes.some(n=>/broke its word/.test(n.t)),'a promise not kept in time is broken: the person loses trust and remembers it');
  const th={title:'A loan',text:'{person} borrows a little.',kind:'trade',person:{id:tr.id},options:[{label:'Lend it',cost:'small',effects:[],text:'You lent it',promise:{text:'repay the loan',by:'them',years:2}},{label:'Refuse',effects:[],text:'You refused'}]};
  t.year++;t.acts=2;show(t,th,0);ok(H.ai.canTalk(t,tr.id,'remind')==='','a person who owes the family a promise can be reminded of it');
  r=await H.ai.talk(t,tr.id,'remind');ok(r.ok&&s.event!==t.event&&t.event.options.some((o,i)=>t.event.data.rolls[i].keeps),'the reminder lets the family settle it');H.chooseEvent(t,1);ok(H.ai.promises(t).length===0,'and settling it closes the promise');
  // dead characters
  const g=fresh(H,'empire',33);H.ai.enable(g,true);g.gold=2000;show(g,notary());const gp=g.ai.mem.people[0];g.year+=LM.personLife+1;H.hooks.events.forEach(f=>f(g));
  ok(gp.gone&&/no longer alive/.test(H.ai.canTalk(g,gp.id,'news')),'nobody talks to a person who is no longer alive');
  ok(!H.ai.context(g,2).people.length&&!H.ai.context(g,2).promises.length,'the dead are not offered to the provider, nor their promises');
  ok(g.ai.mem.promises[0].st==='void','a promise to the dead no longer matters');
  const back=base();back.person={id:gp.id};const vg=H.ai.validate(g,[back]);ok(!vg.events.length&&/no longer alive/.test(vg.rejected[0].why),'a dead person cannot be brought back');
  const kin2=notary();kin2.title='A cousin';kin2.person={name:'Zé',role:'x',kin:{id:gp.id,rel:'cousin'}};const vk=H.ai.validate(g,[kin2]);ok(!vk.events.length&&/no longer alive/.test(vk.rejected[0].why),'nor tied to a new person');
  // era limits in conversation
  const era={title:'News by telephone',text:'{person} rings you on the telephone.',kind:'encounter',person:{id:rui.id},options:[{label:'Listen',effects:[],text:'ok'},{label:'Hang up',effects:[],text:'no'}]};
  v=H.ai.validate(s,[era],{id:rui.id,topic:'news'});ok(!v.events.length&&/age|own years/.test(v.rejected[0].why),'a conversation that speaks of a telephone in 1500 is refused');
  // saves
  const z=clone(s);z.ai.mem.people[0].traits=['x','kind','kind',7];z.ai.mem.people[0].secret='bare';z.ai.mem.people[0].kin={id:'1',rel:'x'};z.ai.mem.promises.push({id:'q'},{id:500,p:rui.id,t:'x',st:'weird',by:'?'});z.ai.talk='nonsense';H.ai.ensure(z);
  const zp=z.ai.mem.people[0];ok(zp.traits.join()==='kind'&&zp.secret===undefined&&zp.kin===undefined,'doctored characters are cleaned when the save is read');
  ok(z.ai.mem.promises.every(r=>typeof r.id==='number')&&z.ai.mem.promises.slice(-1)[0].st==='void'&&z.ai.seq>500&&Array.isArray(z.ai.talk.ids),'doctored promises are cleaned and new ids never collide');
  const old=clone(s);old.ai.mem.people.forEach(p=>{delete p.traits;delete p.wants;delete p.secret;delete p.rank;delete p.kin;delete p.notes;});delete old.ai.mem.promises;delete old.ai.talk;H.ai.ensure(old);
  ok(Array.isArray(old.ai.mem.promises)&&old.ai.talk.y===0&&!H.checkImport(clone(old)),'a save from before characters loads');
  const upg=base();upg.title='Getting to know Rui';upg.person={id:old.ai.mem.people[0].id,traits:['pious']};show(old,upg,1);ok(old.ai.mem.people[0].traits.join()==='pious','a character from an older save is given a nature once');
  ok(H.valid(clone(s))&&!H.checkImport(clone(s)),'the save is valid with characters, promises and a conversation history');
}
console.log(n+' assertions passed (AI off = same game; validator; engine-owned numbers; six demo campaigns; memory; spending; privacy; stories that continue; living characters)');
})().catch(x=>{console.error(x);process.exit(1);});
