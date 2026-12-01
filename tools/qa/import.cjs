'use strict';
// Browser check of loading saves: a damaged code is refused and the current game is untouched; a good code replaces it,
// keeps the replaced game as a backup, and "Restore the previous game" swaps back.
// Usage: node tools/qa/import.cjs [outDir]  (run tools/qa/fixtures.cjs with the same outDir first). Needs Playwright + Chrome.
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright is not installed: import QA was NOT run.');process.exit(2);}
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('node:assert/strict');
const {REPO}=require('../../tests/helpers/engine.cjs');
const Q=process.argv[2]||path.join(os.tmpdir(),'hotw-qa');
const fx=n=>fs.readFileSync(path.join(Q,'fixtures',n+'.json'),'utf8');
const code=json=>'HOTW1:'+Buffer.from(json,'utf8').toString('base64');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
 const ctx=await b.newContext({viewport:{width:390,height:844}});
 const medieval=fx('medieval'),modern=fx('modern');
 await ctx.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(k,v);sessionStorage.setItem('seeded','1');}},['heirs-of-the-world-ai-v1',medieval]);
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto('file://'+path.join(REPO,'index.html'));await page.waitForTimeout(300);
 const dismiss=async()=>{for(let i=0;i<10;i++){const st=await page.evaluate(()=>{const v=document.getElementById('veil');if(!v||v.hidden)return 0;if(document.getElementById('sv-in'))return 0;const q=document.querySelector('#sheet button.primary')||document.querySelector('#sheet button:not([disabled])');q&&q.click();return 1;});if(!st)break;await page.waitForTimeout(60);}};
 const year=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1')).year);
 const openSave=async()=>{await dismiss();await page.evaluate(()=>document.querySelector('[data-a="menu"]').click());await page.waitForTimeout(60);await page.evaluate(()=>document.querySelector('[data-a="savesheet"]').click());await page.waitForTimeout(60);};
 const load=async text=>{await page.evaluate(t=>{document.getElementById('sv-in').value=t;document.querySelector('[data-a="importsave"]').click();},text);await page.waitForTimeout(150);};
 const y0=await year();
 // 1. damaged code: remove the character's name and the gold
 const dmg=JSON.parse(modern);delete dmg.gold;dmg.p.name='';
 await openSave();await load(code(JSON.stringify(dmg)));
 const msg=await page.evaluate(()=>{const n=document.querySelector('#sheet .note.k-bad');return n?n.textContent:null;});
 assert.ok(msg&&/incomplete or damaged/.test(msg),'damaged save must be refused with a message, got: '+msg);
 assert.equal(await year(),y0,'current game must be untouched after a refused load');
 assert.equal(await page.evaluate(()=>localStorage.getItem('heirs-of-the-world-ai-v1-backup')),null,'no backup is made for a refused load');
 // 2. good code replaces the game and keeps a backup
 await load(code(modern));
 const y1=await year();assert.notEqual(y1,y0,'good load must replace the game');
 const bk=await page.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1-backup')).year);assert.equal(bk,y0,'backup must hold the replaced game');
 // 3. restore swaps back
 await openSave();
 const restore=await page.evaluate(()=>!!document.querySelector('[data-a="restorebackup"]'));assert.ok(restore,'restore button must be offered');
 await page.evaluate(()=>document.querySelector('[data-a="restorebackup"]').click());await page.waitForTimeout(150);
 assert.equal(await year(),y0,'restore must bring the previous game back');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('heirs-of-the-world-ai-v1-backup')).year),y1,'restore swaps, so the loaded game is now the backup');
 assert.deepEqual(errs,[],'no page errors');
 await b.close();console.log('import: damaged code refused, good code backed up, restore swaps back');
})().catch(e=>{console.error(e);process.exit(1);});
