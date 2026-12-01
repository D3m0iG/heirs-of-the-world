'use strict';
// Screenshots of the main screens in every era (fixtures from era-fixtures.cjs) for before/after pixel comparison.
// Waits until every image has loaded and decoded. Usage: node tools/qa/era-shots.cjs <fixturesDir> <shotsDir> [--repo=PATH] [--width=390]
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: era shots were NOT taken.');process.exit(2);}
const fs=require('fs'),path=require('path'),http=require('http');
const args=process.argv.slice(2);const FIX=path.join(args[0],'fixtures'),OUT=args[1];fs.mkdirSync(OUT,{recursive:true});
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');const W=Number((args.find(a=>a.startsWith('--width='))||'').slice(8))||390;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const eras=fs.readdirSync(FIX).filter(f=>/^era-.*\.json$/.test(f)||['medieval.json','modern.json','ruler.json'].includes(f));let shots=0,failed=[];
 for(const f of eras){const id=f.replace(/\.json$/,'');const save=fs.readFileSync(path.join(FIX,f),'utf8');
  const ctx=await b.newContext({viewport:{width:W,height:844},serviceWorkers:'block'});await ctx.addInitScript(s=>{try{localStorage.setItem('heirs-of-the-world-ai-v1',s);}catch(e){}},save);
  const p=await ctx.newPage();await p.goto(base,{waitUntil:'load'});
  const settle=async()=>{for(let i=0;i<14;i++){const open=await p.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;});if(!open)break;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);}
   await p.evaluate(async()=>{const imgs=[...document.images];await Promise.all(imgs.map(i=>i.complete&&i.naturalWidth?0:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true});setTimeout(r,8000);})));await Promise.all(imgs.map(i=>i.decode?i.decode().catch(()=>0):0));});await p.waitForTimeout(250);};
  const shot=async(name)=>{try{await settle();await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:path.join(OUT,id+'-'+name+'.png'),fullPage:true});shots++;}catch(e){failed.push(id+'-'+name+': '+e.message.slice(0,80));}};
  await settle();await shot('life');
  for(const t of ['family','estate','realm','chron']){await p.evaluate(t=>{const x=document.querySelector('nav.tabs button[data-v="'+t+'"]');if(x)x.click();},t);await p.waitForTimeout(80);await shot(t);
   if(t!=='chron'){const panes=await p.evaluate(()=>[...document.querySelectorAll('[data-a="v5pane"]')].map(x=>x.dataset.v));
    for(const pn of (t==='realm'?['map','living','territory','technology','space','standing']:panes)){const ok=await p.evaluate(id=>{const click=i=>{const x=document.querySelector('[data-a="v5pane"][data-v="'+i+'"]');if(x){x.click();return true;}return false;};if(click(id))return true;for(const g of [...document.querySelectorAll('.realm-groups button')].map(x=>x.dataset.v)){click(g);if(click(id))return true;}return false;},pn);if(ok){await p.waitForTimeout(60);await shot(t+'-'+pn);}}}}
  // a settlement sheet and the menu
  await p.evaluate(()=>{document.querySelector('nav.tabs button[data-v="realm"]').click();});await p.waitForTimeout(60);await p.evaluate(()=>{const x=document.querySelector('[data-a="v5pane"][data-v="map"]');if(x)x.click();});await p.waitForTimeout(60);
  const opened=await p.evaluate(()=>{const g=document.querySelector('g[data-a="town"],[data-a="town"]');if(g){g.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true;}return false;});if(opened){await p.waitForTimeout(100);await shot('town');await p.keyboard.press('Escape');}
  await p.evaluate(()=>document.querySelector('[data-a="menu"]').click());await p.waitForTimeout(80);await shot('menu');
  await ctx.close();}
 await b.close();srv.close();console.log(eras.length+' fixtures, '+shots+' screenshots at '+W+' px'+(failed.length?', '+failed.length+' failed: '+failed.slice(0,3).join(' | '):''));if(failed.length)process.exit(1);})();
