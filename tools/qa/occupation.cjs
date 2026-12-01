'use strict';
// Foreign rule and wars of conquest (Beta 0.7.1), in a real browser, on saves prepared with the engine:
//  A. a private family whose country has just fallen: notice, Sovereignty pane (tribute, pressure, three ways back), campaign and revolt buttons, tribute line in the accounts;
//  B. a governing king at peace: "Wage a war of conquest" opens the list of countries and starts a war;
//  C. the same king with the decisive advantage: "At war with" card, settlement, the new subject country is listed;
//  D. a governing king whose country is attacked: passing the year opens the decision with four answers.
// Each at 320, 390 and 768 px: no sideways overflow, no console errors, no dialogs. Usage: node tools/qa/occupation.cjs [outDir]. Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: occupation QA was NOT run.');process.exit(2);}
const fs=require('fs'),path=require('path'),http=require('http');
const REPO=path.join(__dirname,'..','..');const {load}=require(path.join(REPO,'tests/helpers/engine.cjs'));const H=load(),C=H.conquest;
const OUT=process.argv[2]||'';if(OUT)fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
const fails=[];let checks=0;const ok=(c,m)=>{checks++;if(!c){fails.push(m);console.log('FAIL '+m);}};
// ---- fixtures (controlled: crown, regime, strength and treasury are set by hand) ----
const geo=c=>H.geo.create(c,H.geo.list(c)[0].id);
function game(sc,seed){H.setRng(H.seeded(seed));const s=H.newGame({name:'Afonso',house:'Teles',origin:'craftsman',scenario:sc,geography:geo('PT')});s.p.age=30;s.p.health=100;s.gold=5000;s.prestige=200;s.notices=[];return s;}
function crown(s){const home=s.politics.home;s.politics.countries[home].regime='absolute';s.politics.office=null;s.realm.king=true;s.realm.title=4;s.realm.owner.highmarch='me';s.realm.since.highmarch=s.year-20;s.rank=Math.max(s.rank,4);s.globalPower.budgets[home].treasury=1e6;s.conquest.domains={};Object.assign(s.politics.countries[home],{military:95,economy:90,support:85,corruption:10});return home;}
function year(s){s.p.health=100;s.p.age=30;if(s.phase==='year')H.passYear(s);let g=0;while(s.phase==='event'&&g++<20)H.chooseEvent(s,s.event.options.findIndex(o=>o.on!==false));}
const fx={};
{const s=game('reason',12);ok(C.subdue(s,'Spain')&&C.occupied(s),'fixture A: the country did not fall');fx.A=s;}
{const s=game('crowns',3);crown(s);ok(H.globalPower.authority(s)&&H.listActions(s).some(a=>a.id==='conquest_war'&&a.on),'fixture B: no war of conquest on offer');fx.B=s;}
{const s=game('crowns',3);const home=crown(s);const a=H.listActions(s).find(x=>x.id==='conquest_war'),t=a.choice.find(o=>o.on).arg;H.act(s,'conquest_war',t);let y=0;
 while(y++<6){const w=H.beta.homeConflict(s);if(!w)break;if(C.winner(w)===home&&w.years>=2)break;Object.assign(s.politics.countries[t],{military:8,economy:15,support:25,corruption:70});Object.assign(s.politics.countries[home],{military:95,economy:90,support:85});s.globalPower.budgets[home].treasury=1e6;year(s);}
 const w=H.beta.homeConflict(s);ok(w&&C.winner(w)===home&&w.years>=2,'fixture C: no decisive advantage (years '+(w&&w.years)+', balance '+(w&&w.balance)+')');s.notices=[];s.acts=Math.max(1,s.acts);fx.C=s;fx.Ct=t;}
{const s=game('crowns',3);crown(s);s.globalPower.relations.Germany.trust=90;s.conquest.threat={from:'Italy',year:s.year};s.acts=0;fx.D=s;}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 async function page(width,save){const ctx=await b.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await ctx.addInitScript(s=>{try{if(!localStorage.getItem('heirs-of-the-world-ai-v1'))localStorage.setItem('heirs-of-the-world-ai-v1',s);}catch(e){}},JSON.stringify(save));
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});p.on('dialog',d=>{errs.push('dialog: '+d.message());d.dismiss();});
  await p.goto(base,{waitUntil:'load'});await p.waitForTimeout(200);return {ctx,p,errs};}
 const over=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1')));
 const sheetOpen=p=>p.evaluate(()=>{const v=document.getElementById('veil');return !!(v&&!v.hidden);});
 const sheetText=p=>p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden?document.getElementById('sheet').innerText:'';});
 const closeSheets=async p=>{for(let i=0;i<14;i++){if(!await sheetOpen(p))break;await p.evaluate(()=>{const q=document.querySelector('#sheet [data-a="notice"]')||document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);}};
 const tab=async(p,t)=>{await p.evaluate(t=>document.querySelector('nav.tabs button[data-v="'+t+'"]').click(),t);await p.waitForTimeout(80);};
 const sov=async p=>{await tab(p,'realm');for(let i=0;i<2;i++){await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="sovereignty"]')||[...document.querySelectorAll('.realm-groups button')].find(b=>/State/.test(b.textContent));if(x)x.click();});await p.waitForTimeout(80);}
  return p.evaluate(()=>document.querySelector('main')?document.querySelector('main').innerText:document.body.innerText);};
 const btn=(p,id)=>p.evaluate(id=>{const x=[...document.querySelectorAll('main button')].find(b=>(b.dataset.a==='act'&&b.dataset.v===id)||(b.dataset.a==='k7confirm'&&(b.dataset.v||'').startsWith(id+'|')));if(!x)return null;const r=x.getBoundingClientRect();return {off:x.disabled,text:x.innerText,h:Math.round(r.height),w:Math.round(r.width)};},id);
 const click=(p,id)=>p.evaluate(id=>{const x=[...document.querySelectorAll('main button')].find(b=>(b.dataset.a==='act'&&b.dataset.v===id)||(b.dataset.a==='k7confirm'&&(b.dataset.v||'').startsWith(id+'|')));if(x)x.click();return !!x;},id);
 const shot=async(p,name)=>{if(OUT)await p.screenshot({path:path.join(OUT,name+'.png'),fullPage:true});};

 for(const w of [320,390,768]){
  // ---- A. under foreign rule ----
  {const {ctx,p,errs}=await page(w,fx.A);const tag='A occupied @'+w;
   const first=await sheetText(p);ok(/falls under the rule of Spain/.test(first)&&/three ways back/i.test(first)&&/tribute of \d+ gold/.test(first),tag+': no notice of the fall on the first screen ("'+first.slice(0,80)+'")');
   if(w===390)await shot(p,'A-notice-390');await closeSheets(p);
   const t=await sov(p);ok(/Under the rule of Spain/i.test(t),tag+': no card "Under the rule of Spain"');ok(/Tribute\s*\n?\s*\d+ gold a year/i.test(t),tag+': tribute not shown');
   ok(new RegExp('Independence pressure\\s*\\n?\\s*'+C.homePressure+' of 95').test(t),tag+': pressure not shown as '+C.homePressure+' of 95');ok(/Three ways back/i.test(t)&&/Peaceful campaign/.test(t)&&/Armed revolt/.test(t)&&/Time\./.test(t),tag+': the three ways back are not explained');
   ok(!/Safe from invasion/.test(t),tag+': "safe from invasion" shown while occupied');
   const bc=await btn(p,'conquest_self'),br=await btn(p,'conquest_revolt');ok(bc&&!bc.off&&bc.h>=44,tag+': campaign button '+JSON.stringify(bc));ok(br&&!br.off&&/\d+% to drive out Spain/.test(br.text)&&br.h>=44,tag+': revolt button '+JSON.stringify(br));
   ok(!(await btn(p,'conquest_war')),tag+': war of conquest offered under foreign rule');ok(await over(p)<=0,tag+': sideways overflow '+await over(p));if(w===390)await shot(p,'A-sovereignty-390');
   await click(p,'conquest_self');await p.waitForTimeout(120);let s=await state(p);ok(s.conquest.domains.Portugal.resistance===C.homePressure+C.campaignGain,tag+': pressure after a campaign is '+s.conquest.domains.Portugal.resistance);
   const bc2=await btn(p,'conquest_self');ok(bc2&&bc2.off&&/One campaign a year/.test(bc2.text),tag+': second campaign in the year '+JSON.stringify(bc2));
   await tab(p,'estate');await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="finances"]');if(x)x.click();});await p.waitForTimeout(80);const et=await p.evaluate(()=>document.body.innerText);ok(/Tribute to Spain\s*\n?\s*−\d+ gold/.test(et),tag+': no tribute line in the yearly accounts');ok(await over(p)<=0,tag+': accounts overflow');
   await sov(p);await click(p,'conquest_revolt');await p.waitForTimeout(150);s=await state(p);const free=!s.conquest.domains.Portugal;const t2=await sov(p);
   ok(free?/Portugal is sovereign/.test(t2)&&/Safe from invasion\s*\n?\s*until \d+/.test(t2):/Under the rule of Spain/i.test(t2)&&s.conquest.domains.Portugal.resistance===C.homePressure+C.campaignGain-25,tag+': after the revolt ('+(free?'won':'lost')+') the pane is wrong: pressure '+(s.conquest.domains.Portugal&&s.conquest.domains.Portugal.resistance)+', acts '+s.acts+', revolt '+s.conquest.revolt+', text '+t2.slice(0,120).replace(/\n/g,' / '));
   await closeSheets(p);ok(!errs.length,tag+': console errors '+errs.join(' | '));await ctx.close();}
  // ---- B. a king at peace starts a war of conquest ----
  {const {ctx,p,errs}=await page(w,fx.B);const tag='B king @'+w;await closeSheets(p);
   const t=await sov(p);ok(/Portugal is sovereign/.test(t)&&/Safe from invasion\s*\n?\s*until \d+/.test(t),tag+': sovereign card');
   const bw=await btn(p,'conquest_war');ok(bw&&!bw.off&&bw.h>=44,tag+': war button '+JSON.stringify(bw));await click(p,'conquest_war');await p.waitForTimeout(120);
   const rows=await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-a="pick"]')].map(b=>({v:b.dataset.v,off:b.disabled,t:b.innerText,h:Math.round(b.getBoundingClientRect().height)})));
   ok(rows.length>=3&&rows.some(r=>!r.off)&&rows.every(r=>r.h>=44),tag+': list of countries '+JSON.stringify(rows).slice(0,200));ok(!rows.some(r=>['Spain','France','England'].includes(r.v)),tag+': a neighbour kingdom is in the list');
   ok(/county by county/.test(await sheetText(p)),tag+': the list does not explain the neighbour kingdoms');ok(await over(p)<=0,tag+': list overflow');if(w===390)await shot(p,'B-countries-390');
   const pick=rows.find(r=>!r.off).v;await p.evaluate(v=>[...document.querySelectorAll('#sheet [data-a="pick"]')].find(b=>b.dataset.v===v).click(),pick);await p.waitForTimeout(150);
   const s=await state(p);ok(s.betaWorld.conflicts.some(c=>c.a==='Portugal'&&c.b===pick),tag+': the war on '+pick+' did not start');await closeSheets(p);
   const t2=await sov(p);ok(new RegExp('At war with '+pick,'i').test(t2)&&/Neither side has the advantage/.test(t2),tag+': no "At war with '+pick+'" card');ok(await over(p)<=0,tag+': war card overflow');
   ok(!errs.length,tag+': console errors '+errs.join(' | '));await ctx.close();}
  // ---- C. decisive advantage: settle and rule ----
  {const {ctx,p,errs}=await page(w,fx.C);const tag='C settle @'+w,T=fx.Ct;await closeSheets(p);
   const t=await sov(p);ok(new RegExp('At war with '+T,'i').test(t)&&/You hold a decisive advantage/.test(t),tag+': decisive advantage not shown');
   const bs=await btn(p,'conquest_settle');ok(bs&&!bs.off&&bs.h>=44,tag+': settle button '+JSON.stringify(bs));ok(await btn(p,'modern_peace'),tag+': no peace button');if(w===390)await shot(p,'C-war-390');
   await click(p,'conquest_settle');await p.waitForTimeout(150);const s=await state(p);ok(s.conquest.domains[T]&&s.conquest.domains[T].controller==='Portugal'&&!s.betaWorld.conflicts.length,tag+': '+T+' is not ruled by Portugal after the settlement');await closeSheets(p);
   const t2=await sov(p);ok(t2.includes(T)&&/Reconstruction/.test(t2)&&/Restore independence/.test(t2)&&!/At war with/i.test(t2),tag+': the new territory is not listed with its actions');ok(await over(p)<=0,tag+': overflow');
   ok(!errs.length,tag+': console errors '+errs.join(' | '));await ctx.close();}
  // ---- D. the invasion decision ----
  {const {ctx,p,errs}=await page(w,fx.D);const tag='D invasion @'+w;await closeSheets(p);
   await p.evaluate(()=>document.querySelector('[data-a="year"]').click());await p.waitForTimeout(200);
   for(let i=0;i<6&&!/marches on Portugal/.test(await sheetText(p));i++){await p.evaluate(()=>{const q=document.querySelector('#sheet [data-a="notice"]')||document.querySelector('[data-a="v9dismiss"]')||document.querySelector('#sheet button.primary');if(q)q.click();});await p.waitForTimeout(120);}
   const st=await sheetText(p);ok(/Italy marches on Portugal/.test(st),tag+': no decision ("'+st.slice(0,90)+'")');
   const rows=await p.evaluate(()=>[...document.querySelectorAll('#sheet [data-a="event"]')].map(b=>({off:b.disabled,t:b.innerText,h:Math.round(b.getBoundingClientRect().height)})));
   ok(rows.length===4&&/Meet them in the field/.test(rows[0].t)&&/Pay tribute/.test(rows[1].t)&&/Call on Germany/.test(rows[2].t)&&/Submit to Italy/.test(rows[3].t)&&rows.every(r=>!r.off&&r.h>=44),tag+': answers '+JSON.stringify(rows).slice(0,300));
   ok(await over(p)<=0,tag+': overflow');if(w===390)await shot(p,'D-invasion-390');
   await p.evaluate(()=>document.querySelectorAll('#sheet [data-a="event"]')[1].click());await p.waitForTimeout(200);await closeSheets(p);const s=await state(p);
   ok(s.betaWorld.ceasefires['Italy|Portugal']>=s.year+8&&!s.conquest.domains.Portugal&&!s.betaWorld.conflicts.length,tag+': the tribute did not buy a truce');
   const t=await sov(p);ok(/Portugal is sovereign/.test(t)&&/paid tribute to Italy/.test(t),tag+': the chronicle does not record the tribute');
   ok(!errs.length,tag+': console errors '+errs.join(' | '));await ctx.close();}
 }
 await b.close();srv.close();
 console.log(fails.length?fails.length+' of '+checks+' checks FAILED':checks+' checks passed (foreign rule, ways back, war of conquest, settlement, invasion decision; 320, 390 and 768 px)');process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
