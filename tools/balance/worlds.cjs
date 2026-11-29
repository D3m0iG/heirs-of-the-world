'use strict';
// Compares many freshly created worlds (Beta 0.7): for one country and several starting ages, how different is the world the player
// arrives in? Reports the calendar year, who leads, which empires exist, how many countries are ruled by another, the home country's
// population and regime. No play: this is the state of the world on the first day. Usage: node tools/balance/worlds.cjs [--worlds=60] [--country=PT] [--history=unique]
const {load}=require('../../tests/helpers/engine.cjs');const H=load();
const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const N=Number(arg('worlds',60)),C=arg('country','PT'),HIST=arg('history','unique');
const q=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*a.length))];};
const fmt=n=>n>=1e6?(n/1e6).toFixed(1)+' M':Math.round(n/1e3)+' k';
for(const sc of (arg('ages','empire,reason,modern,global')).split(',')){
  const years=[],subj=[],emp=[],big=[],homeRules=[],pops=[],world=[],regimes={},leaders={},rulers={},sig=new Set();let t=Date.now();
  for(let i=0;i<N;i++){H.setRng(H.seeded(9000+i*31));const s=H.newGame({name:'W',house:'T',origin:'craftsman',scenario:sc,history:HIST,geography:H.geo.create(C,H.geo.list(C)[0].id)});
    const E=H.conquest.empires(s),home=s.politics.home;years.push(s.year);subj.push(Object.keys(s.conquest.domains).length);emp.push(E.length);big.push(E.length?E[0].subjects.length:0);
    homeRules.push((E.find(e=>e.ruler===home)||{subjects:[]}).subjects.length);pops.push(s.living.countries[home].population);world.push(Object.values(s.living.countries).reduce((a,c)=>a+c.population,0));
    regimes[s.politics.countries[home].regime]=(regimes[s.politics.countries[home].regime]||0)+1;
    if(H.epoch.unique(s)){const r=H.epoch.ranking(s)[0].name;leaders[r]=(leaders[r]||0)+1;}E.forEach(e=>{rulers[e.ruler]=(rulers[e.ruler]||0)+1;});
    sig.add(E.map(e=>e.ruler+'>'+e.subjects.join('+')).join('|')+'#'+s.politics.countries[home].regime+'#'+s.year);}
  const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>k+' '+Math.round(v/N*100)+'%').join(', ');
  console.log('\n'+H.SCENARIOS[sc].name.replace(/,\s*\d{4}$/,'')+' — '+N+' worlds, '+H.geo.countryName(H.geo.create(C,H.geo.list(C)[0].id))+', '+HIST+' ('+((Date.now()-t)/N).toFixed(0)+' ms per new game)');
  console.log('  calendar year of the start: '+q(years,.05)+' … '+q(years,.5)+' … '+q(years,.95)+'   (5% … median … 95%)');
  console.log('  countries ruled by another: '+q(subj,.05)+' … '+q(subj,.5)+' … '+q(subj,.95)+' of 27; empires: '+q(emp,.05)+' … '+q(emp,.5)+' … '+q(emp,.95)+'; largest empire: '+q(big,.5)+' (most '+Math.max(...big)+') subjects');
  console.log('  home country rules others in '+Math.round(homeRules.filter(x=>x>0).length/N*100)+'% of worlds; worlds with no empire at all: '+Math.round(emp.filter(x=>!x).length/N*100)+'%');
  console.log('  home population: '+fmt(q(pops,.05))+' … '+fmt(q(pops,.5))+' … '+fmt(q(pops,.95))+'; world: '+fmt(q(world,.05))+' … '+fmt(q(world,.5))+' … '+fmt(q(world,.95)));
  console.log('  home regime: '+top(regimes));
  if(Object.keys(leaders).length)console.log('  most advanced country: '+Object.keys(leaders).length+' different ('+top(leaders)+')');
  console.log('  empire builders: '+Object.keys(rulers).length+' different ('+top(rulers)+')');
  console.log('  different worlds (empires + home regime + year): '+sig.size+' of '+N);
}
