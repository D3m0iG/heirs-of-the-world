/* Beta 0.7 — a world of its own. Each new game has its own development clock.
   "Development year" = the year of recorded history a country is living through (its technology, trades, prices and events).
   In a "unique" world it runs faster or slower than the calendar and differs from country to country, so two saves in the same calendar
   year can be in different ages. In a "recorded" world (and in every save made before 0.7) development year = calendar year, exactly as before.
   Everything here is fictional pacing for an alternate history; it is not a model of real historical development. */
(function(root){
'use strict';
var H=root.Heirs;
var NAMES=['Argentina','Australia','Austria','Belgium','Brazil','Canada','China','Denmark','Egypt','England','France','Germany','India','Indonesia','Ireland','Italy','Japan','Mexico','Netherlands','New Zealand','Poland','Portugal','Scotland','South Africa','Spain','Switzerland','United States'];
/* Tuning (measured with tools/balance/epoch.cjs): the median world keeps pace with recorded history; the slowest and fastest worlds are
   roughly 30% slower and 40% faster over a millennium; leader and laggard countries end up about 150 development years apart. */
var CFG={base:.32,wave:.25,knot:80,cbias:.08,cwave:.30,cknot:120,catchUp:500,catchMax:.5,catchMin:-.2,min:.35,max:2.2,norm:1.02,origin:1000};
var cache=new Map();
function u(seed,key){return H.seeded(H.hash(seed+'|epoch|'+key))();}
function logUniform(seed,key,amp){return Math.exp((u(seed,key)*2-1)*amp);}
function logTriangular(seed,key,amp){return Math.exp((u(seed,key+'a')+u(seed,key+'b')-1)*amp*1.6);}
function wave(w,seed,key,step,t,amp){ // smooth value noise: knots every `step` years, eased in between
  var i=Math.floor(t/step),f=t/step-i,a=w[i],b=w[i+1];
  if(a===undefined)a=w[i]=logTriangular(seed,key+'|'+i,amp);
  if(b===undefined)b=w[i+1]=logTriangular(seed,key+'|'+(i+1),amp);
  return a+(b-a)*f*f*(3-2*f);
}
function build(seed){
  var t={seed:seed,n:1,base:logUniform(seed,'base',CFG.base),world:{},bias:{},off:{},cw:{},dev:{},cap:0};
  NAMES.forEach(function(n){t.bias[n]=logUniform(seed,'bias|'+n,CFG.cbias);t.off[n]=Math.floor(u(seed,'off|'+n)*CFG.cknot);t.cw[n]={};});
  grow(t,512);NAMES.forEach(function(n){t.dev[n][0]=CFG.origin;});
  return t;
}
function grow(t,cap){if(cap<=t.cap)return;NAMES.forEach(function(n){var a=new Float64Array(cap);if(t.dev[n])a.set(t.dev[n]);t.dev[n]=a;});t.cap=cap;}
function extend(t,index){ // make sure years up to CFG.origin+index are computed
  if(index<t.n)return;if(index>=t.cap)grow(t,Math.max(index+256,t.cap*2));
  var sorted=new Array(NAMES.length);
  for(var i=t.n;i<=index;i++){
    var w=t.base*wave(t.world,t.seed,'world',CFG.knot,i,CFG.wave)/CFG.norm;
    for(var k=0;k<NAMES.length;k++)sorted[k]=t.dev[NAMES[k]][i-1];
    sorted.sort(function(a,b){return a-b;});var mid=sorted[NAMES.length>>1];
    for(k=0;k<NAMES.length;k++){var n=NAMES[k],prev=t.dev[n][i-1];
      /* countries behind the middle of the world learn from it and catch up a little; those far ahead slow a little */
      var f=t.bias[n]*wave(t.cw[n],t.seed,'c|'+n,CFG.cknot,i+t.off[n],CFG.cwave)*(1+Math.max(CFG.catchMin,Math.min(CFG.catchMax,(mid-prev)/CFG.catchUp)));
      t.dev[n][i]=prev+Math.max(CFG.min,Math.min(CFG.max,w*f));}
  }
  t.n=index+1;
}
function table(seed){var t=cache.get(seed);if(!t){if(cache.size>=12)cache.delete(cache.keys().next().value);t=build(seed);cache.set(seed,t);}return t;}
function unique(e){return !!(e&&e.mode==='unique'&&e.version===1);}
function raw(e,name,y){ // development year (decimal) of a country at calendar year y
  if(!unique(e))return y;
  var t=table(e.seed),i=Math.max(0,Math.round(y)-CFG.origin);extend(t,i);
  var a=t.dev[name];if(!a){var v=NAMES.map(function(n){return t.dev[n][i];}).sort(function(p,q){return p-q;});return v[NAMES.length>>1];}
  return a[i]+((e.adj&&e.adj[name])||0);
}
function at(e,name,y){return unique(e)?Math.floor(raw(e,name,y)+1e-6):y;}
function of(s,name,y){return at(s&&s.epoch,name,y===undefined?s.year:y);}
function dev(s){var e=s.epoch;return unique(e)?Math.floor(raw(e,e.home,s.year)+1e-6):s.year;}
function frontier(s,y){var e=s.epoch;if(!unique(e))return y===undefined?s.year:y;y=y===undefined?s.year:y;return NAMES.reduce(function(m,n){return Math.max(m,at(e,n,y));},0);}
function median(e,y){if(!unique(e))return y;var v=NAMES.map(function(n){return raw(e,n,y);}).sort(function(p,q){return p-q;});return Math.floor(v[NAMES.length>>1]+1e-6);}
/* First calendar year in which the country's development reaches devYear (with today's adjustments). */
function calE(e,devYear,name){
  if(!unique(e))return devYear;name=name||e.home;
  if(devYear<=CFG.origin)return CFG.origin;
  var lo=CFG.origin,hi=CFG.origin+256;while(raw(e,name,hi)<devYear-1e-6&&hi<CFG.origin+6000)hi+=256;
  while(lo<hi){var mid=(lo+hi)>>1;if(raw(e,name,mid)>=devYear-1e-6)hi=mid;else lo=mid+1;}
  return lo;
}
function cal(s,devYear,name){return calE(s&&s.epoch,devYear,name);}
/* A new world. The dynasty starts in the calendar year in which its country reaches the chosen starting age. */
function create(seed,home,startDev){
  var e={version:1,mode:'unique',seed:seed,home:NAMES.indexOf(home)>=0?home:NAMES[0],adj:{},start:0,startDev:startDev,lastYear:0,seen:null};
  e.start=calE(e,startDev);
  /* a fraction of a year is shaved so that the first year is exactly the first year of the chosen age */
  e.adj[e.home]=startDev-raw(e,e.home,e.start);e.lastYear=e.start;e.seen=startDev;
  return e;
}
/* Called by the engine before a new game is built. Returns null for the original Aldermere game and for the daily challenge. */
function begin(o,startDev){
  if(!o||o.daily||!H.geo||!H.geo.normalize(o.geography))return null;
  /* legacyDemography is for the regression test only: it keeps the population model of 0.6.1 so that the whole state can be compared */
  if(o.history==='recorded')return o.legacyDemography?{version:1,mode:'recorded',demography:1}:{version:1,mode:'recorded'};
  var seed=Number.isFinite(o.worldSeed)&&o.worldSeed>0?Math.floor(o.worldSeed):Math.floor(H.r()*2147483647)+1;
  return create(seed,H.geo.countryName(H.geo.normalize(o.geography)),startDev);
}
/* Once a year, after the national indicators have moved: a prosperous country at peace develops a little faster, a poor or fighting one slower.
   The change is small and bounded so development never goes backwards. */
function advance(s){
  var e=s.epoch;if(!unique(e)||e.lastYear>=s.year||!s.politics)return;
  var years=Math.min(40,s.year-e.lastYear),wars=(s.betaWorld&&s.betaWorld.conflicts)||[];
  Object.keys(s.politics.countries).forEach(function(n){if(NAMES.indexOf(n)<0)return;var c=s.politics.countries[n];
    var d=(c.economy-58)/45*.30-(wars.some(function(w){return w.a===n||w.b===n;})?.15:0)-(H.conquest&&s.conquest&&!H.conquest.independent(s,n)?.08:0);
    e.adj[n]=Math.round(((e.adj[n]||0)+Math.max(-.25,Math.min(.25,d))*years)*1000)/1000;});
  e.lastYear=s.year;
}
/* Development years covered since the last call: used for "new this year" announcements, which a fast or slow clock would otherwise skip or repeat. */
function span(s){var now=dev(s),e=s.epoch;if(!unique(e))return [now-1,now];var prev=e.seen==null?now-1:Math.min(e.seen,now);e.seen=now;return [prev,now];}
/* Text for a development-year threshold: the year itself in recorded history, this world's (estimated) calendar year otherwise. */
function label(s,devYear){if(!s||!unique(s.epoch))return String(devYear);var y=cal(s,devYear);return y<=s.year?String(y):'about '+y;}
function eraAt(devYear){return H.ERAS[H.eraIdx(devYear)];}
function ranking(s){var e=s.epoch;return NAMES.map(function(n){var d=at(e,n,s.year);return {name:n,dev:d,era:eraAt(d).id,home:unique(e)&&n===e.home};}).sort(function(a,b){return b.dev-a.dev||(a.name<b.name?-1:1);});}
function describe(s){
  var e=s.epoch;if(!unique(e))return null;
  var d=dev(s),r=ranking(s),place=r.findIndex(function(x){return x.name===e.home;})+1,mid=median(e,s.year);
  var past=Math.max(1,s.year-CFG.origin),tempo=past<40?1:(mid-CFG.origin)/past,recent=median(e,s.year)-median(e,Math.max(CFG.origin,s.year-30)),span=Math.min(30,s.year-CFG.origin)||1;
  return {dev:d,year:s.year,ahead:d-s.year,place:place,of:r.length,leader:r[0],last:r[r.length-1],median:mid,tempo:tempo,recent:recent/span,era:eraAt(d)};
}
H.epoch={names:function(){return NAMES.slice();},config:CFG,unique:function(s){return unique(s&&s.epoch);},begin:begin,create:create,dev:dev,of:of,at:at,raw:raw,cal:cal,calE:calE,frontier:frontier,median:median,advance:advance,span:span,label:label,ranking:ranking,describe:describe};
})(typeof window!=='undefined'?window:globalThis);
