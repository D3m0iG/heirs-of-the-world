'use strict';
// Country map QA (Beta 0.6): in a real browser, for all 14 countries, every locality must be reachable from the map by clicking only
// (marker, or cluster → zoom → … → marker or list), markers that can be tapped must not overlap, controls must be big enough,
// nothing may overflow sideways, and "Settle here" must really move the dynasty and survive a reload. Also runs an old (pre-0.6) save.
// Usage: node tools/qa/country-map.cjs [oldSave.json]. Needs Playwright + Chrome. Saves are made with the engine (controlled: gold and rank set).
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: country map QA was NOT run.');process.exit(2);}
const fs=require('fs'),path=require('path'),http=require('http');
const REPO=path.join(__dirname,'..','..');const {load}=require(path.join(REPO,'tests/helpers/engine.cjs'));const H=load();
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
const fails=[];const bad=m=>{fails.push(m);console.log('FAIL '+m);};
function makeSave(country,sc){H.setRng(H.seeded(77));const s=H.newGame({name:'Map',house:'Test',origin:'craftsman',scenario:sc,geography:H.geo.create(country,H.geo.list(country)[0].id)});s.gold=500000;s.rank=Math.max(1,s.rank);return JSON.stringify(s);}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 async function open(save,width){
  const ctx=await b.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await ctx.addInitScript(s=>{try{if(!localStorage.getItem('heirs-of-the-world-ai-v1'))localStorage.setItem('heirs-of-the-world-ai-v1',s);}catch(e){}},save);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});p.on('dialog',d=>{errs.push('dialog: '+d.message());d.dismiss();});
  await p.goto(base,{waitUntil:'load'});
  const settle=async()=>{for(let i=0;i<14;i++){const o=await p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;});if(!o)break;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(40);}};
  const toMap=async()=>{await settle();await p.evaluate(()=>document.querySelector('nav.tabs button[data-v="realm"]').click());await p.waitForTimeout(60);await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="map"]');if(x)x.click();});await p.waitForTimeout(60);};
  await toMap();return {ctx,p,errs,toMap};
 }
 const click=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return false;e.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true;},sel);
 let reached=0,views=0;
 for(const o of H.geo.options()){
  const widths=o.id==='PT'?[320,390,768]:[390];
  for(const w of widths){
   const {ctx,p,errs}=await open(makeSave(o.id,'modern'),w);const tag=o.id+'@'+w;
   const want=new Set(H.geo.list(o.id).map(x=>x.id));const got=new Set();
   const read=()=>p.evaluate(()=>{const svg=document.querySelector('svg.cmap');if(!svg)return null;const r=svg.getBoundingClientRect(),k=r.width/320;
     const hit=[...svg.querySelectorAll('g[role=button]')].map(g=>{const c=g.querySelectorAll('circle')[1]||g.querySelector('circle');return {a:g.dataset.a,v:g.dataset.v,x:+c.getAttribute('cx'),y:+c.getAttribute('cy'),label:g.getAttribute('aria-label')};});
     const ctl=[...document.querySelectorAll('.cmap-ctl button')].map(b=>{const q=b.getBoundingClientRect();return {w:q.width,h:q.height};});
     return {hit,k,ctl,over:document.documentElement.scrollWidth-document.documentElement.clientWidth};});
   const seen=new Set();
   async function explore(pathv,depth){
    await click(p,'[data-a="cmap"][data-v="reset"]');await p.waitForTimeout(15);
    for(const v of pathv){if(!await click(p,'svg.cmap g[data-a="cmapz"][data-v="'+v+'"]')){bad(tag+': could not replay zoom path '+pathv.join(' > '));return;}await p.waitForTimeout(15);}
    const listed=await p.evaluate(()=>{const v=document.getElementById('veil');if(v&&!v.hidden){const ids=[...document.querySelectorAll('#sheet [data-a="loc"]')].map(x=>x.dataset.v);const c=document.querySelector('#sheet [data-a="close"]');if(c)c.click();return ids;}return null;});
    if(listed){listed.forEach(i=>got.add(i));if(!listed.length)bad(tag+': empty list of localities');return;}
    const st=await read();if(!st){bad(tag+': map missing');return;}views++;
    if(st.over>0)bad(tag+': page overflows sideways by '+st.over+' px');
    st.ctl.forEach(c=>{if(c.w<44||c.h<44)bad(tag+': map control smaller than 44 px ('+Math.round(c.w)+'×'+Math.round(c.h)+')');});
    for(let i=0;i<st.hit.length;i++)for(let j=i+1;j<st.hit.length;j++){const A=st.hit[i],B=st.hit[j];if(A.a==='cmapz'&&B.a==='town'||A.a==='town'&&B.a==='cmapz')continue;const d=Math.hypot(A.x-B.x,A.y-B.y)*st.k;if(d<12)bad(tag+': markers '+A.label+' / '+B.label+' are '+d.toFixed(1)+' px apart at '+pathv.length+' zooms');}
    st.hit.forEach(h=>{if(!h.label)bad(tag+': marker without a name for screen readers');if(h.a==='loc')got.add(h.v);});
    if(depth>7){bad(tag+': clusters never resolve');return;}
    for(const h of st.hit.filter(h=>h.a==='cmapz')){const key=(pathv.length+1)+':'+h.v;if(seen.has(key))continue;seen.add(key);await explore(pathv.concat(h.v),depth+1);}
   }
   await explore([],0);
   const act=await p.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1')).geography.places.map(x=>x.id));act.forEach(i=>got.add(i));
   const missing=[...want].filter(i=>!got.has(i));if(missing.length)bad(tag+': '+missing.length+' localities cannot be reached from the map: '+missing.slice(0,5).join(', '));
   reached+=want.size-missing.length;
   // settle from the map: first single marker at whole-country zoom, else through the action list
   if(w===390){
    await click(p,'[data-a="cmap"][data-v="reset"]');await p.waitForTimeout(20);
    let target=await p.evaluate(()=>{const g=document.querySelector('svg.cmap g[data-a="loc"]');return g?g.dataset.v:null;});
    if(!target){bad(tag+': no single locality marker at whole-country zoom');}else{
     await click(p,'svg.cmap g[data-a="loc"][data-v="'+target+'"]');await p.waitForTimeout(60);
     const txt=await p.evaluate(()=>document.getElementById('sheet').innerText);if(!/Settle here/.test(txt)||!/Local development/.test(txt))bad(tag+': locality sheet incomplete');
     await click(p,'#sheet [data-a="townact"]');await p.waitForTimeout(120);
     const st=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1'));return {ids:s.geography.places.map(x=>x.id),place:s.place,slots:s.geography.places.map(x=>x.slot),tracked:Object.keys(s.living.places),v:s.living.version};});
     const i=st.ids.indexOf(target);if(i<0||st.slots[i]!==st.place)bad(tag+': settling in '+target+' did not move the dynasty there');
     if(!st.tracked.includes(target))bad(tag+': '+target+' is not stored after settling');
     await p.reload({waitUntil:'load'});await p.waitForTimeout(150);
     const head=await p.evaluate(()=>document.body.innerText.slice(0,600));const name=H.geo.resolve(o.id,target).name;if(!head.includes(name))bad(tag+': after reload the game does not show '+name);
    }
   }
   if(errs.length)bad(tag+': errors: '+errs.slice(0,2).join(' | '));
   await ctx.close();
  }
 }
 // an old save (before 0.6): must open, show the map, and settle
 const oldFile=process.argv[2];
 if(oldFile&&fs.existsSync(oldFile)){const old=fs.readFileSync(oldFile,'utf8');const {ctx,p,errs}=await open(old,390);
  const n=await p.evaluate(()=>document.querySelectorAll('svg.cmap g[role=button]').length);if(n<5)bad('old save: country map has only '+n+' markers');
  const target=await p.evaluate(()=>{const g=document.querySelector('svg.cmap g[data-a="loc"]');return g?g.dataset.v:null;});
  await click(p,'svg.cmap g[data-a="loc"][data-v="'+target+'"]');await p.waitForTimeout(60);await click(p,'#sheet [data-a="townact"]');await p.waitForTimeout(120);
  const st=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1'));return {ids:s.geography.places.map(x=>x.id),lv:s.living.version,v:s.v};});
  if(!st.ids.includes(target))bad('old save: could not settle in '+target);if(st.lv!==2||st.v!==6)bad('old save: versions after playing are living '+st.lv+', save '+st.v);
  if(errs.length)bad('old save: errors: '+errs.slice(0,2).join(' | '));console.log('old save: opened, map shown, settled in '+target);await ctx.close();}
 else console.log('old save: NOT tested (no file given)');
 await b.close();srv.close();
 console.log(reached+' localities reached by clicking in 14 countries; '+views+' map views checked');
 if(fails.length){console.log(fails.length+' problem(s)');process.exit(1);}console.log('Country map QA OK.');})();
