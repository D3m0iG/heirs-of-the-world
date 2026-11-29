/* Beta 0.2 — abstract sovereignty and territorial outcomes.
   Fictional strategy mechanics only; country identities remain stable in saves. */
(function(root){
'use strict';
var H=root.Heirs,G=H.globalPower,P=H.politics;
function clamp(v,min,max){return Math.max(min,Math.min(max,Math.round(v)));}
function ensure(s){if(!s||!s.globalPower)return null;var g=s.globalPower;
 if(!s.conquest||s.conquest.version!==1){var pre=s.politics&&s.politics.pre;s.conquest={version:1,domains:pre?pre.domains:{},history:pre?pre.history:[],lastYear:s.year-1};}
 if(s.politics&&s.politics.pre)delete s.politics.pre;
 return s.conquest;}
function holder(s,n){var q=ensure(s);return q&&q.domains[n]?q.domains[n].controller:n;}
function independent(s,n){return holder(s,n)===n;}
function controls(s,n){return !!(s.globalPower&&holder(s,n)===s.globalPower.home);}
function cost(s,n){return Math.round(n*H.eraOf(s).prices);}
function record(s,msg){var q=ensure(s);q.history.push({year:s.year,text:msg});if(q.history.length>120)q.history.shift();H.log(s,msg,'milestone');}
/* 0.7.1 (owner decisions of 2026-11-29): in a world of its own the dynasty's country can fall under foreign rule in any age, and can
   take other countries before the modern age. Occupation is "soft": the family keeps its property, trade and titles below the crown,
   loses the crown and the offices of state, pays a yearly tribute, and has three ways back (peaceful campaign, armed revolt, or waiting
   for the ruler to weaken). Recorded history keeps the rules of 0.6.1 exactly. */
var GRACE=20,RESPITE=10,RESPITE_FREE=15,TRIBUTE_LANDS=.25,HOME_PRESSURE=40,CAMPAIGN=8,HOME_FLOOR=-3; /* pressure for independence starts at 40 of 95 when the dynasty's country falls; one peaceful campaign a year adds 8; a strong and steady ruler wears the pressure down by 3 a year at most, so a campaign every year always gains ground */
function own(s){return !!(H.epoch&&H.epoch.unique(s));}
function occupied(s){var g=s&&s.globalPower;return !!(g&&own(s)&&s.conquest&&!independent(s,g.home));}
function tribute(s){if(!occupied(s))return 0;var lands=H.realmNet?Math.max(0,H.realmNet(s)):0;return Math.max(1,cost(s,2+2*(s.rank||0))+Math.round(lands*TRIBUTE_LANDS));} /* a head tax by rank, and a quarter of what the family's lands yield after their costs */
/* a neighbour kingdom that the family annexed county by county is free again: its counties leave the family's hands */
/* after an attack on the dynasty's own country, whatever came of it, the country is left alone for some years (worlds of their own) */
function respite(s,years){var q=ensure(s);if(q&&own(s))q.peace=Math.max(q.peace||0,s.year+years);}
function safeUntil(s){var q=ensure(s);return q&&own(s)?Math.max((s.start||s.year)+GRACE,q.peace||0):0;} /* first calendar year in which the dynasty's country can be attacked again */
function reverted(s,n){var rl=s.realm;if(!rl||!rl.annexed||!rl.annexed.length)return;
 var kid=H.KINGDOM_ORDER.filter(function(k){return k!=='crown'&&H.KINGDOMS[k].name===n;})[0];if(!kid||rl.annexed.indexOf(kid)<0)return;
 rl.annexed=rl.annexed.filter(function(k){return k!==kid;});var lost=0;
 H.PROV_ORDER.forEach(function(id){if(H.PROV[id].realm===kid&&rl.owner[id]==='me'){delete rl.owner[id];delete rl.gov[id];delete rl.since[id];lost++;}});
 rl.truce[kid]=s.year+8;if(lost){H.addPres(s,-30);H.log(s,n+' is a kingdom again: its '+lost+' counties left your hands (−30 prestige).','bad');}}
function freedNotice(s,ruler,reason){var g=s.globalPower;respite(s,RESPITE_FREE);H.notice(s,{type:'story',title:g.home+' is free again',text:'The rule of '+ruler+' over '+g.home+' has ended ('+reason+'). The tribute stops. The crown and the offices of state can be sought again.'});}
function fallenNotice(s,ruler){var g=s.globalPower;H.notice(s,{type:'story',title:g.home+' falls under the rule of '+ruler,text:g.home+' is now ruled by '+ruler+'. Your family keeps its home, its trade, its property and its titles below the crown, and pays a tribute of '+tribute(s)+' gold a year (a head tax by rank and a quarter of what its lands yield). The crown and the offices of state are closed to you until the country is free. There are three ways back, all under Politics and in Realm, State, Sovereignty: support a peaceful campaign for self-government every year, raise the country in revolt, or wait for '+ruler+' to weaken.'});}
function eligible(s,a,b){var g=s.globalPower;if(!g||!independent(s,a)||!independent(s,b))return false;
 var f=g.federation;return !(f&&f.members.includes(a)&&f.members.includes(b));}
/* 0.7: in a world of its own a country that is ahead of the average of the world fights with better arms (up to 10 points either way) */
function techEdge(s,n){if(!(H.epoch&&H.epoch.unique(s)))return 0;return Math.max(-10,Math.min(10,(H.epoch.of(s,n)-H.epoch.median(s.epoch,s.year))/10));}
function strength(s,n){var c=s.politics.countries[n],b=s.globalPower.budgets[n];return techEdge(s,n)+25+c.military*.45+c.economy*.30+c.support*.15+Math.min(15,Math.max(0,b.treasury)/(cost(s,100)||1))-(b.debt>cost(s,2000)?8:0)+(n===s.globalPower.home&&s.betaWorld.defence==='mobilized'?8:0);}
function progress(s,w){if(!Number.isFinite(w.balance))w.balance=0;var r=H.seeded(H.hash(s.betaWorld.seed+'|outcome|'+w.a+'|'+w.b+'|'+s.year))();w.balance=clamp(w.balance+clamp((strength(s,w.a)-strength(s,w.b))*.55+(r-.5)*12,-22,22),-100,100);}
function winner(w){return (w.balance||0)>=45?w.a:(w.balance||0)<=-45?w.b:null;}
function acquire(s,a,n){var q=ensure(s),g=s.globalPower;if(!eligible(s,a,n))return false;
 // Release subordinate domains rather than transferring them transitively.
 Object.keys(q.domains).filter(function(k){return q.domains[k].controller===n;}).forEach(function(k){release(s,k,'former controller lost sovereignty');});
 q.domains[n]={controller:a,since:s.year,autonomy:50,resistance:65,investment:0};
 if(g.federation){var f=g.federation;f.members=f.members.filter(function(k){return k!==n;});if(n===g.home){g.federation=null;record(s,'The home-led federation dissolved when its founding state lost sovereignty.');}}
 if(n===g.home){var p=s.politics;p.office=null;p.candidate=null;p.termEnd=null;p.campaign=0;
  if(own(s)){q.domains[n].resistance=HOME_PRESSURE;var rl=s.realm;if(rl.king){rl.king=false;rl.title=3;delete rl.owner.highmarch;delete rl.since.highmarch;delete rl.gov.highmarch;}rl.war=null;rl.vas={};s.betaWorld.defence='standard';delete q.threat;
   record(s,n+' entered the administration of '+a+'. Your family keeps its property and its titles below the crown.');fallenNotice(s,a);return true;}
  s.realm.king=false;s.realm.title=0;s.realm.owner={};s.realm.since={};s.realm.army=0;s.realm.war=null;s.realm.gov={};s.realm.vas={};s.realm.annexed=[];s.council=0;}
 record(s,n+' entered the administration of '+a+' after a territorial settlement. Private family assets remain separate.');
 return true;}
function release(s,n,reason){var q=ensure(s),d=q.domains[n];if(!d)return false;delete q.domains[n];var k=[n,d.controller].sort().join('|');s.betaWorld.ceasefires[k]=s.year+8;record(s,n+' regained sovereignty ('+reason+').');
 if(own(s)){reverted(s,n);if(n===s.globalPower.home)freedNotice(s,d.controller,reason);}
 return true;}
function settle(s,w){var a=winner(w);if(!a)return false;var n=a===w.a?w.b:w.a;if(!eligible(s,a,n))return false;
 // Player victories require a negotiated settlement action; other decisive outcomes resolve automatically.
 if(a===s.globalPower.home)return false;
 return acquire(s,a,n);}
/* ---- 0.7: empires before the modern age, only in a world of its own. Until the dynasty's country reaches 1900 the detailed conflict
   rules do not run, so the map of the world would never change. This light yearly process lets strong, advanced states take weaker ones
   (neighbours on the same continent, or overseas once they are far ahead) and lets subject countries break free when their ruler weakens.
   It never touches the dynasty's own country or the three neighbour kingdoms of the old war rules, and the dynasty's country only expands by
   itself while the player is not governing it. The same process writes the history of the world before the game starts. ---- */
var EMP={from:1250,sail:1500,attempt:.05,maxDomains:8,overseasLead:50};
function eroll(seed,k,y){return H.seeded(H.hash(seed+'|empire|'+k+'|'+y))();}
function might(E,p,n,y){var c=p.countries[n];return 25+c.military*.45+c.economy*.30+c.support*.15;}
function imperialYear(x){ // x: {E, p, q, y, home, protect:{name:1}, homeActs:bool, rec:function(text), allowed:function(a,b), freed:function(name,record,reason), homeFalls:bool, onHome:function(aggressor,edge,roll)}
 var E=x.E,p=x.p,q=x.q,y=x.y,seed=E.seed;
 if(H.epoch.median(E,y)<EMP.from)return;
 var names=Object.keys(p.countries).sort(),free=function(n){return !q.domains[n];},holds=function(a){return Object.keys(q.domains).filter(function(k){return q.domains[k].controller===a;});};
 /* subject countries: resistance wanders with the mood at home and the weakness of the ruler; at 95 they are free again */
 Object.keys(q.domains).sort().forEach(function(n){var d=q.domains[n],c=p.countries[n],ruler=p.countries[d.controller];if(!c||!ruler){delete q.domains[n];return;}
  var weak=P.instability(ruler);
  /* once the subject country itself lives in the age of nations (1850 on) it grows restless every year */
  var dr=(50-c.support)*.08+(weak-45)*.12+(eroll(seed,n+' unrest',y)-.5)*10-.4+(H.epoch.at(E,n,y)>=1850?1:0)-((d.autonomy||50)-50)*.06-(d.investment>0?4:0);if(n===x.home)dr=Math.max(HOME_FLOOR,dr);
  d.resistance=clamp(d.resistance+dr,0,100);if(d.investment>0)d.investment--;
  if(d.resistance>=95||eroll(seed,n+' break',y)<.0015+Math.max(0,weak-48)*.0015){var why=d.resistance>=95?'independence movement':'the rule of '+d.controller+' weakened';delete q.domains[n];x.rec(y,n+' regained sovereignty ('+why+').');if(x.freed)x.freed(n,d,why);}});
 if(eroll(seed,'attempt',y)>=EMP.attempt)return;
 /* one ambitious state: strong states are far more likely to try */
 var able=names.filter(function(a){return free(a)&&(a!==x.home||x.homeActs)&&P.instability(p.countries[a])<55&&holds(a).length<EMP.maxDomains;});if(!able.length)return;
 var w=able.map(function(a){var m=Math.max(0,might(E,p,a,y)-58);return m*m*(1+1.5*holds(a).length)+.2;}),sum=w.reduce(function(a,b){return a+b;},0),pick=eroll(seed,'who',y)*sum,a=able[able.length-1];
 for(var i=0;i<able.length;i++){pick-=w[i];if(pick<0){a=able[i];break;}}
 var da=H.epoch.at(E,a,y),ma=might(E,p,a,y);
 var targets=names.filter(function(b){if(b===a||(b===x.home?!x.homeFalls:x.protect[b])||!free(b)||(b!==x.home&&holds(b).length))return false;var db=H.epoch.at(E,b,y);
   if(G.continent(a)!==G.continent(b)&&!(da>=EMP.sail&&da-db>=EMP.overseasLead))return false;
   if(x.allowed&&!x.allowed(a,b))return false;
   return ma+Math.max(-12,Math.min(12,(da-db)/8))-might(E,p,b,y)>=6;});
 if(!targets.length)return;
 var b=targets[Math.floor(eroll(seed,'whom',y)*targets.length)],edge=ma+Math.max(-12,Math.min(12,(da-H.epoch.at(E,b,y))/8))-might(E,p,b,y);
 if(b===x.home){x.onHome(a,edge,eroll(seed,'win',y));return;}
 if(eroll(seed,'win',y)<Math.max(.15,Math.min(.9,.30+edge/35))){q.domains[b]={controller:a,since:y,autonomy:50,resistance:65,investment:0};x.rec(y,b+' entered the administration of '+a+' after a territorial settlement.');}
 else x.rec(y,a+' failed to subdue '+b+'.',true);
}
function protectedOf(s){var o={};(H.world&&H.world.neighbours?H.world.neighbours(s.geography):[]).forEach(function(n){o[n]=1;});return o;}
/* the world before the game starts: called once per past year while the political history is written */
function prehistory(s,p,y){
 if(!(H.epoch&&H.epoch.unique(s)))return;
 var pre=p.pre||(p.pre={domains:{},history:[]});
 imperialYear({E:s.epoch,p:p,q:pre,y:y,home:p.home,protect:protectedOf(s),homeActs:true,rec:function(yr,text){pre.history.push({year:yr,text:text});if(pre.history.length>120)pre.history.shift();}});
}
function annual(s){var q=ensure(s);if(!q||q.lastYear>=s.year)return;q.lastYear=s.year;
 if(q.threat&&q.threat.year<s.year)delete q.threat;
 if(q.peace!==undefined&&q.peace<=s.year)delete q.peace;
 if(q.campaign!==undefined&&q.campaign<s.year)delete q.campaign;
 if(own(s)&&H.beta.homeConflict(s))respite(s,RESPITE);
 if(H.dy(s)<1900){if(own(s)){var home=s.globalPower.home;imperialYear({E:s.epoch,p:s.politics,q:q,y:s.year,home:home,protect:protectedOf(s),homeActs:!G.authority(s),allowed:function(a,b){return eligible(s,a,b);},
   rec:function(yr,text,quiet){if(quiet){q.history.push({year:yr,text:text});if(q.history.length>120)q.history.shift();}else record(s,text);},
   freed:function(n,d,why){s.betaWorld.ceasefires[[n,d.controller].sort().join('|')]=s.year+8;reverted(s,n);if(n===home)freedNotice(s,d.controller,why);},
   /* the dynasty's own country can be attacked after twenty years of play, never while it is already at war */
   homeFalls:s.year>=safeUntil(s)&&independent(s,home)&&!H.beta.homeConflict(s)&&!(s.realm&&s.realm.war),
   onHome:function(a,edge,r){
    respite(s,RESPITE);
    if(G.authority(s)){q.threat={from:a,year:s.year};return;} /* the player governs: the player decides (event this year) */
    if(r<Math.max(.15,Math.min(.9,.30+edge/35)))acquire(s,a,home);else record(s,a+' tried to subdue '+home+' and failed.');}});}
  return;}
 var g=s.globalPower;Object.keys(q.domains).forEach(function(n){var d=q.domains[n],c=s.politics.countries[n],b=g.budgets[d.controller],local=g.budgets[n];
 var expense=cost(s,45+Math.round(d.resistance/4)),paid=Math.min(b.treasury,expense);b.treasury-=paid;b.debt+=expense-paid;
 var transfer=Math.min(local.treasury,cost(s,Math.round(c.economy*(100-d.autonomy)/200)));local.treasury-=transfer;b.treasury+=transfer;
 var dm=(50-d.autonomy)*.10+(50-c.support)*.06-(d.investment>0?4:0);if(n===g.home&&own(s))dm=Math.max(HOME_FLOOR,dm);d.resistance=clamp(d.resistance+dm,0,100);d.investment=Math.max(0,d.investment-1);
 if(d.resistance>=95)release(s,n,'independence movement');});}
function revoltOdds(s){var q=ensure(s),g=s.globalPower,d=q.domains[g.home];if(!d)return 0;var ruler=s.politics.countries[d.controller],busy=s.betaWorld.conflicts.some(function(w){return w.a===d.controller||w.b===d.controller;});
 return Math.max(.08,Math.min(.85,.12+d.resistance/250+(strength(s,g.home)-strength(s,d.controller))/80+Math.min(.12,((s.realm&&s.realm.army)||0)*.015)+(busy?.10:0)+(P.instability(ruler)-45)/200));}
function reach(s,n){var g=s.globalPower;if(G.continent(n)===G.continent(g.home))return 'land';var dh=H.epoch.of(s,g.home);return dh>=EMP.sail&&dh-H.epoch.of(s,n)>=EMP.overseasLead?'sea':null;}
function oddsWord(d){return d>=14?'You are far stronger':d>=5?'You are stronger':d>-5?'An even match':d>-14?'They are stronger':'They are far stronger';}
function choices(s,A){var q=ensure(s);if(!q)return;var g=s.globalPower,modern=H.dy(s)>=1900,mine=own(s);
 if(!modern&&!mine)return; /* recorded history before 1900: nothing, as before */
 if(!independent(s,g.home)){var d=q.domains[g.home];var cg=mine?CAMPAIGN:10,done=mine&&q.campaign===s.year;A('conquest_self','Politics','Campaign for self-government','Peaceful independence campaign · '+cost(s,20)+' private gold · +'+cg+' independence pressure'+(mine?' (now '+d.resistance+' of 95) · one a year':''),s.p.age>=18&&s.gold>=cost(s,20)&&!done,done?'One campaign a year':'Requires age 18 and private gold');
  if(mine){var rc=cost(s,60),wait=(q.revolt===undefined?-99:q.revolt)+10-s.year,od=revoltOdds(s);
   A('conquest_revolt','Politics','Raise the country in revolt',rc+' gold · '+Math.round(od*100)+'% to drive out '+d.controller+' · if it fails: −15 prestige, −15 health, the movement is set back, and you may have to flee your home',s.p.age>=18&&s.gold>=rc&&wait<=0,wait>0?'The country cannot rise again before '+(s.year+wait):'Requires age 18 and '+rc+' gold');}
  return;}
 if(!G.authority(s))return;var w=H.beta.homeConflict(s),c=cost(s,160);
 if(w&&winner(w)===g.home){var n=w.a===g.home?w.b:w.a;A('conquest_settle','Politics','Negotiate territorial settlement','Requires decisive advantage, public funds; high initial resistance',w.years>=2&&eligible(s,g.home,n)&&G.funds(s)>=c,'Requires two years of conflict, decisive advantage and public funds');}
 if(w&&winner(w)&&winner(w)!==g.home)A('conquest_yield','Politics','Accept territorial settlement','End conflict; your country loses sovereignty, family assets remain',w.years>=2,'Requires two years of conflict');
 var owned=Object.keys(q.domains).filter(function(n){return controls(s,n);});
 if(!modern){ /* wars of conquest before the modern age */
  var feudal=P.allowsFeudal(s),near=protectedOf(s),c8=cost(s,80),funds=G.funds(s),me=strength(s,g.home);
  var tg=Object.keys(g.relations).sort().filter(function(n){return eligible(s,g.home,n)&&!(feudal&&near[n])&&reach(s,n);}).map(function(n){var held=H.beta.protectedPair(s,s.betaWorld,g.home,n);
   return {arg:n,name:n+(reach(s,n)==='sea'?' · overseas':''),det:oddsWord(me-strength(s,n))+' · '+c8+' public funds to begin, then the yearly cost of war',note:'The war is decided by the strength of the two states over several years. With a decisive advantage after two years you can settle and rule '+n+'. If '+n+' gains a decisive advantage, your own country can fall.',on:!w&&!s.realm.war&&!held&&funds>=c8,why:w||s.realm.war?'Your country is already at war':held?'A truce, treaty or alliance holds':'The treasury needs '+c8+' public funds'};});
  if(tg.length)A('conquest_war','Politics','Wage a war of conquest',feudal?'Take a distant country by the strength of the state':'Take a country by the strength of the state',tg.some(function(x){return x.on;}),'No country can be attacked now',{choice:tg,title:'Which country?',intro:feudal?'Neighbouring kingdoms are fought county by county under Crown. Other countries within reach are fought by the whole state: same continent, or overseas once your country is fifty years ahead and has ocean-going ships.':'Countries within reach: same continent, or overseas once your country is fifty years ahead and has ocean-going ships.'});
 }else{
 var partners=Object.keys(g.relations).filter(function(n){return independent(s,n)&&!(g.federation&&g.federation.members.includes(n));}).map(function(n){var r=g.relations[n];return {arg:n,name:n,det:'End diplomatic agreements and reduce relations by 30 · −8 public support',on:!w&&(r.trust>0||r.trade||r.treaty||r.alliance),why:'Unavailable during conflict'};});
 if(partners.length)A('conquest_rupture','Politics','Break diplomatic relations','Ends agreements; domestic political penalty',partners.some(function(x){return x.on;}),'No eligible partner',{choice:partners,title:'Diplomatic rupture'});
 }
 if(owned.length){var opts=[];owned.forEach(function(n){var d=q.domains[n];
 opts.push({arg:'invest:'+n,name:'Reconstruction · '+n,det:cost(s,90)+' public funds · reduce resistance by 15',on:G.funds(s)>=cost(s,90)&&d.resistance>0,why:'Requires public funds and resistance'});
 opts.push({arg:'autonomy:'+n,name:'Grant autonomy · '+n,det:'+20 autonomy · −10 resistance',on:d.autonomy<100,why:'Maximum autonomy'});
 opts.push({arg:'release:'+n,name:'Restore independence · '+n,det:'End administration; eight-year truce',on:true});});
 A('conquest_admin','Politics','Administer territories','Public administration and autonomy',true,'',{choice:opts,title:'Territorial administration'});}
}
H.DO.conquest_settle=function(s){var w=H.beta.homeConflict(s),g=s.globalPower,n=w.a===g.home?w.b:w.a;if(G.pay(s,cost(s,160))&&acquire(s,g.home,n))H.beta.finishConflict(s,w,'territorial settlement');};
H.DO.conquest_yield=function(s){var w=H.beta.homeConflict(s),g=s.globalPower,n=w.a===g.home?w.b:w.a;if(acquire(s,n,g.home))H.beta.finishConflict(s,w,'territorial settlement');};
H.DO.conquest_self=function(s){var g=s.globalPower,q=ensure(s),d=q.domains[g.home];if(!d)return;var mine=own(s);if(mine){if(q.campaign===s.year)return;q.campaign=s.year;}s.gold-=cost(s,20);d.resistance=clamp(d.resistance+(mine?CAMPAIGN:10),0,100);H.addPres(s,3);record(s,'Your family supported a peaceful self-government campaign.');};
H.DO.conquest_rupture=function(s,n){var r=s.globalPower.relations[n];r.trade=false;r.treaty=false;r.alliance=false;r.trust=clamp(r.trust-30,0,100);P.home(s).support=clamp(P.home(s).support-8,0,100);record(s,'Diplomatic relations with '+n+' were downgraded.');};
H.DO.conquest_admin=function(s,arg){var i=arg.indexOf(':'),k=arg.slice(0,i),n=arg.slice(i+1),d=ensure(s).domains[n];if(k==='invest'&&G.pay(s,cost(s,90))){d.resistance=clamp(d.resistance-15,0,100);d.investment=3;record(s,'Reconstruction funded in '+n+'.');}if(k==='autonomy'){d.autonomy=clamp(d.autonomy+20,0,100);d.resistance=clamp(d.resistance-10,0,100);record(s,'Greater autonomy granted to '+n+'.');}if(k==='release')release(s,n,'voluntary agreement');};
H.DO.conquest_revolt=function(s){var q=ensure(s),g=s.globalPower,d=q.domains[g.home];if(!d||!own(s))return;var rc=cost(s,60),od=revoltOdds(s),ruler=d.controller;
 if(s.gold<rc||(q.revolt!==undefined&&q.revolt+10>s.year))return;s.gold-=rc;q.revolt=s.year;
 if(H.r()<od){release(s,g.home,'armed uprising');s.betaWorld.ceasefires[[g.home,ruler].sort().join('|')]=s.year+10;var gain=H.addPres(s,40);H.log(s,'The country rose and drove out '+ruler+'. Your house led it: +'+gain+' prestige.','milestone');return;}
 d.resistance=clamp(d.resistance-25,0,100);H.addPres(s,-15);H.hurt(s,-15);record(s,'The rising against '+ruler+' was crushed.');H.log(s,'You were hunted after the failed rising: −15 prestige, −15 health.','bad');
 if(H.r()<.2){var to=H.PLACE_ORDER.filter(function(x){return x!==s.place;});to=to[Math.floor(H.r()*to.length)];H.log(s,'You had to flee to '+H.PLACES[to].name+'.','bad');H.DO.move(s,to,0);}};
H.DO.conquest_war=function(s,n){var g=s.globalPower;if(!own(s)||H.dy(s)>=1900||!G.authority(s)||!eligible(s,g.home,n)||!reach(s,n)||(P.allowsFeudal(s)&&protectedOf(s)[n])||G.funds(s)<cost(s,80))return;
 if(!H.beta.start(s,g.home,n))return;G.pay(s,cost(s,80));g.relations[n].trust=0;
 Object.keys(g.relations).forEach(function(k){if(k!==n&&G.continent(k)===G.continent(n))g.relations[k].trust=clamp(g.relations[k].trust-8,0,100);});};
/* a neighbour kingdom taken county by county under the old war rules becomes a country ruled by the dynasty's country */
function annexedKingdom(s,kid){if(!own(s))return;var q=ensure(s),g=s.globalPower,n=H.KINGDOMS[kid]&&H.KINGDOMS[kid].name;if(!q||!g||!n||n===g.home||!s.politics.countries[n]||!independent(s,g.home))return;
 if(q.domains[n]&&q.domains[n].controller===g.home)return;if(q.domains[n])delete q.domains[n];
 Object.keys(q.domains).filter(function(k){return q.domains[k].controller===n;}).forEach(function(k){release(s,k,'former controller lost sovereignty');});
 if(g.federation)g.federation.members=g.federation.members.filter(function(k){return k!==n;});
 q.domains[n]={controller:g.home,since:s.year,autonomy:50,resistance:70,investment:0};record(s,n+' entered the administration of '+g.home+': every county of it was taken in war.');}
/* the invasion the player must answer (only when the player governs; otherwise strength decides) */
function friendOf(s,foe){var g=s.globalPower;return Object.keys(g.relations).filter(function(n){var r=g.relations[n];return n!==foe&&independent(s,n)&&(r.alliance||r.treaty||r.trust>=60);}).sort(function(a,b){return g.relations[b].trust-g.relations[a].trust||(a<b?-1:1);})[0]||null;}
H.EVENTS['world.invasion']={
 make:function(s){var q=ensure(s),t=q&&q.threat;if(!t||t.year!==s.year||!own(s))return null;var g=s.globalPower,a=t.from;
  if(!eligible(s,a,g.home)||H.beta.homeConflict(s)||s.realm.war||!G.authority(s)){delete q.threat;return null;}
  var c=cost(s,220),f=G.funds(s),friend=friendOf(s,a),word=oddsWord(strength(s,g.home)-strength(s,a));
  var o=[{k:'fight',r:'Meet them in the field',d:word+'. The war is decided by the strength of the two states over several years; under Politics you can mobilise or make peace'},
   {k:'tribute',r:'Pay tribute',d:c+' public funds and −6 prestige. A truce for ten years'},
   {k:'help',r:friend?'Call on '+friend:'Call on a friendly power',d:friend?friend+' sends help and you begin the war with the upper hand. '+friend+' will think less of you for it':''},
   {k:'yield',r:'Submit to '+a,d:'No war. '+g.home+' is ruled by '+a+': you lose the crown and the offices of state, keep your property and lesser titles, and pay tribute'}];
  if(f<c){o[1].on=false;o[1].why='The treasury holds only '+Math.round(f)+' public funds';}
  if(!friend){o[2].on=false;o[2].why='No friendly power answers';}
  return {title:a+' marches on '+g.home,text:'An army of '+a+' has crossed into '+g.home+'. As its ruler the answer is yours.',data:{from:a,c:c,friend:friend,keys:o.map(function(x){return x.k;})},options:o};},
 resolve:function(s,i,d){var q=ensure(s),g=s.globalPower,b=s.betaWorld,k=d.keys[i],a=d.from;delete q.threat;
  if(k==='fight'||k==='help'){if(!H.beta.start(s,a,g.home)){record(s,a+' turned back at the border of '+g.home+'.');return;}
   if(k==='help'&&d.friend){var w=H.beta.homeConflict(s);w.balance=-25;g.relations[d.friend].trust=clamp(g.relations[d.friend].trust-10,0,100);record(s,d.friend+' sent help to '+g.home+' against '+a+'.');}}
  else if(k==='tribute'){G.pay(s,d.c);b.ceasefires[H.beta.key(a,g.home)]=s.year+10;H.addPres(s,-6);P.home(s).support=clamp(P.home(s).support-4,0,100);record(s,g.home+' paid tribute to '+a+' to be left in peace.');}
  else acquire(s,a,g.home);}
};
H.hooks.events.push(function(s){var q=s.conquest;if(q&&q.threat&&q.threat.year===s.year)s.evq.push('world.invasion');});
H.hooks.actions.push(choices);H.hooks.year.push(annual);
var newGame=H.newGame;H.newGame=function(o){var s=newGame(o);ensure(s);return s;};
H.conquest={subdue:function(s,ruler){return acquire(s,ruler,s.globalPower.home);},occupied:occupied,tribute:tribute,annexedKingdom:annexedKingdom,revoltOdds:revoltOdds,reach:function(s,n){return own(s)?reach(s,n):null;},grace:GRACE,campaignGain:CAMPAIGN,homePressure:HOME_PRESSURE,safeUntil:safeUntil,respite:RESPITE,respiteFreed:RESPITE_FREE,prehistory:prehistory,empires:function(s){var q=ensure(s),o={};if(!q)return [];Object.keys(q.domains).forEach(function(n){var c=q.domains[n].controller;(o[c]=o[c]||[]).push(n);});return Object.keys(o).map(function(c){return {ruler:c,subjects:o[c].sort()};}).sort(function(a,b){return b.subjects.length-a.subjects.length||(a.ruler<b.ruler?-1:1);});},strength:strength,ensure:ensure,holder:holder,independent:independent,eligible:eligible,progress:progress,winner:winner,settle:settle,annual:annual,controlled:function(s){var q=ensure(s);return q?Object.keys(q.domains).filter(function(n){return controls(s,n);}):[];}};
})(typeof window!=='undefined'?window:globalThis);
