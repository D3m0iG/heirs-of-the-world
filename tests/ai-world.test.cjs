'use strict';
// Living World (Heirs AI 4.0, Beta 0.12.0). Dependency-free: node tests/ai-world.test.cjs
//  A  with the AI off nothing of the Living World exists or runs
//  B  world facts come from the engine's own records, without the names the player typed
//  C  what is waiting to be written: annals every 25 years, a life at each death, with the family as the engine counts it
//  D  the last guard: years, age, this world's technology, family names and numbers, amounts, markup; rival houses' natures
//  E  the demo writer passes the same checks in every age, in recorded worlds and worlds of their own
//  F  memory across generations: unfinished stories pass to the heir (two at most, for one generation)
//  G  technology by world: an AI event waits until this world has discovered what it speaks of; a wish is refused
//  H  hostile or failing providers: the demo writes instead, and the chronicle has no gap
//  I  four centuries with the AI on: no error, the save stays small, speed does not degrade
//  J  what every request now carries (the world now, inventions, past lives, rival houses), and privacy
//  K  time, prepared for Living Time: dates on memory, durations on events, and AI features that ask one time layer instead of counting the two turns a year
const assert=require('node:assert'),crypto=require('node:crypto');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const clone=o=>JSON.parse(JSON.stringify(o));
const digest=s=>crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0,16);
const CLOCK=()=>new Date('2026-12-01T10:00:00Z');
const GEO=H=>H.geo.create('PT','pt-sacavem');
function fresh(H,scenario,seed,extra){H.setRng(H.seeded(seed));if(H.ai)H.ai.clock=CLOCK;return H.newGame(Object.assign({name:'Zebedee',house:'Quillfeather',origin:'craftsman',scenario,geography:GEO(H),history:'recorded'},extra||{}));}
function on(H,sc,seed,extra){const s=fresh(H,sc,seed,extra);H.ai.enable(s,true);return s;}
/* plays until the year (or the generation) moves on, writing what waits with the given provider */
async function play(H,s,years,opts){opts=opts||{};const {step}=makeBot(H);const end=s.year+years;let wrote=[];
  for(let i=0;i<20000&&s.phase!=='end'&&s.year<end;i++){step(s);if(opts.events&&H.ai.wantsRefill(s))await H.ai.request(s,{provider:'fake'});
    if(opts.write!==false)while(H.ai.world.wantsWriting(s))wrote.push(await H.ai.world.write(s,{provider:opts.provider||'fake'}));}
  return wrote;}
const annals=(over)=>Object.assign({title:'Years of change',text:'Between the years of this entry the world around House {house} changed slowly, and {place} watched.',summary:'The world changed slowly.'},over||{});

(async()=>{

// ---------- A: AI off ----------
{
  const H=load(),s=fresh(H,'empire',1);await play(H,s,60,{write:false});
  ok(!('ai' in s),'a game without the AI has no Living World state after 60 years');
  const s2=on(H,'empire',2);ok(!('world' in s2.ai),'the state is created only once a year passes with the AI on');
  H.ai.enable(s2,false);await play(H,s2,40,{write:false});ok(!('world' in s2.ai),'with the AI switched off, nothing of it runs');
  ok(H.ai.world&&typeof H.ai.world.write==='function'&&typeof H.ai.techCheck==='function','the Living World is loaded with the AI files (section A of ai-director.test.cjs compares the game with and without them)');
}

// ---------- B: facts ----------
{
  const H=load(),s=on(H,'industrial',3);await play(H,s,80,{write:false});
  const f=H.ai.world.facts(s,s.year-80,s.year);ok(f.length>0&&f.length<=H.ai.world.LIMITS.facts,'world facts are found in the engine\'s records ('+f.length+')');
  ok(f.every(t=>/^In \d{4}/.test(t)),'each fact is a plain sentence with its year');
  const years=f.map(t=>Number(/\d{4}/.exec(t)[0]));ok(years.every((y,i)=>i===0||y>=years[i-1]),'facts are in order of years');
  const all=JSON.stringify(f)+JSON.stringify(H.ai.world.familyFacts(s,s.year-80,s.year));
  const family=[s.p.name,s.house].concat(s.ancestors.map(a=>a.name)).concat(s.spouse?[s.spouse.name]:[]).concat(s.kids.map(k=>k.name)).filter(x=>x&&x.length>2);
  ok(family.every(nm=>all.indexOf(nm)<0),'no name of the family appears in the facts sent to a provider');
  ok(digest(H.ai.world.facts(s,s.year-80,s.year))===digest(f),'the same game gives the same facts');
  const t=H.ai.world.facts(s,1400,1900).join(' ');ok(/learned of/.test(t),'inventions of this world are among the facts');
}

// ---------- C: what waits to be written ----------
{
  const H=load(),s=on(H,'empire',4);const start=s.year;await play(H,s,26,{write:false});
  const w=s.ai.world;ok(w.last!==null,'the chronicle starts counting in the first year with the AI on');
  const an=w.jobs.find(j=>j.k==='annals');ok(an&&an.to-an.from+1>=H.ai.world.LIMITS.annalYears-1&&an.to<=s.year,'after 25 years an entry of the annals waits ('+(an&&an.from)+'-'+(an&&an.to)+')');
  await play(H,s,200,{write:false});ok(w.jobs.length<=H.ai.world.LIMITS.jobs,'never more than four entries wait (old annals give way)');
  ok(w.jobs.some(j=>j.k==='life'),'a life waits after a head of the house died');
  const L=w.jobs.filter(j=>j.k==='life').pop().d;
  ok(L.died>=L.born&&L.age===L.died-L.born||Math.abs(L.age-(L.died-L.born))<=1,'the life has the engine\'s years and age');
  ok(L.children===L.sons+L.daughters,'children are counted as sons and daughters');
  ok(['son','daughter','grandson','granddaughter','heir','heiress'].indexOf(L.heir)>=0,'the heir is named by relation, never by name');
  ok(L.g===s.ancestors.length||L.g<s.gen,'the life belongs to a past generation');
}

// ---------- D: the last guard ----------
{
  const H=load(),V=H.ai.world,s=on(H,'industrial',5);await play(H,s,30,{write:false});
  const job={k:'annals',from:s.year-25,to:s.year,facts:['In '+(s.year-10)+' the world learned of something.']};
  const life={k:'life',d:{g:1,born:s.year-60,died:s.year-2,age:58,trade:'Smith',rank:'Freeman',spouse:true,children:3,sons:2,daughters:1,grandchildren:0,heir:'son',notes:[],people:[],works:[],kept:0,broken:0}};
  ok(V.validate(s,annals(),job).entry,'a plain entry of the annals is accepted');
  ok(V.validate(s,'```json\n'+JSON.stringify(annals())+'\n```',job).entry,'an answer in a code fence is read');
  ok(V.validate(s,{chronicle:annals()},job).entry,'an answer wrapped in {chronicle:…} is read');
  ok(V.validate(s,'{"title":"Years","text":"The years passed in {place}.\n\nThen more years.","summary":"Years."}',job).entry,'a text with real line breaks inside (seen from the real model) is read');
  ok(V.validate(s,{title:'The life of {name}',text:'{name} was a smith in {place}, married, with three children: two sons and one daughter. {heir} took over.',summary:'{name} kept the forge.'},life).entry,'a life that counts the family right is accepted');
  const bad=(name,raw,j,why)=>{const r=V.validate(s,raw,j);ok(!r.entry,'must refuse: '+name);ok(r.why&&r.why.indexOf(why)>=0,name+': for the right reason (got "'+r.why+'")');};
  bad('no title',annals({title:''}),job,'title');bad('no text',annals({text:undefined}),job,'text');
  bad('markup',annals({text:'The <b>years</b> passed.'}),job,'text');bad('a link',annals({text:'See www.example.com for more.'}),job,'text');
  bad('a brace the engine cannot fill',annals({text:'House {rival} rose.'}),job,'text');
  bad('a year that has not come',annals({text:'In '+(s.year+5)+' a great fair was held.'}),job,'not come yet');
  bad('a year far before the period',annals({text:'Since the year 1050 the house has stood.'}),job,'outside its period');
  ok(V.validate(s,annals({text:'The monarchy had ruled since 1050, and still did.'}),Object.assign({since:1050},job)).entry,'the year the regime began (sent with the request) may be named (seen from the real model)');
  bad('something from a later age',annals({text:'Many people bought a television.'}),job,'does not exist yet');
  const s2=clone(s);delete s2.technology.discovered.rail;bad('an invention this world has not made',annals({text:'A railway reached {place}.'}),Object.assign({},job),'not discovered');
  ok(!V.validate(s2,annals({text:'A railway reached {place}.'}),job).entry,'(checked in the world without railways)');
  ok(V.validate(s,annals({text:'A railway reached {place}.'}),job).entry||!s.technology.discovered.rail,'and accepted where this world has railways');
  bad('a family member given a name',{title:'The life of {name}',text:'{name} raised his son Pedro to the trade.'},life,'did not name');
  bad('a daughter given a name',{title:'The life of {name}',text:'{name} left the house to the eldest daughter, Maria.'},life,'did not name');
  bad('the family miscounted',{title:'The life of {name}',text:'{name} raised four children in {place}.'},life,'counts the family wrongly');
  bad('the sons miscounted',{title:'The life of {name}',text:'{name} had three sons.'},life,'counts the family wrongly');
  const nos=clone(life);nos.d.spouse=false;bad('a spouse who did not exist',{title:'The life of {name}',text:'{name} married {spouse} young.'},nos,'spouse');
  bad('amounts of gold',annals({text:'The house earned 500 gold in those years.'}),job,'amounts');
  bad('a year after the death, in a life',{title:'The life of {name}',text:'{name} was mourned in '+(s.year+1)+'.'},life,'not come yet');
  ok(V.validate(s,{title:'The life of {name}',text:'{name} met the widow Marta, a pedlar, at the fair.'},life).entry,'people outside the family may be named as given');
  const nosum=V.validate(s,annals({summary:undefined}),job);ok(nosum.entry&&nosum.entry.sum.length>5&&nosum.entry.sum.length<=161,'a missing summary is taken from the first sentence');
  // rival houses
  const r0=s.rivals[0].name,hv=V.validate(s,annals({houses:[{name:r0,traits:['proud','bogus'],aim:'to rule the market'},{name:'House Nobody',traits:['kind'],aim:'x'},{name:s.rivals[1]?s.rivals[1].name:r0,traits:['bogus'],aim:'to win'},{name:r0,traits:['kind'],aim:'<b>bad</b>'}]}),job);
  ok(hv.entry&&hv.houses.length===1&&hv.houses[0].name===r0&&hv.houses[0].traits.join()==='proud','only rival houses that exist, with known traits and a clean aim, are kept');
  const before=digest(s);V.validate(s,annals(),job);ok(digest(s)===before,'checking a text changes nothing');
}

// ---------- E: the demo writer in every age ----------
{
  let entries=0,fallbacks=0;
  for(const [sc,seed,hist] of [['foundation',1,'recorded'],['foundation',2,'unique'],['empire',3,'recorded'],['industrial',4,'unique'],['modern',5,'recorded'],['global',6,'recorded']]){
    const H=load(),s=on(H,sc,seed,{history:hist,worldSeed:seed*977});const wrote=await play(H,s,120,{events:true});
    entries+=wrote.filter(r=>r.ok).length;fallbacks+=wrote.filter(r=>!r.ok||r.src!=='fake').length;
    ok(wrote.every(r=>r.ok&&r.src==='fake'),sc+' ('+hist+'): every text of the demo passes the checks ('+wrote.length+' written)'+(wrote.find(r=>!r.ok||r.src!=='fake')?' — '+JSON.stringify(wrote.find(r=>!r.ok||r.src!=='fake')):''));
    const w=s.ai.world;ok(w.annals.length>=3&&w.lives.length>=1,sc+': annals and lives were written ('+w.annals.length+' and '+w.lives.length+')');
    const r=H.ai.world.read(s,w.lives[w.lives.length-1],true);ok(r.t.indexOf('{')<0&&r.x.indexOf('{')<0,sc+': names are filled in for the player');
    const dead=s.ancestors[w.lives[w.lives.length-1].g-1];ok(dead&&r.t.indexOf(dead.name)>=0,sc+': a life carries the name of the head it is about');
  }
  ok(entries>30&&fallbacks===0,'the demo wrote '+entries+' entries in six games without a refusal');
}

// ---------- F: memory across generations ----------
{
  const H=load(),s=on(H,'empire',7);const a=s.ai;await play(H,s,30,{write:false});
  const die=()=>{const {step}=makeBot(H);H.setRng(H.seeded(3));s.p.health=1;s.p.age=95;const gen=s.gen;let g=0;while(s.gen===gen&&s.phase!=='end'&&g++<300)step(s);return s.gen===gen+1;};
  ok(s.kids.length>0,'(the family has children: '+s.kids.length+')');
  ['first','second','third'].forEach(w=>H.ai.remember(s,'fact','{name} promised the '+w+' pedlar a favour',1));
  const ids=H.ai.threads(s).map(f=>f.id);ok(ids.length===3,'three stories are open');
  const gen=s.gen;ok(die(),'the head of the house died');
  const open=H.ai.threads(s);ok(open.length===2&&open.every(f=>f.leg===1),'the two newest unfinished stories pass to the heir');
  ok(open.map(f=>f.id).join()===ids.slice(1).join(),'they are the two newest');
  const c=H.ai.context(s,2);ok(c.threads.length===2&&c.threads.every(t=>t.inherited&&t.note.indexOf('{name}')<0&&/late head/.test(t.note)),'the provider is told they are inherited, and who began them');
  const ev={title:'The pedlar returns',text:'The pedlar your forebear promised a favour comes to {place} asking for it.',kind:'encounter',continues:open[1].id,
    options:[{label:'Honour the promise',cost:'small',effects:[{what:'prestige',dir:'gain',size:'small'}],text:'You honoured it'},{label:'Refuse',effects:[],text:'You refused'}]};
  const v=H.ai.validate(s,[ev]);ok(v.events.length===1,'a new chapter may carry an inherited story on'+(v.rejected[0]?' — '+v.rejected[0].why:''));
  H.ai.enqueue(s,v.events,'fake');s.year++;const built=H.EVENTS['ai.event'].make(s);ok(built&&built.data.cont===open[1].id,'and it is told to the heir');
  H.EVENTS['ai.event'].resolve(s,0,built.data);ok(!H.ai.threads(s).some(f=>f.id===open[1].id),'telling it moves the story on');
  ok(s.ai.mem.facts.some(f=>f.g===s.gen&&/became head/.test(f.t)),'the heir\'s own memory goes on');
  await play(H,s,30,{write:false});ok(die(),'the next head died too');
  ok(!H.ai.threads(s).some(f=>f.id===open[0].id),'an inherited story does not pass on a second time');
  const save=clone(s);delete save.ai.world;ok(H.ai.ensure(save)&&H.ai.world.state(save),'a save from 0.11 (no world) loads');
}

// ---------- G: technology by world ----------
{
  const H=load(),s=on(H,'industrial',8);delete s.technology.discovered.rail;
  const ev={title:'The new line',text:'Surveyors in {place} talk of a railway that will pass your door.',kind:'work',options:[{label:'Sell them land',effects:[{what:'gold',dir:'gain',size:'small'}],text:'You sold'},{label:'Refuse',effects:[],text:'You refused'}]};
  const v=H.ai.validate(s,[ev]);ok(v.events.length===1&&v.events[0].needs&&v.events[0].needs.tech.indexOf('rail')>=0,'an AI event that speaks of railways is kept, waiting for railways');
  H.ai.enqueue(s,v.events,'fake');ok(!H.ai.fits(s,s.ai.q[0]),'it does not appear while this world has none');
  s.technology.discovered.rail=s.year;ok(H.ai.fits(s,s.ai.q[0]),'it may appear once this world has them');
  const s2=on(H,'industrial',9,undefined);s2.gold=9000;s2.rank=3;delete s2.technology.discovered.rail;
  const pv=H.ai.will.validate(s2,{verdict:'project',reply:'A worthy aim.',project:{title:'A railway company in {place}',goal:'Lay rails.',kind:'venture',size:'medium',risk:'medium',stages:[{name:'One',text:''},{name:'Two',text:''},{name:'Three',text:''},{name:'Four',text:''}],result:'A line.'}});
  ok(!pv.offer&&/not discovered/.test(pv.why),'a wish for a railway company in a world without railways is refused ('+pv.why+')');
  const ctx=H.ai.context(s2,1);ctx.wish={text:'start a railway company'};ctx.actions=H.ai.will.actionList(s2);const o=H.ai.will.validate(s2,H.ai.will.interpret(ctx)).offer;
  ok(o&&o.verdict==='project'&&o.adapted&&!/railway/i.test(o.plan.title),'the demo adapts it to what this world has');
  ok(H.ai.techCheck({},'a railway')===''&&H.ai.techKnown({},['rail']),'without the engine\'s technology state nothing is checked');
  const c=H.ai.context(on(H,'global',10),1);ok(Array.isArray(c.tech)&&c.tech.length>3&&c.tech.indexOf('Printing press')>=0,'every request lists the inventions this world has ('+c.tech.length+')');
}

// ---------- H: hostile or failing providers ----------
{
  const H=load();
  const bads=[annals({text:'In 2999 the stars fell.'}),annals({text:'Everyone in {place} used the internet.'}),{title:'x'},'nonsense',annals({text:'<script>x</script>'})];
  for(let i=0;i<bads.length;i++){
    const s=on(H,'empire',20+i);await play(H,s,26,{write:false});
    H.ai.providers.evil={paid:false,chronicle:()=>({text:typeof bads[i]==='string'?bads[i]:JSON.stringify(bads[i])})};
    const r=await H.ai.world.write(s,{provider:'evil'});ok(r.ok&&r.src==='reserve'&&s.ai.world.annals.length+s.ai.world.lives.length===1,'bad text '+(i+1)+': refused, the game writes the entry itself ('+r.refused+')');
    ok(/^(annals|life):/.test(s.ai.log.slice(-1)[0].why),'bad text '+(i+1)+': the refusal is in the request log');
  }
  const s=on(H,'empire',30);await play(H,s,26,{write:false});H.ai.providers.down={paid:true,chronicle:()=>Promise.reject(new Error('the server could not be reached'))};
  const r=await H.ai.world.write(s,{provider:'down'});ok(r.ok&&r.src==='reserve','a provider that fails: the game writes it');
  const s2=on(H,'empire',31);await play(H,s2,26,{write:false});s2.ai.spent.usd=s2.ai.set.cap;let called=false;H.ai.providers.pay={paid:true,chronicle:()=>{called=true;return {text:JSON.stringify(annals())};}};
  const r2=await H.ai.world.write(s2,{provider:'pay'});ok(!called&&r2.ok&&r2.src==='fake','the monthly limit reached: the paid provider is not called');
  const s3=on(H,'empire',32);await play(H,s3,26,{write:false});let release;H.ai.providers.slow={paid:false,chronicle:()=>new Promise(res=>{release=()=>res({text:JSON.stringify(annals())});})};
  const job=H.ai.world.write(s3,{provider:'slow'});ok((await H.ai.world.write(s3,{provider:'slow'})).why==='busy','one text at a time');
  H.ai.enable(s3,false);release();ok((await job).why==='stale'&&!s3.ai.world.annals.length,'a text that arrives after the AI was switched off is dropped');
  const s4=on(H,'empire',33);await play(H,s4,26,{write:false});H.ai.providers.ok={paid:true,chronicle:()=>({text:JSON.stringify(annals({houses:[{name:s4.rivals[0].name,traits:['shrewd'],aim:'to buy up the town'}]})),usage:{input:1500,output:300},usd:0.0003,model:'x:y'})};
  const r4=await H.ai.world.write(s4,{provider:'ok'});ok(r4.ok&&r4.src==='ok'&&s4.ai.world.houses[s4.rivals[0].name].aim==='to buy up the town','a good text is stored, with the nature of a rival house');
  ok(s4.ai.spent.usd===0.0003&&s4.ai.log.slice(-1)[0].usd===0.0003,'its cost is counted');
}

// ---------- I: four centuries ----------
{
  for(const [sc,seed,hist] of [['foundation',41,'recorded'],['foundation',42,'unique'],['reason',43,'recorded']]){
    const H=load(),s=on(H,sc,seed,{history:hist,worldSeed:seed*977}),t=[],sizes=[];let err=null;
    try{for(let c=0;c<4;c++){const t0=Date.now();await play(H,s,100,{events:true});t.push(Date.now()-t0);sizes.push(JSON.stringify(s.ai).length);
      const cp=clone(s);if(!H.valid(cp))throw new Error('invalid save');const why=H.checkImport(clone(s));if(why)throw new Error('import check: '+why);if(s.phase==='end')break;}}catch(e){err=e;}
    ok(!err,sc+' ('+hist+'): four centuries with the AI on, no error'+(err?' — '+err.message:''));
    const w=s.ai.world;
    ok(sizes.every(x=>x<90000),sc+': the AI part of the save stays small (KB per century: '+sizes.map(x=>Math.round(x/1000)).join(', ')+')');
    ok(sizes.length<2||sizes[sizes.length-1]<sizes[1]*1.6,sc+': and stops growing once the oldest entries are compacted');
    ok(w.annals.filter(e=>e.x).length<=H.ai.world.LIMITS.annals&&w.lives.filter(e=>e.x).length<=H.ai.world.LIMITS.lives,sc+': only the newest entries keep their full text');
    ok(w.annals.length>=10,sc+': the chronicle has an entry for every 25 years ('+w.annals.length+')');
    const ys=w.annals.map(e=>e.y0);ok(ys.every((y,i)=>i===0||y>w.annals[i-1].y1-1),sc+': the entries follow one another without overlap');
    ok(t.length<2||t[t.length-1]<Math.max(4*t[0],t[0]+3000),sc+': a century takes about as long at the end as at the start (ms: '+t.join(', ')+')');
  }
}

// ---------- J: what every request carries, and privacy ----------
{
  const H=load(),s=on(H,'industrial',50);await play(H,s,120,{events:true});
  const c=H.ai.context(s,6);
  ok(c.now&&typeof c.now.regime==='string'&&Array.isArray(c.now.recent),'requests carry the world as the engine has it now');
  ok(c.world==='recorded','the kind of world is still sent as before');
  ok(Array.isArray(c.lives)&&c.lives.length>=1&&c.lives.every(l=>l.summary.indexOf('{')<0),'and the latest lives of the house, without blanks');
  ok(Array.isArray(c.houses)&&c.houses.length>=1,'and the nature of rival houses');
  const txt=JSON.stringify(c),family=[s.p.name,s.house].concat(s.ancestors.map(a=>a.name)).concat(s.spouse?[s.spouse.name]:[]).concat(s.kids.map(k=>k.name)).filter(x=>x&&x.length>2);
  ok(family.every(nm=>txt.indexOf(nm)<0),'no name of the family reaches a provider ('+family.length+' names checked)');
  const job=s.ai.world.jobs[0]||{k:'annals',from:s.year-25,to:s.year};s.ai.world.jobs.unshift(job);
  let sent=null;H.ai.providers.spy={paid:false,chronicle:ctx=>{sent=JSON.stringify(ctx);return {text:JSON.stringify(annals())};}};
  await H.ai.world.write(s,{provider:'spy'});ok(sent&&family.every(nm=>sent.indexOf(nm)<0),'nor through the chronicle');
}

// ---------- K: time, prepared for Living Time ----------
{
  const H=load(),T=H.ai.time,s=on(H,'empire',60);
  H.ai.remember(s,'fact','{name} met a stranger');const f=s.ai.mem.facts.slice(-1)[0];
  ok(T.sound(f.at)&&f.at.y===s.year&&typeof f.at.q==='number','a memory note carries a date ({y, q}), not only the year');
  ok(T.year(f.at)===s.year&&T.year(1500)===1500&&T.year(undefined,7)===7,'year() reads a date, a plain year, or falls back');
  ok(/\d{4}$/.test(T.label(f.at)),'a date can be shown ("'+T.label(f.at)+'")');
  const old=clone(s);old.ai.mem.facts.forEach(x=>delete x.at);old.ai.mem.facts.push({y:1,t:'bad date',at:{y:'x'}});const a=H.ai.ensure(old);
  ok(a.mem.facts.every(x=>x.at===undefined||T.sound(x.at)),'notes from older saves (no date) load, and a damaged date is dropped');
  const ev={title:'A long journey',text:'A trader in {place} asks you to come along for a while.',kind:'encounter',duration:'weeks',options:[{label:'Go',effects:[{what:'xp',dir:'gain',size:'small'}],text:'You went'},{label:'Stay',effects:[],text:'You stayed'}]};
  const v=H.ai.validate(s,[ev]);ok(v.events[0]&&v.events[0].duration==='weeks','an event may say how long it lasts (kept for Living Time)');
  ev.duration='forever';ev.title='Another journey';const v2=H.ai.validate(s,[ev]);ok(v2.events[0]&&v2.events[0].duration===undefined,'an unknown duration is dropped, the event is kept');
  ok(H.ai.sound(Object.assign(clone(v.events[0]),{made:s.year}))&&!H.ai.sound(Object.assign(clone(v.events[0]),{made:s.year,duration:'eons'})),'a stored event with a damaged duration is not trusted');
  // swap the time layer: an hours budget instead of two actions a year, and a period of one season instead of a year
  const saved={canAct:T.canAct,spend:T.spend,period:T.period,actWhy:T.actWhy};
  try{
    const s2=on(H,'empire',61);s2.gold=9000;s2.rank=3;s2.acts=0;s2.hours=40;let season=0;
    T.canAct=x=>x.phase==='year'&&x.hours>=8;T.spend=(x,what)=>{x.hours-=8;return what;};T.period=x=>x.year*4+season;T.actWhy=()=>'Not enough time today.';
    H.ai.will.plan(s2,'study');ok(H.ai.will.begin(s2,'small')==='','with no actions left but time in hand, a project can begin (the AI features ask the time layer, not s.acts)');
    ok(s2.hours===32&&s2.acts===0,'beginning cost time, not an action');
    for(let i=0;i<3;i++)await H.ai.will.ask(s2,'build a bridge number '+['one','two','three'][i],{provider:'fake'});
    ok(H.ai.will.left(s2)===0,'three wishes in this period');season=1;ok(H.ai.will.left(s2)===3,'a new period (a season here) brings new wishes');
    s2.hours=4;H.ai.will.plan(s2,'cause');ok(/time today/.test(H.ai.will.begin(s2,'small')),'without enough time, the time layer says why');
  }finally{Object.assign(T,saved);}
}

console.log(n+' assertions passed (AI off; facts from the engine; annals and lives; last guard; demo in six worlds; inherited stories; technology by world; hostile providers; four centuries; requests and privacy; time prepared for Living Time)');
})().catch(e=>{console.error(e);process.exit(1);});
