/* Beta 0.1: era events, economic cycles and abstract international conflict.
   This is a fictional simulation, not a reconstruction of actual wars. */
(function(root){
'use strict';
var H=root.Heirs,P=H.politics,G=H.globalPower;
function clamp(v){return Math.max(0,Math.min(100,Math.round(v)));}
function roll(b,k,y){return H.seeded(H.hash(b.seed+'|beta|'+k+'|'+y))();}
function ensure(s){var g=G.ensure(s);if(!g)return null;if(!s.betaWorld||s.betaWorld.version!==1)s.betaWorld={version:1,seed:g.seed,lastYear:s.year-1,cycle:0,conflicts:[],history:[],ceasefires:{},defence:'standard'};return s.betaWorld;}
function cost(s,n){return Math.round(n*H.eraOf(s).prices);}
function record(s,b,msg){b.history.push({year:s.year,text:msg});if(b.history.length>100)b.history.shift();H.log(s,msg,'milestone');}
function key(a,b){return [a,b].sort().join('|');}
function conflict(b,a,n){return b.conflicts.find(function(w){return key(w.a,w.b)===key(a,n);});}
function homeConflict(s){var b=s.betaWorld,g=s.globalPower;return b&&g?b.conflicts.find(function(w){return w.a===g.home||w.b===g.home;})||null:null;}
function other(w,home){return w.a===home?w.b:w.a;}
function protectedPair(s,b,a,n){var g=s.globalPower,r=a===g.home?g.relations[n]:n===g.home?g.relations[a]:null,f=g.federation;return !!(r&&(r.treaty||r.alliance)||f&&f.members.includes(a)&&f.members.includes(n)||b.ceasefires[key(a,n)]>s.year);}
function start(s,a,n){var b=ensure(s),g=s.globalPower;if(!b||a===n||(H.conquest&&!H.conquest.eligible(s,a,n))||!g.budgets[a]||!g.budgets[n]||conflict(b,a,n)||protectedPair(s,b,a,n)||((a===g.home||n===g.home)&&s.realm.war))return false;
 if(b.conflicts.some(function(w){return w.a===a||w.b===a||w.a===n||w.b===n;}))return false;
 var w={a:a,b:n,since:s.year,years:0,pressure:0,balance:0};b.conflicts.push(w);record(s,b,(H.dy(s)<1900?'War: ':'International conflict: ')+a+' and '+n+'.');return true;}
function end(s,b,w,reason){b.conflicts=b.conflicts.filter(function(x){return x!==w;});b.ceasefires[key(w.a,w.b)]=s.year+8;var g=s.globalPower;if(w.a===g.home||w.b===g.home){var r=g.relations[other(w,g.home)];r.trust=clamp(r.trust+15);}
 record(s,b,w.a+' and '+w.b+' ended their conflict: '+reason+'.');}
function step(s,b,w){var g=s.globalPower,p=s.politics;w.years++;[w.a,w.b].forEach(function(n){var a=g.budgets[n],c=p.countries[n],expense=cost(s,n===g.home&&b.defence==='mobilized'?160:90);var paid=Math.min(a.treasury,expense);a.treasury-=paid;a.debt+=expense-paid;c.economy=clamp(c.economy-2);c.support=clamp(c.support-2);});w.pressure=clamp(w.pressure+12+Math.floor(roll(b,key(w.a,w.b),s.year)*8));if(H.conquest)H.conquest.progress(s,w);/* 0.7.1, worlds of their own: a ruler who holds the decisive advantage is told so, and a chance peace does not take the victory away before it can be settled */var lead=!!(H.epoch&&H.epoch.unique(s)&&H.conquest&&G.authority(s)&&H.conquest.winner(w)===g.home);if(lead&&!w.told){w.told=1;H.log(s,'Your armies hold the decisive advantage over '+other(w,g.home)+'. From the second year of the war you can settle it under Politics and rule '+other(w,g.home)+'; if you do not, the war ends in a plain peace.','milestone');}if(w.years>=8||w.pressure>=90&&w.years>=5||(!lead&&w.years>=3&&roll(b,key(w.a,w.b)+' peace',s.year)<.12)){var settled=H.conquest&&H.conquest.settle(s,w);end(s,b,w,settled?'territorial settlement':'negotiated ceasefire');}}
function annual(s){var b=ensure(s);if(!b||b.lastYear>=s.year)return;var g=s.globalPower,p=s.politics;b.lastYear=s.year;
 /* 0.7.1: in a world of its own the dynasty's country can be at war before the modern age (a war of conquest it began, or an invasion it chose to fight) */
 if(H.dy(s)<1900&&H.epoch&&H.epoch.unique(s)){var hw=homeConflict(s);if(hw)step(s,b,hw);}
 if(H.dy(s)<1800)return;
 b.cycle=Math.max(-20,Math.min(20,Math.round(b.cycle*.7+(roll(b,'cycle',s.year)-.5)*18)));
 // Independent AI fiscal responses to deficits and domestic pressure.
 Object.keys(g.budgets).forEach(function(n){if(n===g.home&&G.authority(s))return;var a=g.budgets[n],c=p.countries[n];if(a.debt>Math.max(500,a.treasury*2)&&roll(b,n+' fiscal',s.year)<.35){a.tax=Math.min(40,a.tax+5);a.spending='austerity';}else if(a.treasury>cost(s,600)&&c.support<45){a.tax=Math.max(10,a.tax-5);a.spending='expanded';}else if(a.debt===0&&c.support>60)a.spending='balanced';});
 Object.keys(g.relations).forEach(function(n){var r=g.relations[n],c=p.countries[n];if(!r.treaty&&!homeConflict(s)&&!s.realm.war&&r.trust>=65&&roll(b,n+' offer',s.year)<.04){r.treaty=true;record(s,b,n+' proposed and concluded a peace agreement.');}if(!r.trade&&r.trust>=55&&roll(b,n+' trade',s.year)<.06){r.trade=true;record(s,b,n+' opened a trade agreement.');}if(r.treaty&&r.trade&&!r.alliance&&r.trust>=85&&c.support>=45&&roll(b,n+' ally',s.year)<.025){r.alliance=true;record(s,b,n+' joined a defensive alliance.');}});
 if(H.dy(s)<1900)return;
 b.conflicts.slice().forEach(function(w){step(s,b,w);});
 var ns=Object.keys(p.countries).sort();
 if(b.conflicts.length<3&&roll(b,'new crisis',s.year)<.08){var a=ns[Math.floor(roll(b,'a',s.year)*ns.length)],n=ns[Math.floor(roll(b,'b',s.year)*ns.length)];if(G.continent(a)===G.continent(n)&&P.instability(p.countries[a])>=35)start(s,a,n);}
 if(!homeConflict(s)&&!(H.conquest&&H.conquest.safeUntil(s)>s.year)){var threats=Object.keys(g.relations).filter(function(n){return g.relations[n].trust<=25&&G.continent(n)===G.continent(g.home)&&!protectedPair(s,b,g.home,n);});if(threats.length&&roll(b,'home crisis',s.year)<.08)start(s,threats[0],g.home);}
}
function multiplier(s){var b=s.betaWorld;if(!b||H.dy(s)<1800)return 1;var c=P.home(s);return Math.max(.75,Math.min(1.25,1+(b.cycle||0)/100+(c?(c.economy-50)/300:0)-(homeConflict(s)?.08:0)));}
function choices(s,A){var b=ensure(s);if(!b||!G.authority(s))return;var early=H.dy(s)<1900;if(early&&!(H.epoch&&H.epoch.unique(s)&&homeConflict(s)))return;var g=s.globalPower,w=homeConflict(s),c=cost(s,80),funds=G.funds(s);
 var rows=['standard','mobilized'].filter(function(x){return x!==b.defence;}).map(function(x){return {arg:x,name:x==='standard'?'Standard defence':'Emergency mobilization',det:x==='standard'?'Restore standard costs':'Higher annual conflict expense; +8 military loyalty',on:x==='standard'||funds>=c,why:'Insufficient public funds'};});
 A('modern_defence','Politics','Set defence posture','Current: '+b.defence,true,'',{choice:rows,title:'Defence posture'});
 var targets=Object.keys(g.relations).filter(function(n){return (H.dy(s)>=1950||G.continent(n)===G.continent(g.home))&&(!H.conquest||H.conquest.eligible(s,g.home,n))&&!protectedPair(s,b,g.home,n)&&!b.conflicts.some(function(w){return w.a===n||w.b===n;});}).map(function(n){return {arg:n,name:n,det:'Requires trust ≤ 25 · '+c+' public funds · economic and public-support costs',on:!w&&!s.realm.war&&g.relations[n].trust<=25&&funds>=c,why:'Requires low trust, funds and no active conflict or legacy war'};});
 if(targets.length&&!early)A('modern_conflict','Politics','Declare international conflict','Abstract conflict with possible territorial settlement',targets.some(function(x){return x.on;}),'No eligible state',{choice:targets,title:'International conflict'});
 if(w)A('modern_peace','Politics','Negotiate a ceasefire','Ends conflict · '+c+' public funds · eight-year truce',funds>=c,'Insufficient public funds');
}
H.DO.modern_defence=function(s,x){var b=ensure(s);if(x==='mobilized'){if(!G.pay(s,cost(s,80)))return;P.home(s).military=clamp(P.home(s).military+8);}b.defence=x;record(s,b,'National defence posture: '+x+'.');};
H.DO.modern_conflict=function(s,n){if(start(s,s.globalPower.home,n))G.pay(s,cost(s,80));};
H.DO.modern_peace=function(s){var b=ensure(s),w=homeConflict(s);if(w&&G.pay(s,cost(s,80)))end(s,b,w,'diplomatic agreement');};
H.hooks.actions.push(choices);H.hooks.year.push(annual);
var events=[
 ['industrial_job',1800,1899,'Industrial expansion','A growing factory offers paid training.','Pay for vocational training','Take the temporary work',35,24,'career'],
 ['rail_trade',1850,1910,'Railway connection','A new railway links nearby commercial centres.','Invest in a supply contract','Accept a modest opportunity',42,28,'business'],
 ['workplace_safety',1800,1949,'Workplace safety','New safety standards require improvements.','Pay for safer equipment','Cut back on work',24,0,'health'],
 ['recession',1900,9999,'Economic downturn','Demand has weakened and families face a difficult year.','Pay for additional training','Reduce expenses',30,0,'career'],
 ['public_health',1900,9999,'Public health initiative','A local clinic offers a preventive health programme.','Pay for check-ups','Take time to rest',20,0,'health'],
 ['rebuild',1945,1979,'Reconstruction opportunity','A local rebuilding programme needs skilled workers and investors.','Support the project','Take paid work',50,35,'business'],
 ['education',1950,9999,'Continuing education','A training centre offers an advanced qualification course.','Enrol in the course','Keep working',30,15,'career'],
 ['computers',1980,2009,'Personal computing','Affordable computers create new opportunities for families and businesses.','Invest in computer training','Stay with existing methods',35,10,'career'],
 ['digital_market',2000,9999,'Digital marketplace','Online services open access to new customers.','Invest in your reputation','Accept a small contract',40,30,'business'],
 ['cyber_risk',2000,9999,'Digital service disruption','A service outage disrupts business and daily life.','Pay for contingency measures','Accept the disruption',25,0,'health'],
 ['automation',2050,9999,'Automation transition','Automation changes the skills demanded by employers.','Retrain for the new economy','Take a short contract',45,20,'career'],
 ['space_industry',2050,9999,'Space industry demand','Research organisations seek new services and skilled suppliers.','Sponsor a research partnership','Accept a support contract',60,40,'business']
];
events.forEach(function(a){H.EVENTS['beta_'+a[0]]={cooldown:5,weight:function(s){var d=H.dy(s);return s.geography&&d>=a[1]&&d<=a[2]?7:0;}};});
events.forEach(function(a){var e=H.EVENTS['beta_'+a[0]];e.make=function(s){var c=cost(s,a[7]),g=cost(s,a[8]);return {title:a[3],text:a[4],data:{cost:c,gain:g},options:[{k:'invest',r:a[5],d:'−'+c+' gold · '+(a[9]==='career'?'+6 skill XP':a[9]==='health'?'+12 health':'+12 prestige'),on:s.gold>=c,why:'Not enough private gold'},{k:'decline',r:a[6],d:g?'+'+g+' gold':'No cost'}]};};e.resolve=function(s,i,d){if(i===0){s.gold-=d.cost;if(a[9]==='career'){H.gainXp(s,s.p.trade,6);}else if(a[9]==='health')H.hurt(s,12);else H.addPres(s,12);H.log(s,a[3]+': investment completed.','good');}else{s.gold+=d.gain;H.log(s,a[3]+': alternative chosen (+'+d.gain+' gold).','n');}};});
var common=['festival','legacy','robbery','fever','sickChild','fire','lostChild','weddingFeast','gossip','foundling','flood','drought','rivalOffer','rivalTrouble','rivalWedding','nDebtor','nNewcomer','nBadWinter','nNanny','nTwins','nLabourShortage','bank.collector','bank.run'];
function eventAllowed(s,id){return !s.geography||H.dy(s)<1800||id.indexOf('beta_')===0||common.includes(id)||(s.p.trade==='farmer'&&['goodHarvest','badHarvest','fieldBlight'].includes(id));}
H.eventCount=Object.keys(H.EVENTS).length;
var newGame=H.newGame;H.newGame=function(o){var s=newGame(o);ensure(s);return s;};
H.beta={start:start,key:key,finishConflict:function(s,w,reason){end(s,ensure(s),w,reason);},ensure:ensure,annual:annual,multiplier:multiplier,conflictExpense:function(s){var b=s.betaWorld;return b&&homeConflict(s)?cost(s,b.defence==='mobilized'?160:90):0;},homeConflict:homeConflict,protectedPair:protectedPair,eventAllowed:eventAllowed,events:events.map(function(a){return 'beta_'+a[0];})};
})(typeof window!=='undefined'?window:globalThis);
