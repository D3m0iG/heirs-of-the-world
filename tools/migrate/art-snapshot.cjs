'use strict';
// Records, for every painted asset the game can show, a fingerprint of the image BYTES the player would see.
// Works on both layouts (base64 data URIs inside JS, or image files referenced by URL) so a migration can be proven lossless.
// Usage: node tools/migrate/art-snapshot.cjs <out.json> [--repo=PATH]
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const arg=process.argv.slice(2);const out=arg.find(a=>!a.startsWith('--'));const REPO=(arg.find(a=>a.startsWith('--repo='))||'').slice(7)||path.join(__dirname,'..','..');
function snapshot(repo){
  const ctx={console};ctx.window=ctx;vm.createContext(ctx);
  ctx.HOTWVisual={custom:{scenes:{},homes:{},vehicles:{},places:{},space:{},garments:{},events:{},buildings:{}}};
  const html=fs.readFileSync(path.join(repo,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).filter(s=>s.startsWith('assets/'));
  for(const s of scripts)vm.runInContext(fs.readFileSync(path.join(repo,s),'utf8'),ctx,{filename:s});
  const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
  const bytesOf=v=>{if(typeof v!=='string')return null;if(v.startsWith('data:image/'))return Buffer.from(v.slice(v.indexOf(',')+1),'base64');const f=path.join(repo,v);if(!fs.existsSync(f))return Buffer.alloc(0);return fs.readFileSync(f);};
  const res={hoa:[],custom:{}};
  const A=vm.runInContext('typeof HOA_ASSETS==="undefined"?[]:HOA_ASSETS',ctx);
  A.forEach(v=>res.hoa.push(sha(bytesOf(v))));
  const mime=v=>v.startsWith('data:image/')?v.slice(11,v.indexOf(';')):path.extname(v).slice(1);
  for(const [g,obj] of Object.entries(ctx.HOTWVisual.custom))for(const [k,v] of Object.entries(obj)){
    const src=typeof v==='string'?v:v&&v.src;const extra=typeof v==='string'?null:Object.assign({},v,{src:undefined});
    const b=bytesOf(src);res.custom[g+'/'+k]={sha:b?sha(b):null,bytes:b?b.length:0,type:mime(src||''),extra};}
  return res;
}
if(require.main===module){
const r=snapshot(REPO);const missing=r.hoa.filter(h=>h===crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex')).length+Object.values(r.custom).filter(v=>!v.bytes).length;
if(out)fs.writeFileSync(out,JSON.stringify(r,null,1));
console.log('HOA_ASSETS: '+r.hoa.length+', painted pack entries: '+Object.keys(r.custom).length+', empty/missing: '+missing+(out?' -> '+out:''));
if(missing)process.exit(1);
}
module.exports={snapshot};
