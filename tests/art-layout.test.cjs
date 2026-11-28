'use strict';
// Beta 0.4.4: pictures are real files (not base64 inside JS) and the offline precache list is complete.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert');
const {expected}=require('../tools/build/sw-files.cjs');
const {snapshot}=require('../tools/migrate/art-snapshot.cjs');
const REPO=path.join(__dirname,'..');let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const AS=path.join(REPO,'assets'),IMG=path.join(AS,'img');
// 1. no JavaScript file carries image data any more
for(const f of fs.readdirSync(AS).filter(f=>f.endsWith('.js'))){const src=fs.readFileSync(path.join(AS,f),'utf8');ok(!/base64,/.test(src),f+' still contains base64 data');ok(src.length<100*1024,f+' is unexpectedly large ('+src.length+' bytes)');}
for(const f of ['core.js','game.js','world-visual.js'])ok(!/data:image\/(webp|png);base64,[A-Za-z0-9+\/]{200}/.test(fs.readFileSync(path.join(REPO,f),'utf8')),f+' embeds an image');
// 2. every picture the game can show resolves to a real, valid image file
const snap=snapshot(REPO);
ok(snap.hoa.length===208,'HOA_ASSETS must keep 208 entries (indexes are referenced by core.js and game.js), got '+snap.hoa.length);
ok(Object.keys(snap.custom).length>=115,'painted pack entries missing');
const magic=b=>b.slice(0,4).toString('latin1')==='RIFF'&&b.slice(8,12).toString('latin1')==='WEBP'?'webp':b[0]===0x89&&b.slice(1,4).toString('latin1')==='PNG'?'png':'?';
const used=new Set();const vm=require('node:vm');
const files=fs.readdirSync(IMG);
for(const f of files){const b=fs.readFileSync(path.join(IMG,f));const ext=path.extname(f).slice(1);ok(magic(b)===ext,f+': extension '+ext+' does not match content '+magic(b));ok(/^[0-9a-f]{16}\.(webp|png)$/.test(f),'unexpected file name '+f);}
// every file is referenced; every reference exists
const refs=new Set();for(const f of fs.readdirSync(AS).filter(f=>f.endsWith('.js')))for(const m of fs.readFileSync(path.join(AS,f),'utf8').matchAll(/assets\/img\/[0-9a-f]{16}\.(?:webp|png)/g))refs.add(m[0]);
for(const r of refs)ok(fs.existsSync(path.join(REPO,r)),'missing file '+r);
for(const f of files)ok(refs.has('assets/img/'+f),'orphan image file '+f);
// 3. offline precache = everything the page loads
const sw=fs.readFileSync(path.join(REPO,'sw.js'),'utf8');const m=sw.match(/^const FILES = (\[.*\]);$/m);ok(m,'FILES line missing in sw.js');
const FILES=JSON.parse(m[1]);const want=expected();
ok(JSON.stringify(FILES)===JSON.stringify(want),'sw.js FILES is out of date: run node tools/build/sw-files.cjs --write');
for(const p of FILES)ok(fs.existsSync(path.join(REPO,p)),'precache entry does not exist: '+p);
ok(!/painterly-scenes\.js/.test(sw.replace(/^const FILES = .*$/m,'')),'the old network-first special case should be gone');
ok(/caches\.open\(CACHE\)/.test(sw)&&/PREFIX/.test(sw),'versioned cache logic missing');
console.log('art layout: '+n+' checks passed ('+files.length+' image files, '+FILES.length+' precache entries)');
