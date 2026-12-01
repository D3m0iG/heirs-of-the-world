'use strict';
// Tablet/desktop QA (browser): column width, action columns, whether the first row of action tiles is fully visible above the fixed bars,
// whether the bottom bars line up with the column, and horizontal overflow, at tablet/laptop/desktop sizes. Exit 1 on a problem.
// Usage: node tools/qa/wide-metrics.cjs [outDir] [--repo=PATH] [--no-fail]  (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: wide metrics were NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path');
const args=process.argv.slice(2);const Q=args.find(a=>!a.startsWith('--'))||path.join(os.tmpdir(),'hotw-qa');
const REPO=(args.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');
const VPS=[[768,1024],[1024,768],[1280,800],[1366,768],[1920,1080]];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const rows=[],problems=[];
 for(const fx of ['medieval','modern','ruler']){const save=fs.readFileSync(path.join(Q,'fixtures',fx+'.json'),'utf8');
  for(const [w,h] of VPS){const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addInitScript(s=>localStorage.setItem('heirs-of-the-world-ai-v1',s),save);
   const p=await ctx.newPage();await p.goto('file://'+path.join(REPO,'index.html'));await p.waitForTimeout(250);
   for(let i=0;i<10;i++){const st=await p.evaluate(()=>{const v=document.getElementById('veil');return !v||v.hidden?0:1;});if(!st)break;await p.evaluate(()=>{const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not(:disabled)');if(q)q.click();});await p.waitForTimeout(50);}
   await p.evaluate(()=>scrollTo(0,0));
   const m=await p.evaluate(()=>{const q=s=>document.querySelector(s),r=e=>e.getBoundingClientRect();const app=q('#app')||q('.app'),cta=q('.cta-in'),tabs=q('.tabs-in');
    const tiles=[...document.querySelectorAll('.v5-actiongrid .v5-action')];const barTop=Math.min(...[q('.cta'),q('nav.tabs')].filter(Boolean).map(e=>r(e).top));
    const tops=[...new Set(tiles.map(t=>Math.round(r(t).top)))].sort((a,b)=>a-b);const firstRow=tiles.filter(t=>Math.round(r(t).top)===tops[0]);
    return {col:Math.round(r(app).width),cols:firstRow.length,tiles:tiles.length,firstRowBottom:firstRow.length?Math.round(Math.max(...firstRow.map(t=>r(t).bottom))):null,barTop:Math.round(barTop),
     ctaL:cta?Math.round(r(cta).left):null,ctaR:cta?Math.round(r(cta).right):null,tabsL:tabs?Math.round(r(tabs).left):null,tabsR:tabs?Math.round(r(tabs).right):null,appL:Math.round(r(app).left),appR:Math.round(r(app).right),over:document.documentElement.scrollWidth-innerWidth};});
   const vis=m.firstRowBottom!==null&&m.firstRowBottom<=m.barTop;const aligned=Math.abs(m.tabsL-m.appL)<=2&&Math.abs(m.tabsR-m.appR)<=2;
   rows.push({fx,w,h,...m,visible:vis,aligned});
   if(!vis)problems.push(`${fx} ${w}x${h}: first row of actions not fully visible (bottom ${m.firstRowBottom} vs bars ${m.barTop})`);
   if(!aligned)problems.push(`${fx} ${w}x${h}: bottom tabs (${m.tabsL}-${m.tabsR}) not aligned with the column (${m.appL}-${m.appR})`);
   if(m.over>1)problems.push(`${fx} ${w}x${h}: horizontal overflow ${m.over}px`);
   await ctx.close();}}
 await b.close();
 for(const r of rows)console.log(`${r.fx.padEnd(8)} ${String(r.w).padStart(4)}x${String(r.h).padEnd(4)} column ${String(r.col).padStart(4)}px  action columns ${r.cols}  first row bottom ${String(r.firstRowBottom).padStart(4)} / bars ${r.barTop}  ${r.visible?'visible':'HIDDEN'}  ${r.aligned?'aligned':'MISALIGNED'}`);
 if(problems.length&&!args.includes('--no-fail')){console.log('PROBLEMS:\n'+problems.join('\n'));process.exit(1);}console.log(problems.length?problems.length+' problems (--no-fail)':'Wide layout QA OK.');})();
