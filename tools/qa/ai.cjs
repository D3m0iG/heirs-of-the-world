'use strict';
// Browser check of the AI layer (Beta 0.8.1): a real player's path through Living World AI, in Chrome, by clicking only.
//  Q1 switch the AI on from the menu; settings stick; Q2 play until an AI event appears, answer it, find it in memory and in the request log
//  Q3 reload keeps everything; switched off, no AI event appears; Q4 the game server path: the Worker's own code (server/worker.js) runs on
//  localhost with the mock provider, the address and access code are typed into the game, the connection is tested and a story from the server is played
//  Q5 a wrong access code: the game says so and carries on with reserve stories; Q6 the save code holds neither the address nor the access code
//  Q7 phone and desktop widths: no sideways overflow; no script or console error anywhere
// Usage: node tools/qa/ai.cjs [--repo=PATH] [--shots=DIR] [--seed=1]   (needs Playwright + Chrome; env CHROME_PATH). Nothing leaves this machine.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: the browser check was NOT run.');process.exit(2);}
const path=require('path'),http=require('http'),fs=require('fs'),{pathToFileURL}=require('url');
const args=process.argv.slice(2),arg=k=>(args.find(a=>a.startsWith('--'+k+'='))||'').slice(k.length+3);
const REPO=arg('repo')||path.join(__dirname,'..','..'),SHOTS=arg('shots'),SEED=Number(arg('seed'))||1;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
const {memoryKV}=require(path.join(REPO,'tests','helpers','kv.cjs'));
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const site=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
const KEY='heirs-of-the-world-ai-v1';let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const W=await import(pathToFileURL(path.join(REPO,'server','worker.js')).href);
 const env={PROVIDER:'mock',HOTW_KV:memoryKV(),ACCESS_CODES:'qa-code',ALLOW_LOCALHOST:'1',PLAYER_DAILY_REQUESTS:'50'};let hits=0;
 const api=http.createServer(async(q,res)=>{try{const chunks=[];for await(const c of q)chunks.push(c);hits++;
   const r=await W.handle(new Request('http://127.0.0.1:'+api.address().port+q.url,{method:q.method,headers:q.headers,body:['GET','HEAD','OPTIONS'].includes(q.method)?undefined:Buffer.concat(chunks)}),env);
   const h={};r.headers.forEach((v,k)=>{h[k]=v;});res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));}catch(e){res.writeHead(500);res.end(String(e));}});
 await new Promise(r=>site.listen(0,'127.0.0.1',r));await new Promise(r=>api.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+site.address().port+'/',server='http://127.0.0.1:'+api.address().port;
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.addInitScript(seed=>{let a=seed>>>0;Math.random=function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};},SEED);
 const p=await ctx.newPage();const errs=[];let dialogs=0;
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text());});p.on('dialog',d=>{dialogs++;d.dismiss();});
 const shot=async name=>{if(SHOTS){await p.waitForTimeout(450);await p.screenshot({path:path.join(SHOTS,name+'.png')});}};   // after the sheet has faded in
 const state=()=>p.evaluate(k=>{try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}},KEY);
 const tap=async sel=>{const did=await p.evaluate(s=>{const x=[...document.querySelectorAll(s)].find(e=>!e.disabled);if(x){x.click();return true;}return false;},sel);await p.waitForTimeout(60);return did;};
 const sheetText=()=>p.evaluate(()=>document.getElementById('veil').hidden?'':document.getElementById('sheet').innerText);
 // answers whatever the game is asking (events, heirs, talents, notices, the annual review) until the main screen is free
 const clear=async()=>{for(let i=0;i<40;i++){const did=await p.evaluate(()=>{const c=s=>{const x=[...document.querySelectorAll(s)].find(e=>!e.disabled&&e.offsetParent!==null);if(x){x.click();return true;}return false;};return c('#sheet [data-a="event"]')||c('#sheet [data-a="heir"]')||c('[data-a="notice"]')||c('[data-a="v9dismiss"]')||c('#sheet [data-a="talent"]')||(!document.getElementById('veil').hidden&&c('#sheet [data-a="close"]'));});if(!did)break;await p.waitForTimeout(25);}};
 const openAI=async view=>{await clear();await tap('[data-a="menu"]');await tap('[data-a="ai-open"]');if(view)await tap('[data-a="ai-view"][data-v="'+view+'"]');};
 const aiEventUp=()=>p.evaluate(()=>{const pre=document.querySelector('#sheet .pre');return !!(pre&&/Living World AI/i.test(pre.textContent)&&document.querySelector('#sheet [data-a="event"]'));});
 // plays by clicking until an AI event is on screen (returns its text) or the years run out
 const playToAI=async years=>{const s0=await state();let guard=0;while(guard++<years*45){if(await aiEventUp())return await sheetText();const s=await state();if(!s||s.phase==='end'||s.year>=s0.year+years)return '';
   await p.evaluate(()=>{const c=sel=>{const x=[...document.querySelectorAll(sel)].find(e=>!e.disabled&&e.offsetParent!==null);if(x){x.click();return true;}return false;};
     return c('#sheet [data-a="event"]')||c('#sheet [data-a="heir"]')||c('#sheet [data-a="talent"]')||c('[data-a="notice"]')||c('[data-a="v9dismiss"]')||c('#sheet [data-a="pick"]')||(!document.getElementById('veil').hidden&&c('#sheet [data-a="close"]'))||c('[data-a="act"][data-v="work"]')||c('[data-a="year"]');});await p.waitForTimeout(12);}return '';};

 // ---------- Q1 ----------
 await p.goto(base);await p.waitForSelector('#f-start');await p.evaluate(()=>{const i=document.querySelector('input[name="scn"][value="empire"]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#f-start button[type=submit]').click();});await p.waitForSelector('nav.tabs');
 ok(/Heirs of the World AI/.test(await p.title()),'the page is the AI edition ('+await p.title()+')');
 let s=await state();ok(s&&!('ai' in s),'a new game starts without any AI state');
 await clear();await tap('[data-a="menu"]');ok(/Living World AI: off/.test(await sheetText()),'the menu offers Living World AI, off');await shot('ai-1-menu');
 await tap('[data-a="ai-open"]');ok(/only proposes/.test(await sheetText()),'its sheet explains that the AI only proposes');
 await tap('[data-a="ai-toggle"]');await p.waitForTimeout(250);s=await state();ok(s.ai&&s.ai.on===true,'one tap switches it on, and that is saved');
 ok(s.ai.q.length>=3&&s.ai.log.length===1&&s.ai.log[0].src==='fake'&&s.ai.spent.usd===0,'stories were prepared at once by the demo provider, at no cost ('+s.ai.q.length+' ready)');
 await tap('[data-a="ai-view"][data-v=""]');ok(/Status\s*On/.test(await sheetText())&&/Demo provider/.test(await sheetText()),'the sheet shows the status and where stories come from');await shot('ai-2-on');
 await tap('[data-a="ai-freq"][data-v="veryhigh"]');await tap('[data-a="ai-story"][data-v="historical"]');await p.selectOption('#ai-cap','2');await p.waitForTimeout(80);s=await state();
 ok(s.ai.set.freq==='veryhigh'&&s.ai.set.story==='historical'&&s.ai.set.cap===2,'frequency, kind of story and spending limit are saved as chosen');
 ok(await p.evaluate(()=>document.querySelector('[data-a="ai-freq"][data-v="veryhigh"]').getAttribute('aria-pressed')==='true'&&document.querySelector('[data-a="ai-freq"][data-v="normal"]').getAttribute('aria-pressed')==='false'),'the chosen option is marked for screen readers too');
 const wide=await p.evaluate(()=>{const sh=document.getElementById('sheet');return sh.scrollWidth-sh.clientWidth;});ok(wide<=1,'the sheet does not scroll sideways on a phone');
 // ---------- Q2 ----------
 await tap('#sheet [data-a="close"]');let text=await playToAI(40);ok(!!text,'playing on, an AI event appears');await shot('ai-3-event');
 ok(text&&!/[{}\[\]]/.test(text),'its text has no unfilled blanks');ok(/CHOOSE YOUR RESPONSE/i.test(text),'it is an ordinary decision sheet');
 const title=await p.evaluate(()=>document.getElementById('sheet-title').textContent);const before=await state();
 await tap('#sheet [data-a="event"]');await p.waitForTimeout(80);s=await state();ok(s.ai.shown===before.ai.shown+1&&s.ai.mem.facts.length>before.ai.mem.facts.length,'answering it is counted and remembered');
 ok(s.log.some(l=>l.y===before.year),'and the chronicle has an entry for that year');
 await openAI('memory');text=await sheetText();ok(text.indexOf(title.replace(/\s+/g,' ').trim().slice(0,12))>=0,'"What the AI remembers" lists it ('+title+')');await shot('ai-4-memory');
 await tap('[data-a="ai-view"][data-v=""]');await tap('[data-a="ai-view"][data-v="log"]');text=await sheetText();ok(/Demo/.test(text)&&/accepted/.test(text)&&/free/.test(text),'the request log shows the demo requests and that they were free');await shot('ai-5-log');
 // ---------- Q3 ----------
 const kept=JSON.stringify((await state()).ai);await p.reload();await p.waitForSelector('nav.tabs');await p.waitForTimeout(150);s=await state();ok(JSON.stringify(s.ai.set)===JSON.stringify(JSON.parse(kept).set)&&s.ai.shown===JSON.parse(kept).shown,'a reload keeps the AI settings and history');
 await openAI();await tap('[data-a="ai-toggle"]');s=await state();ok(s.ai.on===false,'it can be switched off');await tap('#sheet [data-a="close"]');
 const shownOff=s.ai.shown;text=await playToAI(12);s=await state();ok(!text&&s.ai.shown===shownOff,'switched off, twelve years pass without an AI event');
 // ---------- Q4 ----------
 await openAI();await tap('[data-a="ai-toggle"]');await tap('[data-a="ai-view"][data-v="server"]');
 await p.fill('#ai-endpoint',server);await p.fill('#ai-code','qa-code');await tap('[data-a="ai-server-save"]');ok(/Saved in this browser/.test(await sheetText()),'the server address and access code are saved in the browser');
 await tap('[data-a="ai-test"]');await p.waitForFunction(()=>/The server answered|No luck/.test(document.getElementById('sheet').innerText),null,{timeout:8000});text=await sheetText();ok(/The server answered: model mock/.test(text),'"Test connection" reaches the game server');await shot('ai-6-server');
 ok(await p.evaluate(()=>document.querySelector('[data-a="ai-provider"][data-v="server"]').getAttribute('aria-pressed')==='true'),'with an address set, stories come from the server');
 await tap('[data-a="ai-view"][data-v=""]');await tap('[data-a="ai-view"][data-v="memory"]');await tap('[data-a="ai-view"][data-v="forget"]');await tap('[data-a="ai-forget"]');
 await p.waitForFunction(k=>{try{const o=JSON.parse(localStorage.getItem(k));return o.ai.log.some(l=>l.src==='server');}catch(e){return false;}},KEY,{timeout:8000});s=await state();
 const row=s.ai.log.filter(l=>l.src==='server').pop();ok(s.ai.mem.facts.length===0&&row&&row.ok&&row.n===2&&row.model==='mock:mock','after "forget everything" the game asked the server by itself and stored its two stories');
 ok(s.ai.log.filter(l=>l.src==='server').length===1,'with one request, not two');
 ok(s.ai.q.some(q=>q.src==='server'&&/letter from far away|quiet apprentice/i.test(q.title)),'they are the server\'s stories');
 await tap('[data-a="ai-view"][data-v=""]');await tap('#sheet [data-a="close"]');let got='';for(let i=0;i<6&&!got;i++){text=await playToAI(40);if(!text)break;if(/letter from far away|quiet apprentice/i.test(text))got=text;else await tap('#sheet [data-a="event"]');}
 ok(!!got,'a story that came from the server is played like any other');await shot('ai-7-server-event');await tap('#sheet [data-a="event"]');
 // ---------- Q5 ----------
 await openAI('server');await p.fill('#ai-code','wrong-code');await tap('[data-a="ai-server-save"]');await tap('[data-a="ai-test"]');await p.waitForFunction(()=>/The server answered|No luck/.test(document.getElementById('sheet').innerText),null,{timeout:8000});
 ok(/No luck: the access code is missing or wrong/.test(await sheetText()),'with a wrong access code the game says what is wrong');
 await tap('[data-a="ai-view"][data-v=""]');await tap('[data-a="ai-view"][data-v="log"]');const n0=(await state()).ai.log.length;
 await tap('[data-a="ai-view"][data-v=""]');await tap('[data-a="ai-view"][data-v="memory"]');await tap('[data-a="ai-view"][data-v="forget"]');await tap('[data-a="ai-forget"]');
 await p.waitForFunction(([k,m])=>{try{const l=JSON.parse(localStorage.getItem(k)).ai.log;return l.length>=m+2||(l.length===30&&l[29].src==='reserve');}catch(e){return false;}},[KEY,n0],{timeout:8000});s=await state();
 const last=s.ai.log.slice(-2);ok(last[0].src==='server'&&!last[0].ok&&/access code/.test(last[0].why)&&last[1].src==='reserve'&&last[1].n>0&&s.ai.q.length>0,'the refused request is logged and reserve stories fill in');
 text=await playToAI(40);ok(!!text,'and the game goes on with AI events');await tap('#sheet [data-a="event"]');
 // ---------- Q6 ----------
 await clear();await tap('[data-a="menu"]');await tap('[data-a="savesheet"]');const code=await p.evaluate(()=>{const t=document.getElementById('sv-out');return t?t.value:'';});
 const plain=Buffer.from(code.replace(/^HOTW1:/,''),'base64').toString('utf8');ok(/^HOTW1:/.test(code)&&plain.indexOf('"ai":')>0,'the save code carries the AI state');
 ok(plain.indexOf('wrong-code')<0&&plain.indexOf('qa-code')<0&&plain.indexOf(server)<0,'but neither the access code nor the server address');
 const idKept=await p.evaluate(k=>localStorage.getItem(k+'-ai-id'),KEY);ok(/^[a-z0-9]{24}$/.test(idKept||'')&&plain.indexOf(idKept)<0,'nor the anonymous player id');
 // ---------- Q7 ----------
 await tap('#sheet [data-a="close"]');await p.setViewportSize({width:1280,height:800});await openAI();const over=await p.evaluate(()=>{const sh=document.getElementById('sheet');return [sh.scrollWidth-sh.clientWidth,document.documentElement.scrollWidth-window.innerWidth];});ok(over[0]<=1&&over[1]<=1,'no sideways overflow on a desktop screen either');await shot('ai-8-desktop');
 await tap('#sheet [data-a="close"]');await p.setViewportSize({width:320,height:640});await openAI();const small=await p.evaluate(()=>{const sh=document.getElementById('sheet');return [sh.scrollWidth-sh.clientWidth,document.documentElement.scrollWidth-window.innerWidth];});ok(small[0]<=1&&small[1]<=1,'nor on a 320-pixel phone');await shot('ai-9-small');
 await tap('[data-a="ai-view"][data-v="server"]');const small2=await p.evaluate(()=>{const sh=document.getElementById('sheet');return sh.scrollWidth-sh.clientWidth;});ok(small2<=1,'the server form fits a 320-pixel phone too');
 ok(errs.length===0,'no script or console errors'+(errs.length?' — '+errs.slice(0,3).join(' | '):''));ok(dialogs===0,'no browser dialog appeared');ok(hits>=4,'the local game server was really used ('+hits+' requests)');
 await b.close();site.close();api.close();console.log(fails?fails+' check(s) FAILED':'All browser checks of the AI layer passed');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
