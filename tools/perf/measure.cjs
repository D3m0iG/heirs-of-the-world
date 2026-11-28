'use strict';
// Startup and runtime measurements in headless Chrome served over http://127.0.0.1 with gzip (like GitHub Pages).
// Profiles throttle network and CPU through the DevTools protocol. These are SIMULATED conditions on one machine, not real devices:
// compare before/after on the same machine, never quote them as phone figures.
// Usage: node tools/perf/measure.cjs [outFile.json] [--repo=PATH] [--quick]    Needs Playwright + Chrome (env CHROME_PATH).
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: performance measurements were NOT run.');process.exit(2);}
const http=require('http'),zlib=require('zlib'),fs=require('fs'),path=require('path'),os=require('os');
const args=process.argv.slice(2);const outFile=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-perf.json');
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');const QUICK=args.includes('--quick');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
function serve(){return new Promise(res=>{const gz=new Map();const srv=http.createServer((req,rsp)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){rsp.writeHead(404);rsp.end('nf');return;}
  const ext=path.extname(f);const raw=fs.readFileSync(f);const h={'content-type':MIME[ext]||'application/octet-stream','cache-control':'no-cache'};
  if(/\.(js|css|html|json|webmanifest)$/.test(f)&&(req.headers['accept-encoding']||'').includes('gzip')){if(!gz.has(f))gz.set(f,zlib.gzipSync(raw,{level:6}));h['content-encoding']='gzip';rsp.writeHead(200,h);rsp.end(gz.get(f));}else{rsp.writeHead(200,h);rsp.end(raw);}});
 srv.listen(0,'127.0.0.1',()=>res({srv,port:srv.address().port}));});}
const PROFILES={unthrottled:{down:-1,up:-1,lat:0,cpu:1},'4g-like':{down:1.6e6/8,up:0.75e6/8,lat:150,cpu:4},'slow-3g-like':{down:0.4e6/8,up:0.4e6/8,lat:400,cpu:4}};
(async()=>{const {srv,port}=await serve();const base=`http://127.0.0.1:${port}/`;
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-precise-memory-info']});
 const out={repo:REPO,when:new Date().toISOString(),note:'simulated throttling on one machine; compare before/after only',profiles:{}};
 for(const [name,pr] of Object.entries(PROFILES)){if(QUICK&&name==='slow-3g-like')continue;
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'allow'});const page=await ctx.newPage();const cdp=await ctx.newCDPSession(page);
  await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,downloadThroughput:pr.down,uploadThroughput:pr.up,latency:pr.lat});await cdp.send('Emulation.setCPUThrottlingRate',{rate:pr.cpu});
  let bytes=0,reqs=0;cdp.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength;reqs++;});
  const t0=Date.now();await page.goto(base,{waitUntil:'commit',timeout:600000});
  await page.waitForFunction(()=>{const a=document.getElementById('app');return a&&a.children.length>0;},null,{timeout:600000,polling:100});const tRender=Date.now()-t0;
  await page.waitForLoadState('load',{timeout:600000});const tLoad=Date.now()-t0;
  const heap=await page.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null);
  const r={firstRenderMs:tRender,loadEventMs:tLoad,transferredMB:+(bytes/1048576).toFixed(2),requests:reqs,heapMB:heap};
  // start a game through the UI and time it, then switch tabs
  await page.evaluate(()=>{document.querySelector('#f-start button[type=submit]').click();});await page.waitForSelector('nav.tabs',{timeout:60000});
  for(let i=0;i<10;i++){if(!(await page.evaluate(()=>{const v=document.getElementById('veil');return v&&!v.hidden;})))break;await page.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await page.waitForTimeout(60);}
  r.tabSwitchMs=await page.evaluate(async()=>{const o={};for(const t of ['family','estate','realm','chron','life']){const b=document.querySelector('nav.tabs button[data-v="'+t+'"]');const s=performance.now();b.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));o[t]=Math.round(performance.now()-s);}return o;});
  if(name!=='slow-3g-like'){ // 25 years of play through the UI: time and heap growth
   const h0=await page.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1048576));const s=Date.now();let years=0;
   for(let y=0;y<(QUICK?8:25);y++){const ok=await page.evaluate(()=>{const v=document.getElementById('veil');if(v&&!v.hidden){const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q){q.click();return 'sheet';}}const c=document.querySelector('.cta .primary');if(c&&!c.disabled){c.click();return 'year';}return 'none';});if(ok==='year')years++;await page.waitForTimeout(25);if(ok==='none')break;}
   for(let i=0;i<40;i++){const open=await page.evaluate(()=>{const v=document.getElementById('veil');if(v&&!v.hidden){const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();return true;}return false;});if(!open)break;await page.waitForTimeout(25);}
   r.session={yearsPlayed:years,ms:Date.now()-s,heapStartMB:h0,heapEndMB:await page.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1048576))};}
  // warm revisit (service worker + cache), only measured when the worker is active
  const swReady=await page.evaluate(async()=>{if(!('serviceWorker' in navigator))return false;try{await Promise.race([navigator.serviceWorker.ready,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),name==='slow-3g-like'?240000:60000))]);return true;}catch(e){return false;}});
  r.serviceWorkerActive=swReady;
  if(swReady){await page.waitForTimeout(500);const p2=await ctx.newPage();const c2=await ctx.newCDPSession(p2);await c2.send('Network.enable');await c2.send('Network.emulateNetworkConditions',{offline:false,downloadThroughput:pr.down,uploadThroughput:pr.up,latency:pr.lat});await c2.send('Emulation.setCPUThrottlingRate',{rate:pr.cpu});
   let b2=0;c2.on('Network.loadingFinished',e=>{b2+=e.encodedDataLength;});const s2=Date.now();await p2.goto(base,{waitUntil:'commit',timeout:600000});await p2.waitForFunction(()=>{const a=document.getElementById('app');return a&&a.children.length>0;},null,{timeout:600000,polling:50});r.revisitFirstRenderMs=Date.now()-s2;r.revisitNetworkMB=+(b2/1048576).toFixed(2);await p2.close();}
  out.profiles[name]=r;await ctx.close();console.log(name,JSON.stringify(r));}
 await b.close();srv.close();fs.writeFileSync(outFile,JSON.stringify(out,null,1));console.log('written',outFile);
})();
