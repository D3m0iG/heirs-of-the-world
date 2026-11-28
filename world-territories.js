/* Real geographic reference, alternate-history territorial model.
   Legacy engine IDs remain stable to preserve ownership and war saves. */
(function(root){
'use strict';
var H=root.Heirs, G=H.geo;
var homes={"PT":[["Santarém",39.24,-8.69],["Porto",41.15,-8.61],["Coimbra",40.21,-8.43],["Braga",41.55,-8.43],["Faro",37.02,-7.93],["Évora",38.57,-7.91],["Viseu",40.66,-7.91],["Lisboa",38.72,-9.14]],"ENG":[["Wiltshire",51.35,-1.99],["Kent",51.28,0.52],["Yorkshire",53.96,-1.08],["Northumberland",55.3,-1.7],["Bristol",51.45,-2.59],["Norfolk",52.63,1.3],["Lancashire",53.76,-2.7],["London",51.51,-0.13]],"FR":[["Alsace",48.58,7.75],["Normandy",49.44,1.1],["Lyon",45.76,4.84],["Brittany",48.11,-1.68],["Bordeaux",44.84,-0.58],["Toulouse",43.6,1.44],["Provence",43.3,5.37],["Paris",48.86,2.35]],"ES":[["Aragón",41.65,-0.88],["Galicia",42.88,-8.54],["Toledo",39.86,-4.03],["Castile",41.65,-4.72],["Barcelona",41.39,2.17],["Valencia",39.47,-0.38],["Andalusia",37.39,-5.99],["Madrid",40.42,-3.7]],"DE":[["Franconia",49.45,11.08],["Saxony",51.05,13.74],["Cologne",50.94,6.96],["Lower Saxony",52.38,9.74],["Hamburg",53.55,9.99],["Hesse",50.11,8.68],["Bavaria",48.14,11.58],["Berlin",52.52,13.41]],"IT":[["Tuscany",43.32,11.33],["Piedmont",45.07,7.69],["Florence",43.77,11.25],["Lombardy",45.46,9.19],["Venice",45.44,12.33],["Liguria",44.41,8.93],["Campania",40.85,14.27],["Rome",41.9,12.5]],"NL":[["South Holland",52.08,4.31],["Friesland",53.2,5.8],["Utrecht",52.09,5.12],["Groningen",53.22,6.57],["Rotterdam",51.92,4.48],["Zeeland",51.5,3.61],["North Brabant",51.69,5.3],["Amsterdam",52.37,4.9]],"BE":[["West Flanders",51.21,3.22],["Limburg",50.93,5.34],["Liège",50.63,5.57],["East Flanders",51.05,3.72],["Antwerp",51.22,4.4],["Namur",50.47,4.87],["Hainaut",50.45,3.95],["Brussels",50.85,4.35]]};
var neighbours={"PT":["Spain","France","England"],"ENG":["France","Scotland","Ireland"],"FR":["Germany","England","Spain"],"ES":["France","Portugal","Italy"],"DE":["Poland","Denmark","France"],"IT":["Austria","Switzerland","France"],"NL":["Germany","England","Belgium"],"BE":["Germany","Netherlands","France"]};
var foreign={"Spain":[["Galicia",42.88,-8.54],["Castile",41.65,-4.72],["Andalusia",37.39,-5.99],["Madrid",40.42,-3.7]],"France":[["Brittany",48.11,-1.68],["Bordeaux",44.84,-0.58],["Lyon",45.76,4.84],["Paris",48.86,2.35]],"England":[["Kent",51.28,0.52],["Yorkshire",53.96,-1.08],["Bristol",51.45,-2.59],["London",51.51,-0.13]],"Scotland":[["Highlands",57.48,-4.22],["Aberdeen",57.15,-2.09],["Glasgow",55.86,-4.25],["Edinburgh",55.95,-3.19]],"Ireland":[["Connacht",53.27,-9.05],["Munster",51.9,-8.47],["Ulster",54.6,-5.93],["Dublin",53.35,-6.26]],"Germany":[["Hamburg",53.55,9.99],["Cologne",50.94,6.96],["Bavaria",48.14,11.58],["Berlin",52.52,13.41]],"Portugal":[["Porto",41.15,-8.61],["Coimbra",40.21,-8.43],["Faro",37.02,-7.93],["Lisboa",38.72,-9.14]],"Italy":[["Lombardy",45.46,9.19],["Venice",45.44,12.33],["Campania",40.85,14.27],["Rome",41.9,12.5]],"Poland":[["Pomerania",54.35,18.65],["Greater Poland",52.41,16.93],["Lesser Poland",50.06,19.94],["Warsaw",52.23,21.01]],"Denmark":[["Jutland",56.16,10.2],["Funen",55.4,10.39],["Zealand",55.64,12.08],["Copenhagen",55.68,12.57]],"Austria":[["Tyrol",47.27,11.39],["Salzburg",47.81,13.04],["Styria",47.07,15.44],["Vienna",48.21,16.37]],"Switzerland":[["Geneva",46.2,6.15],["Zurich",47.37,8.54],["Basel",47.56,7.59],["Bern",46.95,7.45]],"Belgium":[["Flanders",51.05,3.72],["Antwerp",51.22,4.4],["Wallonia",50.47,4.87],["Brussels",50.85,4.35]],"Netherlands":[["Friesland",53.2,5.8],["Utrecht",52.09,5.12],["Rotterdam",51.92,4.48],["Amsterdam",52.37,4.9]]};
var homeIds=H.PROV_ORDER.filter(function(id){return H.PROV[id].realm==='crown';});
var groups=['valdrenne','korvath','ostmar'], original={},oldKingdoms={},oldTitles=H.TITLES.map(function(t){return Object.assign({},t);});
H.PROV_ORDER.forEach(function(id){original[id]=Object.assign({},H.PROV[id]);});
H.KINGDOM_ORDER.forEach(function(id){oldKingdoms[id]=Object.assign({},H.KINGDOMS[id]);});
function model(g){g=G.normalize(g);if(!g||!homes[g.country])return null;var result={},names={crown:G.countryName(g)};
 function add(ids,rows,k){ids.forEach(function(id,i){var r=rows[i===ids.length-1?rows.length-1:i];result[id]={id:id,name:r[0],lat:r[1],lon:r[2],realm:k,country:names[k]};});}
 add(homeIds,homes[g.country],'crown');
 groups.forEach(function(k,i){names[k]=neighbours[g.country][i];add(H.PROV_ORDER.filter(function(id){return original[id].realm===k;}),foreign[names[k]],k);});
 return {country:g.country,names:names,territories:result};
}
var active=null,priorActivate=G.activate;
G.activate=function(g){var ret=priorActivate(g);active=model(ret);
 H.PROV_ORDER.forEach(function(id){var p=H.PROV[id],t=active&&active.territories[id];p.name=t?t.name:original[id].name;p.lat=t?t.lat:undefined;p.lon=t?t.lon:undefined;});
 H.KINGDOM_ORDER.forEach(function(id){var k=H.KINGDOMS[id],n=active&&active.names[id];k.name=n||oldKingdoms[id].name;k.short=n||oldKingdoms[id].short;k.text=n?'Alternate-history territory of '+n+'. Political borders and institutions are simulated.':oldKingdoms[id].text;});
 H.TITLES[2].m=active&&active.country!=='ENG'?'Count':oldTitles[2].m;H.TITLES[4].text=active?'You hold the crown of '+active.names.crown+'. Its remaining territories answer to you.':oldTitles[4].text;
 return ret;
};
var priorNew=H.newGame;
H.newGame=function(o){G.activate(o&&!o.daily?o.geography:null);var s=priorNew(o);G.activate(s.geography);return s;};
var priorTitle=H.titleName;
H.titleName=function(s,i){var t=priorTitle(s,i),m=model(s.geography),level=i===undefined?s.realm.title:i;if(!m)return t;if(level===4)return (s.p.sex==='f'?'Queen':'King')+' of '+m.names.crown;if(level===2&&m.country!=='ENG'&&s.p.sex!=='f')return 'Count';return t;};
H.world={model:model,active:function(){return active;},countries:function(){var names=Object.keys(foreign);return names.map(function(name){var p=foreign[name][3];return {name:name,capital:p[0],lat:p[1],lon:p[2]};});}};
})(typeof window!=='undefined'?window:globalThis);
