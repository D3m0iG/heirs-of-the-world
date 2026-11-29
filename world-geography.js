/* Phase 1: geographical identities over legacy gameplay slots. */
(function(root){
  'use strict';
  var H=root.Heirs;
  var slots=['hollowford','stonebridge','merrowport','highcrest'];
  var profiles={
    PT:{name:'Portugal',places:[
      ['pt-sacavem','Sacavém','Lisboa',38.79,-9.11],
      ['pt-sintra','Sintra','Lisboa',38.80,-9.39],
      ['pt-porto','Porto','Porto',41.15,-8.61],
      ['pt-lisboa','Lisboa','Lisboa',38.72,-9.14]]},
    ENG:{name:'England',places:[
      ['eng-castle-combe','Castle Combe','Wiltshire',51.49,-2.23],
      ['eng-canterbury','Canterbury','Kent',51.28,1.08],
      ['eng-bristol','Bristol','Bristol',51.45,-2.59],
      ['eng-london','London','Greater London',51.51,-0.13]]}
  };
  Object.assign(profiles,{"FR":{"name":"France","places":[["fr-eguisheim","Eguisheim","Alsace",48.04,7.31],["fr-lyon","Lyon","Auvergne-Rhône-Alpes",45.76,4.84],["fr-bordeaux","Bordeaux","Nouvelle-Aquitaine",44.84,-0.58],["fr-paris","Paris","Île-de-France",48.86,2.35]]},"ES":{"name":"Spain","places":[["es-albarracin","Albarracín","Aragón",40.41,-1.44],["es-toledo","Toledo","Castilla-La Mancha",39.86,-4.03],["es-barcelona","Barcelona","Catalunya",41.39,2.17],["es-madrid","Madrid","Madrid",40.42,-3.7]]},"DE":{"name":"Germany","places":[["de-rothenburg","Rothenburg ob der Tauber","Bayern",49.38,10.18],["de-cologne","Köln","Nordrhein-Westfalen",50.94,6.96],["de-hamburg","Hamburg","Hamburg",53.55,9.99],["de-berlin","Berlin","Berlin",52.52,13.41]]},"IT":{"name":"Italy","places":[["it-san-gimignano","San Gimignano","Toscana",43.47,11.04],["it-florence","Firenze","Toscana",43.77,11.25],["it-venice","Venezia","Veneto",45.44,12.33],["it-rome","Roma","Lazio",41.9,12.5]]},"NL":{"name":"Netherlands","places":[["nl-hendrik-ido-ambacht","Hendrik-Ido-Ambacht","Zuid-Holland",51.84,4.64],["nl-dordrecht","Dordrecht","Zuid-Holland",51.81,4.67],["nl-rotterdam","Rotterdam","Zuid-Holland",51.92,4.48],["nl-amsterdam","Amsterdam","Noord-Holland",52.37,4.9]]},"BE":{"name":"Belgium","places":[["be-damme","Damme","West-Vlaanderen",51.25,3.28],["be-liege","Liège","Liège",50.63,5.57],["be-antwerp","Antwerpen","Antwerpen",51.22,4.4],["be-brussels","Bruxelles","Brussels",50.85,4.35]]}});
  Object.assign(profiles,{"US":{"name":"United States","places":[["us-concord","Concord","Massachusetts",42.46,-71.35],["us-chicago","Chicago","Illinois",41.88,-87.63],["us-new-york","New York","New York",40.71,-74],["us-washington","Washington","District of Columbia",38.91,-77.04]]},"BR":{"name":"Brazil","places":[["br-paraty","Paraty","Rio de Janeiro",-23.22,-44.71],["br-sao-paulo","São Paulo","São Paulo",-23.55,-46.63],["br-rio","Rio de Janeiro","Rio de Janeiro",-22.91,-43.17],["br-brasilia","Brasília","Distrito Federal",-15.79,-47.88]]},"EG":{"name":"Egypt","places":[["eg-siwa","Siwa","Matrouh",29.2,25.52],["eg-luxor","Luxor","Luxor",25.69,32.64],["eg-alexandria","Alexandria","Alexandria",31.2,29.92],["eg-cairo","Cairo","Cairo",30.04,31.24]]},"IN":{"name":"India","places":[["in-hampi","Hampi","Karnataka",15.34,76.46],["in-jaipur","Jaipur","Rajasthan",26.91,75.79],["in-mumbai","Mumbai","Maharashtra",19.08,72.88],["in-delhi","New Delhi","Delhi",28.61,77.21]]},"JP":{"name":"Japan","places":[["jp-shirakawa","Shirakawa","Gifu",36.26,136.9],["jp-kyoto","Kyoto","Kyoto",35.01,135.77],["jp-osaka","Osaka","Osaka",34.69,135.5],["jp-tokyo","Tokyo","Tokyo",35.68,139.69]]},"AU":{"name":"Australia","places":[["au-braidwood","Braidwood","New South Wales",-35.44,149.8],["au-melbourne","Melbourne","Victoria",-37.81,144.96],["au-sydney","Sydney","New South Wales",-33.87,151.21],["au-canberra","Canberra","ACT",-35.28,149.13]]}});
  var original={};
  slots.forEach(function(k){original[k]={name:H.PLACES[k].name,text:H.PLACES[k].text};});
  var originalOrigin={};
  Object.keys(H.ORIGINS).forEach(function(k){originalOrigin[k]=H.ORIGINS[k].text;});
  function baseList(country){
    if(!Object.prototype.hasOwnProperty.call(profiles,country))return [];
    return profiles[country].places.map(function(p,i){return {id:p[0],name:p[1],region:p[2],lat:p[3],lon:p[4],slot:slots[i]};});
  }
  function fold(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
  function list(country){
    var base=baseList(country);
    if(!base.length)return [];
    var rows=((root.HOTW_CATALOG||{})[country]||[]).concat((root.HOTW_IMPORTED||{})[country]||[]);
    var seen=new Set(base.map(function(p){return p.id;})), names=new Set(base.map(function(p){return fold(p.name);}));
    rows.forEach(function(a){
      if(!Array.isArray(a)||typeof a[0]!=='string'||typeof a[1]!=='string'||!Number.isFinite(a[3])||!Number.isFinite(a[4])||seen.has(a[0]))return;
      if(a[0].indexOf('gn-')===0&&names.has(fold(a[1])))return;
      seen.add(a[0]); if(a[0].indexOf('gn-')!==0)names.add(fold(a[1]));
      var idx={village:0,town:1,port:2,capital:3}[a[5]];
      base.push({id:a[0],name:a[1],region:a[2]||'',lat:a[3],lon:a[4],slot:slots[idx===undefined?1:idx],aliases:a[6]||''});
    });
    return base;
  }
  function search(country,q){var needle=fold(q);return list(country).filter(function(p){return !needle||fold(p.name+' '+p.region+' '+(p.aliases||'')).includes(needle);}).sort(function(a,b){return Number(!fold(a.name).startsWith(needle))-Number(!fold(b.name).startsWith(needle))||a.name.localeCompare(b.name);});}
  function resolve(country,id){return list(country).find(function(p){return p.id===id;})||null;}
  function snapshot(p){return {id:p.id,name:p.name,region:p.region,lat:p.lat,lon:p.lon,slot:p.slot};}
  function create(country,id){
    var p=resolve(country,id);if(!p)return null;
    var mapped=baseList(country).map(function(x){return snapshot(x.slot===p.slot?p:x);});
    return {version:2,country:country,birthplace:p.id,places:mapped};
  }
  function normalize(g){
    if(!g||!Object.prototype.hasOwnProperty.call(profiles,g.country))return null;
    if(g.version===1){var p=baseList(g.country).find(function(x){return x.id===g.birthplace;});return p?{version:1,country:g.country,birthplace:p.id}:null;}
    if(g.version!==2||!Array.isArray(g.places)||g.places.length!==4)return null;
    var valid=g.places.every(function(p,i){return p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.region==='string'&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180&&p.slot===slots[i];});
    if(!valid||new Set(g.places.map(function(p){return p.id;})).size!==4||!(g.places.some(function(p){return p.id===g.birthplace;})||resolve(g.country,g.birthplace)))return null;
    return {version:2,country:g.country,birthplace:g.birthplace,places:g.places.map(snapshot)};
  }
  function mapped(g){return g.version===2?g.places:baseList(g.country);}
  function birthplace(g){g=normalize(g);if(!g)return null;var p=mapped(g).find(function(p){return p.id===g.birthplace;})||resolve(g.country,g.birthplace);return p?snapshot(p):null;}
  function places(g){g=normalize(g);return g?mapped(g).map(snapshot):[];}
  function km(a,b){if(!a||!b)return 0;var rad=Math.PI/180, dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad;var h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));}
  function distance(g,a,b){var ps=places(g);return Math.round(km(ps.find(function(p){return p.slot===a;}),ps.find(function(p){return p.slot===b;})));}
  function plot(g){var ps=places(g);if(!ps.length)return [];var lat0=ps.reduce(function(n,p){return n+p.lat;},0)/ps.length,cos=Math.cos(lat0*Math.PI/180);
    var xs=ps.map(function(p){return p.lon*cos;}),ys=ps.map(function(p){return p.lat;});
    var loX=Math.min.apply(null,xs),hiX=Math.max.apply(null,xs),loY=Math.min.apply(null,ys),hiY=Math.max.apply(null,ys);
    var scale=Math.min(250/Math.max(.001,hiX-loX),165/Math.max(.001,hiY-loY));
    var out=ps.map(function(p,i){return Object.assign({},p,{x:160+(xs[i]-(loX+hiX)/2)*scale,y:108- (ys[i]-(loY+hiY)/2)*scale,nudged:false});});
    /* 0.6: places closer than MIN_GAP on the map (a suburb and its city: Sacavém and Lisboa are 5 px apart) are drawn apart so each can be tapped.
       Display only: distances, travel and every rule use the real coordinates. Deterministic: same input, same drawing. */
    var MIN_GAP=16;
    for(var it=0;it<60;it++){var moved=false;
      for(var a=0;a<out.length;a++)for(var b=a+1;b<out.length;b++){
        var dx=out[b].x-out[a].x,dy=out[b].y-out[a].y,d=Math.sqrt(dx*dx+dy*dy);
        if(d>=MIN_GAP-.01)continue;
        if(d<.001){var ang=(a*2+b)*1.3;dx=Math.cos(ang);dy=Math.sin(ang);d=1;}
        var push=(MIN_GAP-d)/2+.05,ux=dx/d,uy=dy/d;
        out[a].x-=ux*push;out[a].y-=uy*push;out[b].x+=ux*push;out[b].y+=uy*push;out[a].nudged=out[b].nudged=true;moved=true;}
      out.forEach(function(q){q.x=Math.max(12,Math.min(308,q.x));q.y=Math.max(16,Math.min(204,q.y));});
      if(!moved)break;}
    return out;
  }
  var active=null;
  function activate(g){
    active=normalize(g);
    var ps=active?mapped(active):[];
    slots.forEach(function(k,i){
      H.PLACES[k].name=active?ps[i].name:original[k].name;
      H.PLACES[k].text=active?kindLabel(active,ps[i])+' in '+ps[i].region+'. Economic and travel rules use the original game model.':original[k].text;
    });
    Object.keys(H.ORIGINS).forEach(function(k){
      H.ORIGINS[k].text=active?originalOrigin[k].replace(/Hollowford|Stonebridge/g,'your starting settlement'):originalOrigin[k];
    });
    return active;
  }
  function countryName(g){return normalize(g)?profiles[g.country].name:'Aldermere';}
  function current(s){var g=normalize(s&&s.geography);return g?mapped(g).find(function(p){return p.slot===s.place;})||null:null;}
  function options(){return Object.keys(profiles).map(function(k){return {id:k,name:profiles[k].name};});}
  var priorNew=H.newGame;
  H.newGame=function(o){
    o=o||{};
    var g=o.daily?null:normalize(o.geography);
    activate(g);
    if(!g)return priorNew(o);
    var origin=H.ORIGINS[o.origin]?o.origin:'serf', O=H.ORIGINS[origin], old=O.place;
    O.place=birthplace(g).slot;
    try{var s=priorNew(o);s.geography=g;return s;}finally{O.place=old;}
  };
  /* ---- Beta 0.6 groundwork: stable locality identity, catalogue validation, explicit save upgrade. No gameplay rule uses these yet. ----
     A locality id never changes meaning: it is never reused, and its country, slot class and coordinates are never edited
     (corrections to a name or region are allowed; a merge would add replacedBy). docs/DESIGN-0.6-LIVING-WORLD.md explains the rules. */
  function kindOf(slot){return ['village','town','port','capital'][slots.indexOf(slot)]||'town';}
  function sourceOf(id){return String(id).indexOf('gn-')===0?'geonames':'curated';}
  function locality(id){
    var codes=Object.keys(profiles);
    for(var i=0;i<codes.length;i++){var p=resolve(codes[i],id);if(p)return Object.assign({},p,{country:codes[i],countryName:profiles[codes[i]].name,kind:kindOf(p.slot),source:sourceOf(p.id),precision:'approximate modern reference position, not a historical or census record'});}
    return null;
  }
  function validate(){
    var problems=[],seen={};
    Object.keys(profiles).forEach(function(c){
      var base=baseList(c);
      if(base.length!==4)problems.push(c+': needs exactly 4 base places, has '+base.length);
      if(new Set(base.map(function(p){return p.slot;})).size!==base.length)problems.push(c+': base places share a slot');
      var names={};
      list(c).forEach(function(p){
        var where=c+'/'+p.id;
        if(!/^(?:[a-z]{2,3}-[a-z0-9]+(?:-[a-z0-9]+)*|gn-[0-9]+)$/.test(p.id))problems.push(where+': id format');
        if(p.id.indexOf('gn-')!==0&&p.id.indexOf(c.toLowerCase()+'-')!==0)problems.push(where+': curated id must start with "'+c.toLowerCase()+'-"');
        if(seen[p.id])problems.push(where+': id already used by '+seen[p.id]);seen[p.id]=c;
        if(!p.name||typeof p.name!=='string')problems.push(where+': name');
        if(typeof p.region!=='string'||!p.region)problems.push(where+': region missing');
        if(!(Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180))problems.push(where+': coordinates');
        if(slots.indexOf(p.slot)<0)problems.push(where+': slot class');
        var key=fold(p.name)+'|'+fold(p.region);if(names[key])problems.push(where+': same name and region as '+names[key]);names[key]=p.id;
      });
      if(list(c).length<8)problems.push(c+': fewer than 8 places');
    });
    return problems;
  }
  /* Turns any saved geography into the explicit version 2 shape. Version 1 stored only the birthplace and derived the four places from the
     catalogue; version 2 stores them. The four places and their order are exactly what version 1 would have shown. Idempotent; null if invalid. */
  function upgrade(g){
    g=normalize(g);if(!g)return null;
    if(g.version===2)return g;
    var ps=baseList(g.country).map(snapshot);
    return {version:2,country:g.country,birthplace:g.birthplace,places:ps};
  }
  /* 0.6: the dynasty's four places can change. Settling in another locality of the same country puts it in the slot of its kind
     (a town replaces the town, a port the port). Returns a new geography, or null if the id is unknown or already one of the four. */
  function settle(g,id){
    g=upgrade(g);if(!g)return null;
    var p=resolve(g.country,id);if(!p||g.places.some(function(x){return x.id===id;}))return null;
    return {version:2,country:g.country,birthplace:g.birthplace,places:g.places.map(function(x){return x.slot===p.slot?snapshot(p):snapshot(x);})};
  }
  function kindLabel(g,p){var base=baseList(g.country)[3];return p.slot==='highcrest'?(base&&base.id===p.id?'Capital':'Great city'):H.PLACES[p.slot].kind;}
  H.geo={settle:settle,kindLabel:kindLabel,places:places,distance:distance,plot:plot,list:list,search:search,resolve:resolve,create:create,birthplace:birthplace,normalize:normalize,activate:activate,countryName:countryName,current:current,options:options,locality:locality,validate:validate,upgrade:upgrade,km:km,fold:fold};
})(typeof window!=='undefined'?window:globalThis);
