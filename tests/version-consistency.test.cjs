'use strict';
// The release version must be the same everywhere it is written: page title (also shown in the menu), offline cache name,
// the newest changelog entry and the README baseline. Dependency-free: node tests/version-consistency.test.cjs
const assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const R=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
const ver=(R('index.html').match(/<title>[^<]*Beta (\d+\.\d+\.\d+[a-z]*)<\/title>/)||[])[1];ok(ver,'index.html title must show "Beta x.y.z"');
ok(R('sw.js').includes("'hotw-ai-beta-"+ver+"-painted'"),'sw.js cache name must be hotw-ai-beta-'+ver+'-painted (a new name is what makes installed copies update; the AI line has its own cache prefix so it never touches the original game caches)');
const head=(R('CHANGELOG.md').match(/^## (Beta [^\n]+)/m)||[])[1]||'';ok(head.startsWith('Beta '+ver),'newest CHANGELOG entry ("'+head+'") must be Beta '+ver);
ok(R('README.md').includes('Beta '+ver),'README baseline must mention Beta '+ver);
ok(/buildName\(\)/.test(R('game.js')),'the menu must show the build name read from the page title');
console.log(n+' assertions passed (version '+ver+' consistent in index.html, sw.js, CHANGELOG, README and the menu)');
