/* Curated pilot entries; approximate modern reference geography, not historical census. */
(function(root){
  root.HOTW_CATALOG={
    PT:[
      ['pt-braga','Braga','Braga',41.55,-8.43,'town'],
      ['pt-coimbra','Coimbra','Coimbra',40.21,-8.43,'town'],
      ['pt-evora','Évora','Évora',38.57,-7.91,'town'],
      ['pt-faro','Faro','Faro',37.02,-7.93,'port'],
      ['pt-guimaraes','Guimarães','Braga',41.44,-8.30,'town'],
      ['pt-loures','Loures','Lisboa',38.83,-9.17,'village'],
      ['pt-cascais','Cascais','Lisboa',38.70,-9.42,'port'],
      ['pt-setubal','Setúbal','Setúbal',38.52,-8.89,'port'],
      ['pt-obidos','Óbidos','Leiria',39.36,-9.16,'town'],
      ['pt-viseu','Viseu','Viseu',40.66,-7.91,'town'],
      ['pt-aveiro','Aveiro','Aveiro',40.64,-8.65,'port'],
      ['pt-santarem','Santarém','Santarém',39.24,-8.69,'town']
    ],
    ENG:[
      ['eng-manchester','Manchester','Greater Manchester',53.48,-2.24,'town'],
      ['eng-liverpool','Liverpool','Merseyside',53.41,-2.98,'port'],
      ['eng-york','York','North Yorkshire',53.96,-1.08,'town'],
      ['eng-oxford','Oxford','Oxfordshire',51.75,-1.26,'town'],
      ['eng-cambridge','Cambridge','Cambridgeshire',52.20,0.12,'town'],
      ['eng-birmingham','Birmingham','West Midlands',52.48,-1.89,'town'],
      ['eng-leeds','Leeds','West Yorkshire',53.80,-1.55,'town'],
      ['eng-dover','Dover','Kent',51.13,1.31,'port'],
      ['eng-southampton','Southampton','Hampshire',50.91,-1.40,'port'],
      ['eng-norwich','Norwich','Norfolk',52.63,1.30,'town'],
      ['eng-bath','Bath','Somerset',51.38,-2.36,'town'],
      ['eng-bibury','Bibury','Gloucestershire',51.76,-1.83,'village']
    ]
  };
  Object.assign(root.HOTW_CATALOG,{"FR":[["fr-rouen","Rouen","Normandie",49.44,1.1,"town"],["fr-marseille","Marseille","Provence",43.3,5.37,"port"],["fr-toulouse","Toulouse","Occitanie",43.6,1.44,"town"],["fr-carcassonne","Carcassonne","Occitanie",43.21,2.35,"town"]],"ES":[["es-sevilla","Sevilla","Andalucía",37.39,-5.99,"town"],["es-valencia","Valencia","Valencia",39.47,-0.38,"port"],["es-burgos","Burgos","Castilla y León",42.34,-3.7,"town"],["es-granada","Granada","Andalucía",37.18,-3.6,"town"]],"DE":[["de-munich","München","Bayern",48.14,11.58,"town","Munich"],["de-frankfurt","Frankfurt am Main","Hessen",50.11,8.68,"town"],["de-lubeck","Lübeck","Schleswig-Holstein",53.87,10.69,"port"],["de-dresden","Dresden","Sachsen",51.05,13.74,"town"]],"IT":[["it-milan","Milano","Lombardia",45.46,9.19,"town","Milan"],["it-genoa","Genova","Liguria",44.41,8.93,"port"],["it-naples","Napoli","Campania",40.85,14.27,"port","Naples"],["it-siena","Siena","Toscana",43.32,11.33,"town"]],"NL":[["nl-utrecht","Utrecht","Utrecht",52.09,5.12,"town"],["nl-leiden","Leiden","Zuid-Holland",52.16,4.49,"town"],["nl-delft","Delft","Zuid-Holland",52.01,4.36,"town"],["nl-maastricht","Maastricht","Limburg",50.85,5.69,"town"]],"BE":[["be-bruges","Brugge","West-Vlaanderen",51.21,3.22,"town","Bruges"],["be-ghent","Gent","Oost-Vlaanderen",51.05,3.72,"town","Ghent"],["be-namur","Namur","Namur",50.47,4.87,"town"],["be-leuven","Leuven","Vlaams-Brabant",50.88,4.7,"town"]]});
  Object.assign(root.HOTW_CATALOG,{"US":[["us-boston","Boston","Massachusetts",42.36,-71.06,"port"],["us-philadelphia","Philadelphia","Pennsylvania",39.95,-75.16,"town"],["us-san-francisco","San Francisco","California",37.77,-122.42,"port"],["us-new-orleans","New Orleans","Louisiana",29.95,-90.07,"port"]],"BR":[["br-salvador","Salvador","Bahia",-12.97,-38.5,"port"],["br-recife","Recife","Pernambuco",-8.05,-34.9,"port"],["br-manaus","Manaus","Amazonas",-3.12,-60.02,"town"],["br-belo-horizonte","Belo Horizonte","Minas Gerais",-19.92,-43.94,"town"]],"EG":[["eg-aswan","Aswan","Aswan",24.09,32.9,"town"],["eg-giza","Giza","Giza",30.01,31.21,"town"],["eg-suez","Suez","Suez",29.97,32.55,"port"],["eg-damietta","Damietta","Damietta",31.42,31.81,"port"]],"IN":[["in-kolkata","Kolkata","West Bengal",22.57,88.36,"port"],["in-chennai","Chennai","Tamil Nadu",13.08,80.27,"port"],["in-bengaluru","Bengaluru","Karnataka",12.97,77.59,"town","Bangalore"],["in-varanasi","Varanasi","Uttar Pradesh",25.32,82.97,"town"]],"JP":[["jp-yokohama","Yokohama","Kanagawa",35.44,139.64,"port"],["jp-nagoya","Nagoya","Aichi",35.18,136.91,"town"],["jp-sapporo","Sapporo","Hokkaido",43.06,141.35,"town"],["jp-nagasaki","Nagasaki","Nagasaki",32.75,129.88,"port"]],"AU":[["au-perth","Perth","Western Australia",-31.95,115.86,"port"],["au-adelaide","Adelaide","South Australia",-34.93,138.6,"town"],["au-brisbane","Brisbane","Queensland",-27.47,153.03,"port"],["au-hobart","Hobart","Tasmania",-42.88,147.33,"port"]]});
})(typeof window!=='undefined'?window:globalThis);
