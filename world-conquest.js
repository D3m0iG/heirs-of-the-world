/* Beta 0.2 — abstract sovereignty and territorial outcomes.
   Fictional strategy mechanics only; country identities remain stable in saves. */
(function(root){
'use strict';
var H=root.Heirs,G=H.globalPower,P=H.politics;
function clamp(v,min,max){return Math.max(min,Math.min(max,Math.round(v)));}
function ensure(s){if(!s||!s.globalPower)return null;var g=s.globalPower;
 if(!s.conquest||s.conquest.version!==1)s.conquest={version:1,domains:{},history:[],lastYear:s.year-1};
 return s.conquest;}
function holder(s,n){var q=ensure(s);return q&&q.domains[n]?q.domains[n].controller:n;}
function independent(s,n){return holder(s,n)===n;}
function controls(s,n){return !!(s.globalPower&&holder(s,n)===s.globalPower.home);}
function cost(s,n){return Math.round(n*H.eraOf(s).prices);}
function record(s,msg){var q=ensure(s);q.history.push({year:s.year,text:msg});if(q.history.length>120)q.history.shift();H.log(s,msg,'milestone');}
function eligible(s,a,b){var g=s.globalPower;if(!g||!independent(s,a)||!independent(s,b))return false;
 var f=g.federation;return !(f&&f.members.includes(a)&&f.members.includes(b));}
function strength(s,n){var c=s.politics.countries[n],b=s.globalPower.budgets[n];return 25+c.military*.45+c.economy*.30+c.support*.15+Math.min(15,Math.max(0,b.treasury)/(cost(s,100)||1))-(b.debt>cost(s,2000)?8:0)+(n===s.globalPower.home&&s.betaWorld.defence==='mobilized'?8:0);}
function progress(s,w){if(!Number.isFinite(w.balance))w.balance=0;var r=H.seeded(H.hash(s.betaWorld.seed+'|outcome|'+w.a+'|'+w.b+'|'+s.year))();w.balance=clamp(w.balance+clamp((strength(s,w.a)-strength(s,w.b))*.55+(r-.5)*12,-22,22),-100,100);}
function winner(w){return (w.balance||0)>=45?w.a:(w.balance||0)<=-45?w.b:null;}
function acquire(s,a,n){var q=ensure(s),g=s.globalPower;if(!eligible(s,a,n))return false;
 // Release subordinate domains rather than transferring them transitively.
 Object.keys(q.domains).filter(function(k){return q.domains[k].controller===n;}).forEach(function(k){release(s,k,'former controller lost sovereignty');});
 q.domains[n]={controller:a,since:s.year,autonomy:50,resistance:65,investment:0};
 if(g.federation){var f=g.federation;f.members=f.members.filter(function(k){return k!==n;});if(n===g.home){g.federation=null;record(s,'The home-led federation dissolved when its founding state lost sovereignty.');}}
 if(n===g.home){var p=s.politics;p.office=null;p.candidate=null;p.termEnd=null;p.campaign=0;s.realm.king=false;s.realm.title=0;s.realm.owner={};s.realm.since={};s.realm.army=0;s.realm.war=null;s.realm.gov={};s.realm.vas={};s.realm.annexed=[];s.council=0;}
 record(s,n+' entered the administration of '+a+' after a territorial settlement. Private family assets remain separate.');
 return true;}
function release(s,n,reason){var q=ensure(s),d=q.domains[n];if(!d)return false;delete q.domains[n];var k=[n,d.controller].sort().join('|');s.betaWorld.ceasefires[k]=s.year+8;record(s,n+' regained sovereignty ('+reason+').');return true;}
function settle(s,w){var a=winner(w);if(!a)return false;var n=a===w.a?w.b:w.a;if(!eligible(s,a,n))return false;
 // Player victories require a negotiated settlement action; other decisive outcomes resolve automatically.
 if(a===s.globalPower.home)return false;
 return acquire(s,a,n);}
function annual(s){var q=ensure(s);if(!q||q.lastYear>=s.year)return;q.lastYear=s.year;if(H.dy(s)<1900)return;
 var g=s.globalPower;Object.keys(q.domains).forEach(function(n){var d=q.domains[n],c=s.politics.countries[n],b=g.budgets[d.controller],local=g.budgets[n];
 var expense=cost(s,45+Math.round(d.resistance/4)),paid=Math.min(b.treasury,expense);b.treasury-=paid;b.debt+=expense-paid;
 var transfer=Math.min(local.treasury,cost(s,Math.round(c.economy*(100-d.autonomy)/200)));local.treasury-=transfer;b.treasury+=transfer;
 d.resistance=clamp(d.resistance+(50-d.autonomy)*.10+(50-c.support)*.06-(d.investment>0?4:0),0,100);d.investment=Math.max(0,d.investment-1);
 if(d.resistance>=95)release(s,n,'independence movement');});}
function choices(s,A){var q=ensure(s);if(!q||H.dy(s)<1900)return;var g=s.globalPower;
 if(!independent(s,g.home)){var d=q.domains[g.home];A('conquest_self','Politics','Campaign for self-government','Peaceful independence campaign · '+cost(s,20)+' private gold · +10 independence pressure',s.p.age>=18&&s.gold>=cost(s,20),'Requires age 18 and private gold');return;}
 if(!G.authority(s))return;var w=H.beta.homeConflict(s),c=cost(s,160);
 if(w&&winner(w)===g.home){var n=w.a===g.home?w.b:w.a;A('conquest_settle','Politics','Negotiate territorial settlement','Requires decisive advantage, public funds; high initial resistance',w.years>=2&&eligible(s,g.home,n)&&G.funds(s)>=c,'Requires two years of conflict, decisive advantage and public funds');}
 if(w&&winner(w)&&winner(w)!==g.home)A('conquest_yield','Politics','Accept territorial settlement','End conflict; your country loses sovereignty, family assets remain',w.years>=2,'Requires two years of conflict');
 var owned=Object.keys(q.domains).filter(function(n){return controls(s,n);});
 var partners=Object.keys(g.relations).filter(function(n){return independent(s,n)&&!(g.federation&&g.federation.members.includes(n));}).map(function(n){var r=g.relations[n];return {arg:n,name:n,det:'End diplomatic agreements and reduce relations by 30 · −8 public support',on:!w&&(r.trust>0||r.trade||r.treaty||r.alliance),why:'Unavailable during conflict'};});
 if(partners.length)A('conquest_rupture','Politics','Break diplomatic relations','Ends agreements; domestic political penalty',partners.some(function(x){return x.on;}),'No eligible partner',{choice:partners,title:'Diplomatic rupture'});
 if(owned.length){var opts=[];owned.forEach(function(n){var d=q.domains[n];
 opts.push({arg:'invest:'+n,name:'Reconstruction · '+n,det:cost(s,90)+' public funds · reduce resistance by 15',on:G.funds(s)>=cost(s,90)&&d.resistance>0,why:'Requires public funds and resistance'});
 opts.push({arg:'autonomy:'+n,name:'Grant autonomy · '+n,det:'+20 autonomy · −10 resistance',on:d.autonomy<100,why:'Maximum autonomy'});
 opts.push({arg:'release:'+n,name:'Restore independence · '+n,det:'End administration; eight-year truce',on:true});});
 A('conquest_admin','Politics','Administer territories','Public administration and autonomy',true,'',{choice:opts,title:'Territorial administration'});}
}
H.DO.conquest_settle=function(s){var w=H.beta.homeConflict(s),g=s.globalPower,n=w.a===g.home?w.b:w.a;if(G.pay(s,cost(s,160))&&acquire(s,g.home,n))H.beta.finishConflict(s,w,'territorial settlement');};
H.DO.conquest_yield=function(s){var w=H.beta.homeConflict(s),g=s.globalPower,n=w.a===g.home?w.b:w.a;if(acquire(s,n,g.home))H.beta.finishConflict(s,w,'territorial settlement');};
H.DO.conquest_self=function(s){var g=s.globalPower,d=ensure(s).domains[g.home];if(!d)return;s.gold-=cost(s,20);d.resistance=clamp(d.resistance+10,0,100);H.addPres(s,3);record(s,'Your family supported a peaceful self-government campaign.');};
H.DO.conquest_rupture=function(s,n){var r=s.globalPower.relations[n];r.trade=false;r.treaty=false;r.alliance=false;r.trust=clamp(r.trust-30,0,100);P.home(s).support=clamp(P.home(s).support-8,0,100);record(s,'Diplomatic relations with '+n+' were downgraded.');};
H.DO.conquest_admin=function(s,arg){var i=arg.indexOf(':'),k=arg.slice(0,i),n=arg.slice(i+1),d=ensure(s).domains[n];if(k==='invest'&&G.pay(s,cost(s,90))){d.resistance=clamp(d.resistance-15,0,100);d.investment=3;record(s,'Reconstruction funded in '+n+'.');}if(k==='autonomy'){d.autonomy=clamp(d.autonomy+20,0,100);d.resistance=clamp(d.resistance-10,0,100);record(s,'Greater autonomy granted to '+n+'.');}if(k==='release')release(s,n,'voluntary agreement');};
H.hooks.actions.push(choices);H.hooks.year.push(annual);
var newGame=H.newGame;H.newGame=function(o){var s=newGame(o);ensure(s);return s;};
H.conquest={ensure:ensure,holder:holder,independent:independent,eligible:eligible,progress:progress,winner:winner,settle:settle,annual:annual,controlled:function(s){var q=ensure(s);return q?Object.keys(q.domains).filter(function(n){return controls(s,n);}):[];}};
})(typeof window!=='undefined'?window:globalThis);
