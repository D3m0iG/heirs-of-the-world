'use strict';
// Browser journeys (Beta 0.5): real players' paths through the UI, with no console/page errors, no browser dialogs.
//  J1 new game on three dates -> play ~25 years only by clicking (work, pass the year, answer every event, choose heirs)
//  J2 every tab and every sub-section opens; J3 save code -> new browser profile -> load -> same game; J4 reload keeps the game
// Randomness is seeded (Math.random replaced before the page loads), so a run is reproducible: --seed=N (default 1).
// Usage: node tools/qa/journey.cjs [--repo=PATH] [--years=25] [--seed=1]   (needs Playwright + Chrome; env CHROME_PATH)
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: journeys were NOT run.');process.exit(2);}
const path=require('path'),http=require('http'),fs=require('fs');
const args=process.argv.slice(2);const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');const YEARS=Number((args.find(a=>a.startsWith('--years='))||'').slice(8))||25;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(REPO,p);if(!f.startsWith(REPO)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f));});
const SEED=Number((args.find(a=>a.startsWith('--seed='))||'').slice(7))||1;
const KEY='heirs-of-the-world-ai-v1';let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const saved=p=>p.evaluate(k=>{try{const o=JSON.parse(localStorage.getItem(k));return o&&{year:o.year,gen:o.gen,house:o.house,phase:o.phase,name:o.p&&o.p.name,gold:o.gold,start:o.start};}catch(e){return null;}},KEY);
async function newGame(p,base,scn){await p.goto(base);await p.waitForSelector('#f-start');await p.evaluate(sc=>{const i=document.querySelector('input[name="scn"][value="'+sc+'"]');i.checked=true;i.dispatchEvent(new Event('change',{bubbles:true}));const n=document.querySelector('#f-start input[name="house"],#f-start input[type=text]');},scn);
  await p.evaluate(()=>document.querySelector('#f-start button[type=submit]').click());await p.waitForSelector('nav.tabs',{timeout:5000});}
async function settle(p){for(let i=0;i<30;i++){const did=await p.evaluate(()=>{const click=sel=>{const b=[...document.querySelectorAll(sel)].find(x=>!x.disabled&&x.offsetParent!==null);if(b){b.click();return true;}return false;};return click('[data-a="event"]')||click('[data-a="heir"]')||click('[data-a="talent"]')||click('[data-a="notice"]')||click('[data-a="v9dismiss"]')||(!document.getElementById('veil').hidden&&click('#sheet [data-a="close"]'));});if(!did)break;await p.waitForTimeout(20);}}
async function playOn(p,years){
  const s0=await saved(p);let guard=0,stuck=0,lastSig='';
  while(guard++<years*40){
    const s=await saved(p);if(!s)return {ok:false,why:'no save'};if(s.phase==='end')return {ok:true,ended:true,s};if(s.year>=s0.year+years)return {ok:true,s};
    const did=await p.evaluate(()=>{
      const click=sel=>{const b=[...document.querySelectorAll(sel)].find(x=>!x.disabled&&x.offsetParent!==null);if(b){b.click();return sel;}return null;};
      return click('#sheet [data-a="event"]')||click('[data-a="event"]')||click('#sheet [data-a="heir"]')||click('[data-a="heir"]')||click('#sheet [data-a="talent"]')||click('[data-a="notice"]')||click('[data-a="v9dismiss"]')||click('#sheet [data-a="pick"]')||(!document.getElementById('veil').hidden&&click('#sheet [data-a="close"]'))||click('[data-a="act"][data-v="match"]')||click('[data-a="act"][data-v="child"]')||click('[data-a="act"][data-v="work"]')||click('[data-a="year"]');});
    const sig=JSON.stringify(s)+did;if(sig===lastSig){if(++stuck>8)return {ok:false,why:'no progress at '+JSON.stringify(s)+' last click '+did};}else stuck=0;lastSig=sig;
    await p.waitForTimeout(15);
  }
  return {ok:false,why:'step budget used up',s:await saved(p)};
}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 let code=null,codeSave=null;
 for(const scn of ['foundation','modern','global']){
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await ctx.addInitScript(seed=>{let a=seed>>>0;Math.random=function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};},SEED);
  const p=await ctx.newPage();const errs=[];let dialogs=0;
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text()+' '+(m.location().url||''));});p.on('dialog',d=>{dialogs++;d.dismiss();});
  await newGame(p,base,scn);const s0=await saved(p);ok(s0&&s0.phase,scn+': a new game started and was saved ('+(s0&&s0.year)+')');
  if(scn==='modern'){ // J3: export the code while the dynasty is still going
    const pre=await playOn(p,8);ok(pre.ok&&!pre.ended,scn+': eight years played before exporting');await settle(p);
    await p.evaluate(()=>{const m=document.querySelector('[data-a="menu"]');if(m)m.click();});await p.waitForTimeout(80);await p.evaluate(()=>{const b=document.querySelector('[data-a="savesheet"]');if(b)b.click();});await p.waitForTimeout(80);
    code=await p.evaluate(()=>{const t=document.getElementById('sv-out');return t?t.value:'';});if(!code)console.log('DEBUG state',JSON.stringify(await saved(p)),await p.evaluate(()=>({veil:!document.getElementById('veil').hidden,sheet:document.getElementById('sheet').innerText.slice(0,200),menu:!!document.querySelector('[data-a="menu"]'),body:document.body.innerText.slice(0,200)})));codeSave=await saved(p);ok(/^HOTW1:/.test(code)&&code.length>500,'a save code was produced ('+code.length+' characters)');}
  const r=await playOn(p,YEARS);ok(r.ok,scn+': played '+((r.s&&r.s.year)-(s0&&s0.year))+' years by clicking only'+(r.ok?'':' — '+r.why)+(r.ended?' (the dynasty ended)':''));
  // J2: every tab and sub-section
  const sweep=await p.evaluate(async()=>{const out={tabs:0,panes:0};const wait=ms=>new Promise(r=>setTimeout(r,ms));
    for(const t of [...document.querySelectorAll('nav.tabs button[data-v]')].map(x=>x.dataset.v)){const x=document.querySelector('nav.tabs button[data-v="'+t+'"]');if(x){x.click();out.tabs++;await wait(30);
      for(const g of [...document.querySelectorAll('.realm-groups button')].map(x=>x.dataset.v)){const gb=document.querySelector('.realm-groups button[data-v="'+g+'"]');if(gb){gb.click();await wait(20);}
        for(const pn of [...document.querySelectorAll('[data-a="v5pane"]')].map(x=>x.dataset.v)){const pb=document.querySelector('[data-a="v5pane"][data-v="'+pn+'"]');if(pb&&!pb.disabled){pb.click();out.panes++;await wait(15);}}}
      for(const pn of [...document.querySelectorAll('[data-a="v5pane"]')].map(x=>x.dataset.v)){const pb=document.querySelector('[data-a="v5pane"][data-v="'+pn+'"]');if(pb&&!pb.disabled){pb.click();out.panes++;await wait(15);}}}}
    document.querySelector('nav.tabs button[data-v="life"]').click();return out;});
  ok(sweep.tabs>=4&&sweep.panes>=4,scn+': '+sweep.tabs+' tabs and '+sweep.panes+' sub-sections opened');
  // J4: reload keeps the game
  const before=await saved(p);await p.reload();await p.waitForSelector('nav.tabs');const after=await saved(p);ok(JSON.stringify(before)===JSON.stringify(after),scn+': reload kept the game ('+before.name+', '+before.year+')');
  const stillPlays=await playOn(p,2);ok(stillPlays.ok,scn+': still playable after the reload');
  ok(errs.length===0,scn+': no script or console errors'+(errs.length?' — '+errs[0]:''));ok(dialogs===0,scn+': no browser dialog appeared');
  await ctx.close();}
 // J3: another browser profile loads the code
 {const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base);await p.waitForSelector('#f-start');
  const opened=await p.evaluate(()=>{const m=document.querySelector('[data-a="loadsheet"]');if(m){m.click();return true;}const mm=document.querySelector('[data-a="menu"]');if(mm){mm.click();return 'menu';}return false;});await p.waitForTimeout(100);
  await p.evaluate(()=>{const b=document.querySelector('[data-a="savesheet"],[data-a="loadsheet"]');if(b&&!document.getElementById('sv-in'))b.click();});await p.waitForTimeout(100);
  await p.evaluate(c=>{const t=document.getElementById('sv-in');t.value=c;t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-a="importsave"]').click();},code);await p.waitForTimeout(300);
  const got=await saved(p);ok(got&&JSON.stringify(got)===JSON.stringify(codeSave),'the code loaded in a fresh profile gives the same game ('+(got&&got.name)+', '+(got&&got.year)+')');
  ok(errs.length===0,'no errors while importing');await ctx.close();}
 await b.close();srv.close();console.log(fails?fails+' FAILED':'journeys: all checks passed');process.exit(fails?1:0);})();
