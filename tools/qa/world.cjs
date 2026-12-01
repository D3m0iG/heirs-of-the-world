'use strict';
// World QA (Beta 0.7), in a real browser: the "World history" choice on the New game screen, the dates shown for the rolled world,
// starting in each of the 16 ages (the game must begin in the year the card showed, in the right age, with the world notice),
// the Ages of the world pane (27 countries, the player's own marked, no sideways overflow), recorded history (unchanged dates, no notice)
// and a save made before 0.7. Usage: node tools/qa/world.cjs [oldSave.json]. Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: world QA was NOT run.');process.exit(2);}
const fs=require('fs'),path=require('path'),http=require('http');
const REPO=path.join(__dirname,'..','..');const {load}=require(path.join(REPO,'tests/helpers/engine.cjs'));const H=load();
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
const fails=[];let checks=0;const ok=(c,m)=>{checks++;if(!c){fails.push(m);console.log('FAIL '+m);}};
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 async function page(width,save){const ctx=await b.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  if(save)await ctx.addInitScript(s=>{try{if(!localStorage.getItem('heirs-of-the-world-ai-v1'))localStorage.setItem('heirs-of-the-world-ai-v1',s);}catch(e){}},save);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});p.on('dialog',d=>{errs.push('dialog: '+d.message());d.dismiss();});
  await p.goto(base,{waitUntil:'load'});await p.waitForTimeout(150);return {ctx,p,errs};}
 const cards=p=>p.evaluate(()=>[...document.querySelectorAll('.scn-grid label')].map(l=>({id:l.getAttribute('for').slice(3),year:+l.querySelector('i').textContent})));
 const over=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1')));
 const sheetText=p=>p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden?document.getElementById('sheet').innerText:'';});
 const closeSheets=async p=>{for(let i=0;i<14;i++){const o=await p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;});if(!o)break;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(40);}};
 const openAges=async p=>{await p.evaluate(()=>document.querySelector('nav.tabs button[data-v="realm"]').click());await p.waitForTimeout(60);for(let i=0;i<2;i++){await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="ages"]')||[...document.querySelectorAll('.realm-groups button')].find(b=>/Progress/.test(b.textContent));if(x)x.click();});await p.waitForTimeout(80);}};
 const SC=H.SCENARIO_ORDER.map(id=>H.SCENARIOS[id].year);

 // --- New game screen, three widths ---
 for(const w of [320,390,768]){const {ctx,p,errs}=await page(w);const tag='new game @'+w;
  const c0=await cards(p);ok(c0.length===16,tag+': '+c0.length+' date cards');
  ok(c0[0].year===1000,tag+': the first age does not start in 1000');
  const sorted=H.SCENARIO_ORDER.map(id=>c0.find(c=>c.id===id).year);
  ok(H.SCENARIO_ORDER.every((id,i)=>H.SCENARIO_ORDER.every((jd,j)=>H.SCENARIOS[id].year>=H.SCENARIOS[jd].year||sorted[i]<=sorted[j])),tag+': later ages are shown before earlier ones');
  ok(sorted.filter((y,i)=>y!==SC[i]).length>=10,tag+': the rolled world shows history-book years');
  ok(await p.evaluate(()=>document.getElementById('hi-unique').checked&&!document.getElementById('world-roll').hidden),tag+': a world of its own is not the default');
  const line0=await p.evaluate(()=>document.getElementById('world-line').textContent);ok(/^World [0-9A-Z]{3}-[0-9A-Z]{3}: /.test(line0),tag+': world line "'+line0+'"');
  await p.evaluate(()=>document.getElementById('world-roll').click());await p.waitForTimeout(60);
  const c1=await cards(p);ok(JSON.stringify(c1)!==JSON.stringify(c0),tag+': rolling another world changed nothing');
  const rb=await p.evaluate(()=>{const r=document.getElementById('world-roll').getBoundingClientRect();return r.height;});ok(rb>=24,tag+': roll link height '+rb);
  await p.evaluate(()=>document.getElementById('hi-recorded').click());await p.waitForTimeout(60);
  const c2=await cards(p);ok(H.SCENARIO_ORDER.every(id=>c2.find(c=>c.id===id).year===H.SCENARIOS[id].year),tag+': recorded history does not show the history-book years');
  ok(await p.evaluate(()=>document.getElementById('world-roll').hidden),tag+': roll offered for recorded history');
  await p.evaluate(()=>document.getElementById('hi-unique').click());await p.waitForTimeout(60);
  const c3=await cards(p);ok(JSON.stringify(c3)===JSON.stringify(c1),tag+': switching back lost the rolled world');
  // another country: other years in the same world
  await p.evaluate(()=>{const s=document.getElementById('geo-country');s.value='JP';s.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForTimeout(80);
  const c4=await cards(p);ok(JSON.stringify(c4)!==JSON.stringify(c1),tag+': another country shows the same years');
  ok(/Japan/.test(await p.evaluate(()=>document.getElementById('world-line').textContent)),tag+': world line does not name the chosen country');
  // Aldermere: no world choice, classic years
  await p.evaluate(()=>{const s=document.getElementById('geo-country');s.value='legacy';s.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForTimeout(80);
  const c5=await cards(p);ok(H.SCENARIO_ORDER.every(id=>c5.find(c=>c.id===id).year===H.SCENARIOS[id].year),tag+': Aldermere does not show its classic years');
  ok(await p.evaluate(()=>getComputedStyle(document.querySelector('#world-fields .opts')).display==='none'&&document.getElementById('world-roll').hidden),tag+': world choice shown for Aldermere');
  ok(await over(p)<=0,tag+': sideways overflow');ok(!errs.length,tag+': errors '+errs.slice(0,2).join(' | '));await ctx.close();}

 // --- Start in each of the 16 ages, in a world of its own ---
 for(const [i,id] of H.SCENARIO_ORDER.entries()){const {ctx,p,errs}=await page(390);const tag='start '+id;
  const country=H.geo.options()[i%14].id;
  await p.evaluate(c=>{const s=document.getElementById('geo-country');s.value=c;s.dispatchEvent(new Event('change',{bubbles:true}));},country);await p.waitForTimeout(60);
  await p.evaluate(id=>document.getElementById('sc-'+id).click(),id);await p.waitForTimeout(60);
  const want=(await cards(p)).find(c=>c.id===id).year;const prev=await p.evaluate(()=>document.getElementById('dynasty-preview').textContent);
  ok(prev.endsWith('· '+want),tag+': preview "'+prev+'" does not end with '+want);
  await p.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await p.waitForTimeout(250);
  const s=await state(p);ok(s&&s.year===want&&s.start===want,tag+': started in '+(s&&s.year)+', the card said '+want);
  ok(s.epoch&&s.epoch.mode==='unique'&&s.epoch.startDev===H.SCENARIOS[id].year,tag+': not a world of its own');
  const note=await sheetText(p);ok(/A world of its own/.test(note)&&note.includes(String(want))&&/Begin/.test(note),tag+': the first screen is not the world notice');
  const eraName=H.ERAS[H.eraIdx(H.SCENARIOS[id].year)].name;ok(note.includes(eraName),tag+': notice does not name '+eraName);
  await closeSheets(p);
  const top=await p.evaluate(()=>({era:document.querySelector('.top-bar span').textContent,yr:document.querySelector('.yr').textContent}));
  ok(top.era===eraName&&top.yr===String(want),tag+': top bar shows '+top.era+' / '+top.yr);
  await openAges(p);
  const ages=await p.evaluate(()=>({rows:document.querySelectorAll('.ages-row').length,home:document.querySelectorAll('.ages-row.is-home').length,text:document.querySelector('main').innerText}));
  ok(ages.rows===27&&ages.home===1,tag+': ages pane has '+ages.rows+' countries, '+ages.home+' marked as the player\'s');
  ok(ages.text.includes('lives in '+eraName),tag+': ages pane does not say the current age');
  ok(id==='foundation'||/This age began here/.test(ages.text),tag+': ages pane incomplete');
  ok(await over(p)<=0,tag+': ages pane overflows sideways');ok(!errs.length,tag+': errors '+errs.slice(0,2).join(' | '));await ctx.close();}

 // --- Recorded history ---
 {const {ctx,p,errs}=await page(390);await p.evaluate(()=>document.getElementById('hi-recorded').click());await p.evaluate(()=>document.getElementById('sc-reason').click());await p.waitForTimeout(60);
  await p.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await p.waitForTimeout(250);
  const s=await state(p);ok(s.year===1700&&s.epoch&&s.epoch.mode==='recorded',"recorded history: started in "+s.year);
  ok(!/A world of its own/.test(await sheetText(p)),'recorded history: world notice shown');await closeSheets(p);await openAges(p);
  const t=await p.evaluate(()=>document.querySelector('main').innerText);ok(/follows recorded history/.test(t)&&!/Countries by age/.test(t),'recorded history: ages pane text');
  ok(!errs.length,'recorded history: errors '+errs.slice(0,2).join(' | '));await ctx.close();}

 // --- A save made before 0.7 ---
 const oldFile=process.argv[2];
 if(oldFile&&fs.existsSync(oldFile)){const old=fs.readFileSync(oldFile,'utf8'),o=JSON.parse(old);const {ctx,p,errs}=await page(390,old);await closeSheets(p);
  const yr=await p.evaluate(()=>document.querySelector('.yr').textContent);ok(yr===String(o.year),'old save: year shown '+yr+' instead of '+o.year);
  await openAges(p);const t=await p.evaluate(()=>document.querySelector('main').innerText);ok(/follows recorded history/.test(t),'old save: ages pane does not say recorded history');
  await p.evaluate(()=>document.querySelector('nav.tabs button[data-v="life"]').click());await p.waitForTimeout(60);
  await p.evaluate(()=>{const x=document.querySelector('[data-a="pass"]')||[...document.querySelectorAll('button')].find(b=>/Pass the year/.test(b.textContent));if(x)x.click();});await p.waitForTimeout(300);await closeSheets(p);
  const s=await state(p);ok(s.year>=o.year&&s.epoch===undefined,'old save: after a year it is '+s.year+' with epoch '+JSON.stringify(s.epoch));
  ok(!errs.length,'old save: errors '+errs.slice(0,2).join(' | '));console.log('old save ('+o.year+'): opened, a year played, still on the calendar of the history books');await ctx.close();}
 else console.log('old save: NOT tested (no file given)');
 await b.close();srv.close();
 console.log(checks+' checks; '+fails.length+' problem(s)');if(fails.length)process.exit(1);console.log('World QA OK.');})();
