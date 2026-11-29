'use strict';
// Living World accounting (Beta 0.6 groundwork): population is conserved year by year, local places stay inside the home country,
// and (0.6) only the places the dynasty touched are stored; the others are derived. Fictional gameplay population, not census data.
const assert=require('node:assert');
const {load}=require('./helpers/engine.cjs'),{makeBot}=require('./helpers/bot.cjs');
const H=load(),{step}=makeBot(H);let n=0;const problems=[];
const ok=(c,m)=>{n++;if(!c&&problems.length<20)problems.push(m);};
let years=0;
for(const [sc,country,seed,span] of [['modern','PT',51,60],['global','BR',52,60],['reason','JP',53,60],['postwar','ENG',54,60],['foundation','IN',55,40]]){
  const ctx=sc+'/'+country;H.setRng(H.seeded(seed));
  const place=H.geo.list(country)[Math.min(5,H.geo.list(country).length-1)].id;
  const s=H.newGame({name:'Liv',house:'Test',origin:'craftsman',scenario:sc,geography:H.geo.create(country,place)});
  // 0.6: only the dynasty's four places are stored at the start; every other catalogue place is derived on demand
  ok(JSON.stringify(Object.keys(s.living.places).sort())===JSON.stringify(H.geo.places(s.geography).map(p=>p.id).sort()),ctx+': stored places are not exactly the four known places');
  ok(s.living.version===2,ctx+': living version');
  let prev=JSON.parse(JSON.stringify(s.living)),last=s.year,steps=0;const stop=s.year+span;
  while(s.phase!=='end'&&s.year<stop&&steps++<30000){
    step(s);
    if(s.year!==last&&s.living.lastYear===s.year-1||s.year!==last&&s.living.lastYear===s.year){
      if(s.year-last!==1){last=s.year;prev=JSON.parse(JSON.stringify(s.living));continue;}
      const q=s.living;years++;
      let mig=0;
      for(const [name,c] of Object.entries(q.countries)){const o=prev.countries[name];const d=c.population-o.population;
        ok(Math.abs(d-(c.births-c.deaths+c.netMigration))<=1,ctx+'@'+s.year+' '+name+': population changed by '+d+' but births-deaths+migration is '+(c.births-c.deaths+c.netMigration));
        ok(c.population>0&&c.jobs>0&&c.housing>0,ctx+'@'+s.year+' '+name+': non-positive population, jobs or housing');
        mig+=c.netMigration;}
      ok(Math.abs(mig)<=1,ctx+'@'+s.year+': migration between countries does not add up to zero ('+mig+')');
      const home=q.countries[q.home];let sum=0;
      for(const [id,c] of Object.entries(q.places)){const o=prev.places[id];sum+=c.population;
        const d=c.population-o.population;ok(Math.abs(d-(c.births-c.deaths+c.netMigration))<=2,ctx+'@'+s.year+' '+id+': local change '+d+' vs '+(c.births-c.deaths+c.netMigration));
        ok(c.population>=1&&c.jobs>=1&&c.housing>=1,ctx+'@'+s.year+' '+id+': non-positive');}
      ok(sum<=home.population*.85+Object.keys(q.places).length,ctx+'@'+s.year+': local places ('+sum+') exceed 85% of the home country ('+home.population+')');
      prev=JSON.parse(JSON.stringify(q));last=s.year;
    }else if(s.year!==last){last=s.year;prev=JSON.parse(JSON.stringify(s.living));}
  }
}
ok(years>150,'enough yearly transitions were checked ('+years+')');
if(problems.length)console.error(problems.join('\n'));
assert.strictEqual(problems.length,0,problems.length+' problem(s); first: '+problems[0]);
console.log(n+' accounting checks passed over '+years+' simulated years in 5 countries');
