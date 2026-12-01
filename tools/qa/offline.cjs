'use strict';
// Offline + update QA over http://127.0.0.1 (service workers need a secure context; localhost qualifies).
//  1. first visit installs the service worker and precaches EVERY listed file (including all pictures)
//  2. with the network cut, the game reloads and every visible picture still loads
//  3. a new build (new cache name) is offered, not forced; applying it keeps the save and removes the old cache
// Usage: node tools/qa/offline.cjs <fixturesDir> [--from=PATH]   (needs Playwright + Chrome)
//   --from=PATH  start from an OLDER checkout (e.g. a worktree of main) and update to this repo: a real upgrade test
const FROM=((process.argv.find(a=>a.startsWith('--from='))||'').slice(7))||'';
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: offline QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const REPO=path.join(__dirname,'..','..');const FIX=path.join(process.argv[2]||'','fixtures');
const save=fs.readFileSync(path.join(FIX,'modern.json'),'utf8');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
let root=FROM||REPO;const hits=[];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}hits.push(p);r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-cache'});r.end(fs.readFileSync(f));});
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
function copyBuild(dst,bump){fs.mkdirSync(dst,{recursive:true});for(const e of fs.readdirSync(REPO)){if(['.git','tests','tools','docs','node_modules'].includes(e))continue;fs.cpSync(path.join(REPO,e),path.join(dst,e),{recursive:true});}
  const sp=path.join(dst,'sw.js');fs.writeFileSync(sp,fs.readFileSync(sp,'utf8').replace(/const CACHE = '([^']+)'/,(m,c)=>"const CACHE = '"+c+"-next'"));}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hotw-next-'));const next=FROM?REPO:path.join(tmp,'next');if(!FROM)copyBuild(next);const NEWCACHE=FROM?fs.readFileSync(path.join(REPO,'sw.js'),'utf8').match(/const CACHE = '([^']+)'/)[1]:null;
 const swSrc=fs.readFileSync(path.join(FROM||REPO,'sw.js'),'utf8');const FILES=JSON.parse(swSrc.match(/^const FILES = (\[.*\]);$/m)[1]);const CACHE=swSrc.match(/const CACHE = '([^']+)'/)[1];
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.addInitScript(s=>{try{if(!localStorage.getItem('heirs-of-the-world-ai-v1')&&!sessionStorage.getItem('seeded')){localStorage.setItem('heirs-of-the-world-ai-v1',s);sessionStorage.setItem('seeded','1');}}catch(e){}},save);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base,{waitUntil:'load'});
 // 1. install + precache
 await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller||false,null,{timeout:60000}).catch(()=>{});
 await p.evaluate(()=>navigator.serviceWorker.ready);
 let cached=0;for(let i=0;i<120;i++){cached=await p.evaluate(async c=>{const k=await caches.open(c);return (await k.keys()).length;},CACHE);if(cached>=FILES.length)break;await p.waitForTimeout(500);}
 ok(cached===FILES.length,'precache holds all '+FILES.length+' files (found '+cached+') under cache name '+CACHE);
 const seen=await p.evaluate(()=>localStorage.getItem('heirs-of-the-world-ai-v1'));ok(seen&&seen.length>1000,'a save is present before the update test');
 // 2. offline reload
 await ctx.setOffline(true);hits.length=0;await p.reload({waitUntil:'load'});
 const st=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,600));const imgs=[...document.images];await Promise.all(imgs.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,5000);})));return{tabs:document.querySelectorAll('nav.tabs button').length,imgs:imgs.length,broken:imgs.filter(i=>!i.naturalWidth).length};});
 ok(st.tabs>=4,'offline: the game starts ('+st.tabs+' tabs)');ok(st.imgs>0&&st.broken===0,'offline: '+st.imgs+' pictures on the Life screen, '+st.broken+' broken');
 for(const t of ['estate','realm','family']){await p.evaluate(t=>{const x=document.querySelector('nav.tabs button[data-v="'+t+'"]');if(x)x.click();},t);await p.waitForTimeout(400);const r=await p.evaluate(async()=>{const imgs=[...document.images];await Promise.all(imgs.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,4000);})));return{n:imgs.length,bad:imgs.filter(i=>!i.naturalWidth).length};});ok(r.bad===0,'offline: '+t+' tab, '+r.n+' pictures, '+r.bad+' broken');}
 ok(errs.length===0,'no script errors offline'+(errs.length?': '+errs[0]:''));
 await ctx.setOffline(false);
 // 3. update: serve the "next" build
 root=next;await p.goto(base,{waitUntil:'load'});
 const offered=await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();for(let i=0;i<120;i++){if(reg.waiting)break;await new Promise(r=>setTimeout(r,500));}return {waiting:!!reg.waiting,banner:!document.getElementById('hoa-update').hidden};});
 ok(offered.waiting,'update: new worker installed and waiting (not forced on the player)');ok(offered.banner,'update: the update banner is shown');
 const keysMid=await p.evaluate(()=>caches.keys());ok(keysMid.includes(CACHE)&&keysMid.includes(NEWCACHE||CACHE+'-next'),'update: old and new caches coexist until the player agrees ('+keysMid.join(', ')+')');
 await p.evaluate(()=>document.getElementById('hoa-apply').click());await p.waitForLoadState('load');await p.waitForTimeout(2500);
 const after=await p.evaluate(async()=>({keys:await caches.keys(),save:localStorage.getItem('heirs-of-the-world-ai-v1'),tabs:document.querySelectorAll('nav.tabs button').length}));
 ok(after.keys.length===1&&after.keys[0]===(NEWCACHE||CACHE+'-next'),'update: old cache removed, only '+after.keys.join(', ')+' remains');
 ok(after.save===seen,'update: the save is byte-for-byte unchanged');ok(after.tabs>=4,'update: the game runs after the reload');
 await b.close();srv.close();fs.rmSync(tmp,{recursive:true,force:true});
 console.log(fails?fails+' FAILED':'offline + update QA: all checks passed');process.exit(fails?1:0);})();
