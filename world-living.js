/* Beta 0.3 — synthetic, aggregate demographic simulation.
   Population figures are fictional gameplay estimates, not census data. */
(function(root){
'use strict';
var H=root.Heirs,G=H.globalPower;
var bases={Portugal:700000,Spain:2800000,France:5000000,England:1500000,Scotland:300000,Ireland:500000,Germany:4500000,Italy:4500000,Netherlands:400000,Belgium:500000,Poland:900000,Denmark:300000,Austria:550000,Switzerland:250000,'United States':2200000,Canada:550000,Mexico:3500000,Brazil:1900000,Argentina:400000,Egypt:3000000,'South Africa':500000,India:35000000,China:38000000,Japan:5500000,Indonesia:3200000,Australia:300000,'New Zealand':50000};
/* 0.7 (owner decision P4): demographic model 2, used by every game started from 0.7 on. Growth follows each country's development
   (not the number of calendar years) and is scaled per country so that a typical world reaches roughly the size the country had around
   the year 2000 when it reaches that age. Reference sizes are approximate round figures (millions), used only to scale fictional growth;
   they are not census data and no world is expected to match them. Saves made before 0.7 keep model 1 and their own numbers. */
var ref2000={Portugal:10.3,Spain:40.6,France:59,England:49,Scotland:5.1,Ireland:3.8,Germany:82,Italy:57,Netherlands:15.9,Belgium:10.3,Poland:38.3,Denmark:5.3,Austria:8,Switzerland:7.2,'United States':282,Canada:30.7,Mexico:98,Brazil:175,Argentina:37,Egypt:68,'South Africa':45,India:1057,China:1263,Japan:127,Indonesia:212,Australia:19.2,'New Zealand':3.9};
var GROWTH_SPAN=2.15,GROWTH_FIX=1; // 2.5 is the sum of the yearly rates from 1000 to 2000; about 0.35 is lost to poor health in the early centuries (measured)
function gm(n){var b=bases[n],t=ref2000[n];return b&&t?Math.log(t*1e6/b)/GROWTH_SPAN*GROWTH_FIX:1;}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function r(q,key,y){return H.seeded(H.hash(q.seed+'|living|'+key+'|'+y))();}
function money(s,n){return Math.round(n*H.eraOf(s).prices);}
function record(s,msg){var q=s.living;q.history.push({year:s.year,text:msg});if(q.history.length>80)q.history.shift();H.log(s,msg,'n');}
function total(q){return Object.values(q.countries).reduce(function(n,c){return n+c.population;},0);}
function kind(c){return c.population<2500?'Village':c.population<15000?'Town':c.population<100000?'City':c.population<1000000?'Large city':'Metropolis';}
function metrics(c){var workers=Math.round(c.population*.48);c.unemployment=workers?Math.round(clamp(1-c.jobs/workers,0,.8)*1000)/10:0;c.housingPressure=Math.round(c.population/Math.max(1,c.housing)*100);}
/* 0.7: each country's births, deaths, health and migration follow its own development year, not the calendar. */
var EPOCH=null;function dv(n,y){return H.epoch&&EPOCH?H.epoch.at(EPOCH,n,y):y;}
function national(q,y,s){
 var ns=Object.keys(q.countries).sort(),cy=y;
 ns.forEach(function(n){var y=dv(n,cy),c=q.countries[n],eco=s?s.politics.countries[n].economy:55,health=c.health,war=s&&s.betaWorld&&s.betaWorld.conflicts.some(function(w){return w.a===n||w.b===n;});
 var birth=y<1750?.031:y<1900?.029:y<1950?.027:y<2000?.024:y<2100?.015:.011;
 var death=y<1500?.030:y<1750?.029:y<1900?.025:y<1950?.020:y<2000?.013:y<2100?.009:.010;
 var m2=q.model===2;
 birth+= (r(q,n+' birth',cy)-.5)*.003;death+=(r(q,n+' death',cy)-.5)*.003+((m2?98:50)-health)*.000025+(war?.005:0);
 if(m2){var pace=H.epoch&&EPOCH&&EPOCH.mode==='unique'?clamp(H.epoch.raw(EPOCH,n,cy)-H.epoch.raw(EPOCH,n,cy-1),.3,2.3):1,net=(birth-death+(eco-55)*.00003)*gm(n)*pace;
  if(net>birth-.004){birth=net+.004;death=.004;}else death=birth-net;}
 var b=Math.round(c.population*Math.max(.005,birth)),d=Math.min(c.population-1,Math.round(c.population*Math.max(.003,death)));
 c.births=b;c.deaths=d;c.netMigration=0;c.population+=b-d;
 c.health=clamp(Math.round(c.health+(y>=1800?.3:.03)+(eco-50)*.025+(r(q,n+' health',cy)-.5)*4),15,98);
 var desired=c.population*.48*(.89+(eco-50)*.0015);
 c.jobs=Math.max(1,Math.round(c.jobs+(desired-c.jobs)*.18));
 c.housing=Math.max(1,Math.round(c.housing+(c.population*(.98+(eco-50)*.002)-c.housing)*.12));
 metrics(c);
 });
 if(dv(q.home,y)>=1500){
 var flows=[];
 ns.forEach(function(n){var c=q.countries[n],far=dv(n,y)>=1900,pool=ns.filter(function(k){return k!==n&&(far||G.continent(k)===G.continent(n));});if(!pool.length)return;
 var dst=pool[Math.floor(r(q,n+' destination',y)*pool.length)],d=q.countries[dst],adv=(c.unemployment-d.unemployment)+(d.health-c.health)*.3;
 if(adv>4){var moved=Math.min(Math.floor(c.population*.002),Math.floor(c.population*adv*.00004));if(moved>0)flows.push([n,dst,moved]);}});
 flows.forEach(function(f){var a=q.countries[f[0]],b=q.countries[f[1]],n=Math.min(f[2],a.population-1);a.population-=n;b.population+=n;a.netMigration-=n;b.netMigration+=n;});
 ns.forEach(function(n){metrics(q.countries[n]);});
 }
}
function local(q,y,s){
 var home=q.countries[q.home],cs=Object.values(q.places),urban=urbanShare(dv(q.home,y));
 var attractions=cs.map(function(c){return c.share*clamp(1+(10-c.unemployment)*.025+(100-c.housingPressure)*.012,.45,1.8);}),weight=(attractions.reduce(function(a,b){return a+b;},0)+rest(q))||1;
 cs.forEach(function(c,i){var eco=s?s.politics.countries[q.home].economy:55,desired=home.population*urban*attractions[i]/weight;
 var old=c.population,growth=clamp((desired-old)*.018,-old*.025,old*.045+10);
 var natural=Math.round(old*(home.births-home.deaths)/Math.max(1,home.population));
 var migration=Math.round(growth)-natural;
 c.births=Math.round(old*home.births/Math.max(1,home.population));c.deaths=Math.max(0,c.births-natural);c.netMigration=migration;c.population=Math.max(25,old+Math.round(growth));
 c.jobs=Math.max(1,Math.round(c.jobs+(c.population*.48*(.89+(eco-50)*.002)-c.jobs)*.15));
 c.housing=Math.max(1,Math.round(c.housing+(c.population*(.97+(eco-50)*.002)-c.housing)*.10));
 metrics(c);});
 var sum=cs.reduce(function(n,c){return n+c.population;},0);
 if(sum>home.population*.85){var factor=home.population*.85/sum;cs.forEach(function(c){var old=c.population;c.population=Math.max(1,Math.floor(old*factor));c.netMigration+=c.population-old;metrics(c);});}
}
/* ---- Beta 0.6: only the localities the dynasty has touched are stored (version 2). Every other catalogue place is derived on demand
   from the country model and the save's seed: same save, same year, same answer; nothing is written to the save for them. ---- */
var weights={hollowford:1,stonebridge:3,merrowport:5,highcrest:8};
function urbanShare(y){return y<1500?.06:y<1800?.11:y<1900?.25:y<1950?.42:y<2000?.58:.70;}
function catalogue(s){var c=H.geo.list(s.geography.country).slice();H.geo.places(s.geography).forEach(function(p){if(!c.some(function(x){return x.id===p.id;}))c.push(p);});return c;}
function shareOf(s,p){var sum=catalogue(s).reduce(function(n,x){return n+(weights[x.slot]||3);},0);return (weights[p.slot]||3)/Math.max(1,sum);}
function rest(q){if(q.version!==2)return 0;var t=0;Object.keys(q.places).forEach(function(k){t+=q.places[k].share||0;});return Math.max(0,1-t);}
function derive(s,p,y){var q=s.living,home=q.countries[q.home],share=shareOf(s,p),vary=.8+.4*H.seeded(H.hash(q.seed+'|locality|'+p.id))();
 /* stored places lag behind their long-run size (growth is capped per year); derived places use the same average lag so both are comparable */
 var have=0,want=0;Object.keys(q.places).forEach(function(k){var t=q.places[k];have+=t.population;want+=home.population*urbanShare(dv(q.home,q.lastYear))*(t.share||0);});var lag=want>0?clamp(have/want,.05,1.5):1;
 var pop=Math.max(25,Math.round(home.population*urbanShare(dv(q.home,y==null?s.year:y))*share*vary*lag));
 var c={id:p.id,name:p.name,region:p.region,share:share,population:pop,jobs:Math.max(1,Math.round(pop*.48*(1-home.unemployment/100))),housing:Math.max(1,Math.round(pop*100/Math.max(50,home.housingPressure))),births:Math.round(pop*home.births/Math.max(1,home.population)),deaths:Math.round(pop*home.deaths/Math.max(1,home.population)),netMigration:0};metrics(c);return c;}
function find(s,id){return catalogue(s).find(function(p){return p.id===id;})||null;}
/* Read a locality without storing it: the stored record if the dynasty touched it, otherwise the derived one (flagged). */
function view(s,id){var q=ensure(s);if(!q)return null;if(q.places[id])return q.places[id];var p=find(s,id);if(!p)return null;var c=derive(s,p);c.derived=true;return c;}
/* Start storing a locality (the dynasty settled or invested there). From now on it has its own persistent history. */
function track(s,id){var q=ensure(s);if(!q)return null;if(q.places[id])return q.places[id];var p=find(s,id);if(!p)return null;q.places[id]=derive(s,p);return q.places[id];}
function ensure(s){
 if(s)EPOCH=s.epoch||null;
 if(!s||!s.globalPower||!H.geo.normalize(s.geography))return null;
 if(s.living&&s.living.version===2)return s.living;
 /* version 1 stored every catalogue place: they all stay stored, nothing is recomputed, the save just becomes version 2 */
 if(s.living&&s.living.version===1){s.living.version=2;return s.living;}
 var g=s.globalPower,q={version:2,seed:g.seed,home:g.home,lastYear:s.year,countries:{},places:{},history:[],series:[]};
 if(s.epoch&&s.epoch.demography!==1)q.model=2;
 Object.keys(g.budgets).forEach(function(n){var pop=Math.round((bases[n]||700000)*(.8+r(q,n,1000)*.4));var c={population:pop,jobs:Math.round(pop*.43),housing:Math.round(pop*.96),health:35+Math.round(r(q,n+' health',1000)*20),births:0,deaths:0,netMigration:0};metrics(c);q.countries[n]=c;});
 s.living=q;
 /* the four places of the dynasty are stored from the start; their history since 1001 is simulated once, here */
 H.geo.places(s.geography).forEach(function(p){var share=shareOf(s,p),pop=Math.max(25,Math.round(q.countries[q.home].population*.045*share));var c={id:p.id,name:p.name,region:p.region,share:share,population:pop,jobs:Math.round(pop*.43),housing:Math.round(pop*.95),births:0,deaths:0,netMigration:0};metrics(c);q.places[p.id]=c;});
 for(var y=1001;y<=s.year;y++){national(q,y,null);local(q,y,null);if(y%50===0)q.series.push({year:y,population:q.countries[q.home].population,world:total(q)});}
 q.series=q.series.slice(-30);if(!q.series.length||q.series[q.series.length-1].year!==s.year)q.series.push({year:s.year,population:q.countries[q.home].population,world:total(q)});
 s.living=q;return q;
}
function advance(s){var q=ensure(s);if(!q||q.lastYear>=s.year)return;
 for(var y=q.lastYear+1;y<=s.year;y++){var old={};Object.keys(q.places).forEach(function(k){old[k]=kind(q.places[k]);});national(q,y,s);local(q,y,s);Object.keys(q.places).forEach(function(k){var c=q.places[k];if(kind(c)!==old[k]&&c.population>=2500)record(s,c.name+' is now classified as a '+kind(c).toLowerCase()+'.');});q.series.push({year:y,population:q.countries[q.home].population,world:total(q)});if(q.series.length>60)q.series.shift();}
 q.lastYear=s.year;
}
function place(s,slot){var q=s.living;if(!q)return null;var p=H.geo.places(s.geography).find(function(x){return x.slot===(slot||s.place);});return p?q.places[p.id]||track(s,p.id):null;}
function wage(s){var c=place(s);return c?clamp(1+(10-c.unemployment)*.007,.82,1.08):1;}
function housing(s){var c=place(s);return c?clamp(1+(c.housingPressure-100)*.005,.9,1.22):1;}
function rents(s){var c=place(s);return c?clamp(1+(c.housingPressure-100)*.003+(10-c.unemployment)*.003,.85,1.18):1;}
function revenue(s,n){var q=s.living,c=q&&q.countries[n];return c?clamp(1+(10-c.unemployment)*.008,.8,1.08):1;}
function choices(s,A){var q=ensure(s);if(!q||!G.authority(s))return;var options=[],c=money(s,100);
 H.geo.places(s.geography).forEach(function(p){var a=q.places[p.id];if(!a)return;
 options.push({arg:'housing:'+p.id,name:'Housing · '+p.name,det:c+' public funds · expand housing capacity by 8%',on:G.funds(s)>=c&&a.housing<a.population*1.5,why:'Insufficient funds or abundant housing'});
 options.push({arg:'jobs:'+p.id,name:'Employment · '+p.name,det:c+' public funds · create jobs for 4% of residents',on:G.funds(s)>=c&&a.jobs<a.population*.60,why:'Insufficient funds or abundant jobs'});});
 options.push({arg:'health',name:'National healthcare',det:c+' public funds · +8 health index',on:G.funds(s)>=c&&q.countries[q.home].health<98,why:'Maximum health or insufficient funds'});
 A('living_invest','Politics','Regional development','Improve housing, jobs and health',options.some(function(x){return x.on;}),'No available public investment',{choice:options,title:'Regional development'});}
H.DO.living_invest=function(s,arg){var q=ensure(s);if(!G.pay(s,money(s,100)))return;if(arg==='health'){q.countries[q.home].health=clamp(q.countries[q.home].health+8,15,98);record(s,'National healthcare investment.');return;}var i=arg.indexOf(':'),k=arg.slice(0,i),c=q.places[arg.slice(i+1)];if(k==='housing')c.housing+=Math.max(1,Math.round(c.population*.08));else c.jobs=Math.min(Math.round(c.population*.65),c.jobs+Math.max(1,Math.round(c.population*.04)));metrics(c);record(s,'Public '+k+' investment in '+c.name+'.');};
H.hooks.actions.push(choices);
var prev=H.newGame;H.newGame=function(o){var s=prev(o);ensure(s);return s;};
H.living={view:view,track:track,derive:function(s,id,y){var p=ensure(s)&&find(s,id);return p?derive(s,p,y):null;},catalogue:function(s){return ensure(s)?catalogue(s):[];},rest:rest,ensure:ensure,advance:advance,place:place,kind:kind,total:total,wage:wage,housing:housing,rents:rents,revenue:revenue};
})(typeof window!=='undefined'?window:globalThis);
