'use strict';
// One-off, reproducible migration (Beta 0.4.4): moves every base64 image out of the JavaScript packs into real files.
//   assets/part-00..15.js        -> assets/hoa-assets.js   (HOA_ASSETS = list of file URLs, same order/indexes)
//   assets/painterly-*.js        -> same code, but each "data:image/..;base64,.." chain is now "assets/img/<sha>.<ext>"
// Image bytes are written untouched (no re-encoding), named by content hash so identical pictures share one file.
// Usage: node tools/migrate/extract-assets.cjs [--repo=PATH]     (idempotent: already-migrated files are left alone)
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const REPO=((process.argv.find(a=>a.startsWith('--repo='))||'').slice(7))||path.join(__dirname,'..','..');
const AS=path.join(REPO,'assets'),IMG=path.join(AS,'img');fs.mkdirSync(IMG,{recursive:true});
const CHAIN=/"data:image\/(webp|png|jpeg);base64,"((?:\s*\+\s*"[A-Za-z0-9+\/=]*")*)/g;
let written=0,reused=0,bytes=0;
function store(type,b64){const buf=Buffer.from(b64,'base64');const h=crypto.createHash('sha256').update(buf).digest('hex').slice(0,16);const ext=type==='jpeg'?'jpg':type;const name=h+'.'+ext;const f=path.join(IMG,name);
  if(fs.existsSync(f)){reused++;}else{fs.writeFileSync(f,buf);written++;bytes+=buf.length;}return 'assets/img/'+name;}
// 1) painterly packs: swap the data URI chain for a URL string, keep every other character of the file
for(const f of fs.readdirSync(AS).filter(f=>/^painterly-.*\.js$/.test(f))){
  const p=path.join(AS,f),src=fs.readFileSync(p,'utf8');let n=0;
  const out=src.replace(CHAIN,(m,type,rest)=>{n++;const body=(m.match(/"([A-Za-z0-9+\/=]*)"/g)||[]).map(s=>s.slice(1,-1)).join('');return JSON.stringify(store(type,body));});
  if(n){fs.writeFileSync(p,out);console.log(f+': '+n+' images -> files ('+Math.round(src.length/1024)+' KB -> '+Math.round(out.length/1024)+' KB)');}
}
// 2) numbered parts -> one small list file (index positions are referenced by core.js and game.js, so order is preserved)
const parts=fs.readdirSync(AS).filter(f=>/^part-\d+\.js$/.test(f)).sort();
if(parts.length){const urls=[];for(const f of parts){const src=fs.readFileSync(path.join(AS,f),'utf8');const re=/HOA_ASSETS\.push\(((?:\s*"data:image\/[^"]*"\s*,?)+)\);?/g;let m,n=0;
  while((m=re.exec(src))){const each=/"data:image\/(webp|png|jpeg);base64,([^"]*)"/g;let e;while((e=each.exec(m[1]))){urls.push(store(e[1],e[2]));n++;}}
  const stray=src.replace(re,'').replace(/var HOA_ASSETS = \[\];?/,'').trim();if(stray)throw new Error(f+': unexpected content outside HOA_ASSETS.push: '+stray.slice(0,80));console.log(f+': '+n+' images');}
  fs.writeFileSync(path.join(AS,'hoa-assets.js'),'/* Painted portraits, scenes and heirloom art. Index positions are referenced by core.js and game.js: do not reorder. */\nvar HOA_ASSETS = '+JSON.stringify(urls,null,1)+';\n');
  for(const f of parts)fs.unlinkSync(path.join(AS,f));
  // index.html: replace the sixteen part tags with the one list file
  const ip=path.join(REPO,'index.html');let html=fs.readFileSync(ip,'utf8');const tags=/(?:<script src="assets\/part-\d+\.js"><\/script>\n?)+/;if(!tags.test(html))throw new Error('index.html: part script tags not found');
  html=html.replace(tags,'<script src="assets/hoa-assets.js"></script>\n');fs.writeFileSync(ip,html);console.log('assets/hoa-assets.js: '+urls.length+' entries; index.html updated');}
console.log('files written: '+written+', reused (identical bytes): '+reused+', '+(bytes/1048576).toFixed(2)+' MB of image data');
