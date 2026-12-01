'use strict';
// Loads the game engine (index.html script order, minus UI/PWA scripts and art packs) in an isolated vm context.
// No dependencies. Art bytes are irrelevant for engine checks, so HOA_ASSETS is stubbed.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const REPO=path.join(__dirname,'..','..');
// load({skip:/regex/}) leaves out scripts whose name matches (used to compare the engine with and without the AI layer)
function load(opts){
  const ctx={console,Math,Date,JSON};ctx.window=ctx;ctx.globalThis=ctx;ctx.HOA_ASSETS=Array(208).fill('');
  vm.createContext(ctx);
  const html=fs.readFileSync(path.join(REPO,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).filter(s=>!s.startsWith('assets/')&&s!=='game.js'&&s!=='pwa.js'&&!(opts&&opts.skip&&opts.skip.test(s)));
  for(const s of scripts)vm.runInContext(fs.readFileSync(path.join(REPO,s),'utf8'),ctx,{filename:s});
  return ctx.Heirs;
}
module.exports={load,REPO};
