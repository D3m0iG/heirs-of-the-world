'use strict';
// Builds the service worker precache list from what the game really loads, so a file can never be forgotten.
// Usage: node tools/build/sw-files.cjs            -> prints the list
//        node tools/build/sw-files.cjs --write    -> rewrites the FILES line in sw.js
const fs=require('node:fs'),path=require('node:path');
const REPO=path.join(__dirname,'..','..');
function expected(){
  const html=fs.readFileSync(path.join(REPO,'index.html'),'utf8');
  const list=['index.html'];
  for(const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g))list.push(m[1]);
  for(const m of html.matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon)"[^>]+href="([^"]+)"/g))list.push(m[1]);
  for(const m of html.matchAll(/<script src="([^"]+)"/g))list.push(m[1]);
  list.push('manifest.webmanifest','icon-192.png','icon-512.png');
  const img=path.join(REPO,'assets','img');
  if(fs.existsSync(img))for(const f of fs.readdirSync(img).sort())list.push('assets/img/'+f);
  return [...new Set(list)].map(p=>'./'+p.replace(/^\.\//,''));
}
function render(list){return 'const FILES = '+JSON.stringify(list)+';';}
if(require.main===module){
  const list=expected();
  if(process.argv.includes('--write')){const p=path.join(REPO,'sw.js');const src=fs.readFileSync(p,'utf8');if(!/^const FILES = \[.*\];$/m.test(src))throw new Error('FILES line not found in sw.js');fs.writeFileSync(p,src.replace(/^const FILES = \[.*\];$/m,()=>render(list)));console.log('sw.js: '+list.length+' precache entries written');}
  else console.log(list.join('\n'));
}
module.exports={expected,render};
