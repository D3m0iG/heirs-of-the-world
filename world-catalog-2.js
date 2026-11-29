/* Beta 0.6 — more localities (about 50 per country). Hand-written list, approximate modern reference positions (about ±0.05°),
   not survey, census or historical data. Format per line: slug|Name|Region|lat|lon|kind (v village, t town, p port, c great city).
   Ids are "<country>-<slug>" and, once published, are never renamed, moved or given another kind (tests/fixtures/locality-golden.json). */
(function(root){
  'use strict';
  var KIND={v:'village',t:'town',p:'port',c:'capital'},C=root.HOTW_CATALOG=root.HOTW_CATALOG||{};
  function add(code,text){
    var rows=text.split('\n').map(function(l){return l.trim();}).filter(Boolean).map(function(l){var f=l.split('|');return [code.toLowerCase()+'-'+f[0],f[1],f[2],Number(f[3]),Number(f[4]),KIND[f[5]]];});
    C[code]=(C[code]||[]).concat(rows);
  }
  add('PT',`
viana-do-castelo|Viana do Castelo|Viana do Castelo|41.69|-8.83|p
braganca|Bragança|Bragança|41.81|-6.76|t
vila-real|Vila Real|Vila Real|41.30|-7.74|t
chaves|Chaves|Vila Real|41.74|-7.47|t
lamego|Lamego|Viseu|41.10|-7.81|t
guarda|Guarda|Guarda|40.54|-7.27|t
covilha|Covilhã|Castelo Branco|40.28|-7.50|t
castelo-branco|Castelo Branco|Castelo Branco|39.82|-7.49|t
leiria|Leiria|Leiria|39.74|-8.81|t
tomar|Tomar|Santarém|39.60|-8.41|t
figueira-da-foz|Figueira da Foz|Coimbra|40.15|-8.86|p
nazare|Nazaré|Leiria|39.60|-9.07|p
peniche|Peniche|Leiria|39.36|-9.38|p
caldas-da-rainha|Caldas da Rainha|Leiria|39.40|-9.14|t
torres-vedras|Torres Vedras|Lisboa|39.09|-9.26|t
mafra|Mafra|Lisboa|38.94|-9.33|t
almada|Almada|Setúbal|38.68|-9.16|t
sesimbra|Sesimbra|Setúbal|38.44|-9.10|p
sines|Sines|Setúbal|37.96|-8.87|p
portalegre|Portalegre|Portalegre|39.29|-7.43|t
elvas|Elvas|Portalegre|38.88|-7.16|t
estremoz|Estremoz|Évora|38.84|-7.59|t
beja|Beja|Beja|38.02|-7.86|t
mertola|Mértola|Beja|37.64|-7.66|v
monsaraz|Monsaraz|Évora|38.44|-7.38|v
marvao|Marvão|Portalegre|39.39|-7.38|v
lagos|Lagos|Faro|37.10|-8.67|p
portimao|Portimão|Faro|37.14|-8.54|p
tavira|Tavira|Faro|37.13|-7.65|p
silves|Silves|Faro|37.19|-8.44|t
barcelos|Barcelos|Braga|41.53|-8.62|t
povoa-de-varzim|Póvoa de Varzim|Porto|41.38|-8.76|p
amarante|Amarante|Porto|41.27|-8.08|t
monsanto|Monsanto|Castelo Branco|40.04|-7.11|v
piodao|Piódão|Coimbra|40.23|-7.82|v
`);
  add('ENG',`
newcastle|Newcastle upon Tyne|Tyne and Wear|54.98|-1.61|p
durham|Durham|County Durham|54.78|-1.58|t
carlisle|Carlisle|Cumbria|54.89|-2.93|t
lancaster|Lancaster|Lancashire|54.05|-2.80|t
sheffield|Sheffield|South Yorkshire|53.38|-1.47|t
hull|Kingston upon Hull|East Yorkshire|53.74|-0.34|p
lincoln|Lincoln|Lincolnshire|53.23|-0.54|t
nottingham|Nottingham|Nottinghamshire|52.95|-1.15|t
derby|Derby|Derbyshire|52.92|-1.48|t
leicester|Leicester|Leicestershire|52.64|-1.13|t
coventry|Coventry|West Midlands|52.41|-1.51|t
stoke|Stoke-on-Trent|Staffordshire|53.00|-2.18|t
chester|Chester|Cheshire|53.19|-2.89|t
shrewsbury|Shrewsbury|Shropshire|52.71|-2.75|t
worcester|Worcester|Worcestershire|52.19|-2.22|t
hereford|Hereford|Herefordshire|52.06|-2.72|t
gloucester|Gloucester|Gloucestershire|51.86|-2.24|t
stratford|Stratford-upon-Avon|Warwickshire|52.19|-1.71|t
northampton|Northampton|Northamptonshire|52.24|-0.90|t
peterborough|Peterborough|Cambridgeshire|52.57|-0.24|t
ipswich|Ipswich|Suffolk|52.06|1.16|p
colchester|Colchester|Essex|51.89|0.90|t
winchester|Winchester|Hampshire|51.06|-1.31|t
salisbury|Salisbury|Wiltshire|51.07|-1.79|t
portsmouth|Portsmouth|Hampshire|50.80|-1.09|p
brighton|Brighton|East Sussex|50.82|-0.14|p
hastings|Hastings|East Sussex|50.85|0.57|p
exeter|Exeter|Devon|50.72|-3.53|t
plymouth|Plymouth|Devon|50.37|-4.14|p
penzance|Penzance|Cornwall|50.12|-5.54|p
truro|Truro|Cornwall|50.26|-5.05|t
whitby|Whitby|North Yorkshire|54.49|-0.61|p
lavenham|Lavenham|Suffolk|52.11|0.80|v
haworth|Haworth|West Yorkshire|53.83|-1.96|v
clovelly|Clovelly|Devon|51.00|-4.40|v
grasmere|Grasmere|Cumbria|54.46|-3.02|v
`);
  add('FR',`
lille|Lille|Hauts-de-France|50.63|3.06|t
calais|Calais|Hauts-de-France|50.95|1.86|p
amiens|Amiens|Hauts-de-France|49.89|2.30|t
reims|Reims|Grand Est|49.26|4.03|t
metz|Metz|Grand Est|49.12|6.18|t
nancy|Nancy|Grand Est|48.69|6.18|t
strasbourg|Strasbourg|Alsace|48.57|7.75|t
colmar|Colmar|Alsace|48.08|7.36|t
dijon|Dijon|Bourgogne|47.32|5.04|t
besancon|Besançon|Franche-Comté|47.24|6.02|t
orleans|Orléans|Centre-Val de Loire|47.90|1.91|t
tours|Tours|Centre-Val de Loire|47.39|0.69|t
angers|Angers|Pays de la Loire|47.47|-0.55|t
nantes|Nantes|Pays de la Loire|47.22|-1.55|p
rennes|Rennes|Bretagne|48.11|-1.68|t
brest|Brest|Bretagne|48.39|-4.49|p
saint-malo|Saint-Malo|Bretagne|48.65|-2.03|p
caen|Caen|Normandie|49.18|-0.37|t
le-havre|Le Havre|Normandie|49.49|0.11|p
cherbourg|Cherbourg|Normandie|49.64|-1.62|p
honfleur|Honfleur|Normandie|49.42|0.23|p
chartres|Chartres|Centre-Val de Loire|48.45|1.48|t
versailles|Versailles|Île-de-France|48.80|2.13|t
troyes|Troyes|Grand Est|48.30|4.07|t
poitiers|Poitiers|Nouvelle-Aquitaine|46.58|0.34|t
la-rochelle|La Rochelle|Nouvelle-Aquitaine|46.16|-1.15|p
limoges|Limoges|Nouvelle-Aquitaine|45.83|1.26|t
clermont-ferrand|Clermont-Ferrand|Auvergne-Rhône-Alpes|45.78|3.09|t
grenoble|Grenoble|Auvergne-Rhône-Alpes|45.19|5.72|t
annecy|Annecy|Auvergne-Rhône-Alpes|45.90|6.13|t
saint-etienne|Saint-Étienne|Auvergne-Rhône-Alpes|45.44|4.39|t
avignon|Avignon|Provence|43.95|4.81|t
aix-en-provence|Aix-en-Provence|Provence|43.53|5.45|t
arles|Arles|Provence|43.68|4.63|t
toulon|Toulon|Provence|43.12|5.93|p
nice|Nice|Provence|43.70|7.27|p
nimes|Nîmes|Occitanie|43.84|4.36|t
montpellier|Montpellier|Occitanie|43.61|3.88|t
perpignan|Perpignan|Occitanie|42.70|2.90|t
albi|Albi|Occitanie|43.93|2.15|t
pau|Pau|Nouvelle-Aquitaine|43.30|-0.37|t
bayonne|Bayonne|Nouvelle-Aquitaine|43.49|-1.47|p
ajaccio|Ajaccio|Corse|41.92|8.74|p
saint-emilion|Saint-Émilion|Nouvelle-Aquitaine|44.89|-0.16|v
gordes|Gordes|Provence|43.91|5.20|v
vezelay|Vézelay|Bourgogne|47.47|3.75|v
rocamadour|Rocamadour|Occitanie|44.80|1.62|v
`);
  add('ES',`
a-coruna|A Coruña|Galicia|43.37|-8.40|p
santiago|Santiago de Compostela|Galicia|42.88|-8.54|t
vigo|Vigo|Galicia|42.24|-8.72|p
lugo|Lugo|Galicia|43.01|-7.56|t
ourense|Ourense|Galicia|42.34|-7.86|t
oviedo|Oviedo|Asturias|43.36|-5.85|t
gijon|Gijón|Asturias|43.54|-5.66|p
santander|Santander|Cantabria|43.46|-3.81|p
bilbao|Bilbao|País Vasco|43.26|-2.93|p
san-sebastian|San Sebastián|País Vasco|43.32|-1.98|p
vitoria|Vitoria-Gasteiz|País Vasco|42.85|-2.67|t
pamplona|Pamplona|Navarra|42.82|-1.64|t
logrono|Logroño|La Rioja|42.47|-2.45|t
zaragoza|Zaragoza|Aragón|41.65|-0.89|t
huesca|Huesca|Aragón|42.14|-0.41|t
teruel|Teruel|Aragón|40.34|-1.11|t
leon|León|Castilla y León|42.60|-5.57|t
valladolid|Valladolid|Castilla y León|41.65|-4.72|t
salamanca|Salamanca|Castilla y León|40.97|-5.66|t
segovia|Segovia|Castilla y León|40.95|-4.12|t
avila|Ávila|Castilla y León|40.66|-4.70|t
zamora|Zamora|Castilla y León|41.50|-5.75|t
soria|Soria|Castilla y León|41.76|-2.47|t
cuenca|Cuenca|Castilla-La Mancha|40.07|-2.14|t
albacete|Albacete|Castilla-La Mancha|38.99|-1.86|t
ciudad-real|Ciudad Real|Castilla-La Mancha|38.99|-3.93|t
caceres|Cáceres|Extremadura|39.47|-6.37|t
merida|Mérida|Extremadura|38.92|-6.34|t
badajoz|Badajoz|Extremadura|38.88|-6.97|t
cordoba|Córdoba|Andalucía|37.89|-4.78|t
jaen|Jaén|Andalucía|37.77|-3.79|t
malaga|Málaga|Andalucía|36.72|-4.42|p
cadiz|Cádiz|Andalucía|36.53|-6.29|p
huelva|Huelva|Andalucía|37.26|-6.95|p
almeria|Almería|Andalucía|36.84|-2.46|p
ronda|Ronda|Andalucía|36.74|-5.17|t
murcia|Murcia|Murcia|37.99|-1.13|t
cartagena|Cartagena|Murcia|37.61|-0.99|p
alicante|Alicante|Comunitat Valenciana|38.35|-0.48|p
tarragona|Tarragona|Catalunya|41.12|1.25|p
girona|Girona|Catalunya|41.98|2.82|t
lleida|Lleida|Catalunya|41.62|0.62|t
palma|Palma|Illes Balears|39.57|2.65|p
santillana|Santillana del Mar|Cantabria|43.39|-4.11|v
cudillero|Cudillero|Asturias|43.56|-6.15|v
frigiliana|Frigiliana|Andalucía|36.79|-3.90|v
pedraza|Pedraza|Castilla y León|41.13|-3.81|v
`);
  add('DE',`
bremen|Bremen|Bremen|53.08|8.80|p
kiel|Kiel|Schleswig-Holstein|54.32|10.14|p
rostock|Rostock|Mecklenburg-Vorpommern|54.09|12.14|p
stralsund|Stralsund|Mecklenburg-Vorpommern|54.31|13.09|p
schwerin|Schwerin|Mecklenburg-Vorpommern|53.63|11.41|t
hanover|Hanover|Niedersachsen|52.37|9.74|t
braunschweig|Braunschweig|Niedersachsen|52.27|10.52|t
gottingen|Göttingen|Niedersachsen|51.53|9.93|t
osnabruck|Osnabrück|Niedersachsen|52.28|8.05|t
emden|Emden|Niedersachsen|53.37|7.21|p
munster|Münster|Nordrhein-Westfalen|51.96|7.63|t
dortmund|Dortmund|Nordrhein-Westfalen|51.51|7.47|t
essen|Essen|Nordrhein-Westfalen|51.46|7.01|t
dusseldorf|Düsseldorf|Nordrhein-Westfalen|51.23|6.78|t
aachen|Aachen|Nordrhein-Westfalen|50.78|6.08|t
bonn|Bonn|Nordrhein-Westfalen|50.74|7.10|t
kassel|Kassel|Hessen|51.32|9.50|t
marburg|Marburg|Hessen|50.81|8.77|t
wiesbaden|Wiesbaden|Hessen|50.08|8.24|t
mainz|Mainz|Rheinland-Pfalz|50.00|8.27|t
koblenz|Koblenz|Rheinland-Pfalz|50.36|7.59|t
trier|Trier|Rheinland-Pfalz|49.76|6.64|t
saarbrucken|Saarbrücken|Saarland|49.24|6.99|t
heidelberg|Heidelberg|Baden-Württemberg|49.40|8.69|t
mannheim|Mannheim|Baden-Württemberg|49.49|8.47|t
karlsruhe|Karlsruhe|Baden-Württemberg|49.01|8.40|t
stuttgart|Stuttgart|Baden-Württemberg|48.78|9.18|t
tubingen|Tübingen|Baden-Württemberg|48.52|9.06|t
freiburg|Freiburg im Breisgau|Baden-Württemberg|47.99|7.85|t
ulm|Ulm|Baden-Württemberg|48.40|9.99|t
konstanz|Konstanz|Baden-Württemberg|47.66|9.18|t
augsburg|Augsburg|Bayern|48.37|10.90|t
nuremberg|Nuremberg|Bayern|49.45|11.08|t
wurzburg|Würzburg|Bayern|49.79|9.93|t
bamberg|Bamberg|Bayern|49.89|10.89|t
regensburg|Regensburg|Bayern|49.01|12.10|t
passau|Passau|Bayern|48.57|13.46|t
leipzig|Leipzig|Sachsen|51.34|12.37|t
chemnitz|Chemnitz|Sachsen|50.83|12.92|t
erfurt|Erfurt|Thüringen|50.98|11.03|t
weimar|Weimar|Thüringen|50.98|11.33|t
magdeburg|Magdeburg|Sachsen-Anhalt|52.13|11.63|t
potsdam|Potsdam|Brandenburg|52.40|13.06|t
quedlinburg|Quedlinburg|Sachsen-Anhalt|51.79|11.14|v
monschau|Monschau|Nordrhein-Westfalen|50.55|6.24|v
bacharach|Bacharach|Rheinland-Pfalz|50.06|7.77|v
mittenwald|Mittenwald|Bayern|47.44|11.26|v
`);
  add('IT',`
turin|Turin|Piemonte|45.07|7.69|t
aosta|Aosta|Valle d'Aosta|45.74|7.32|t
como|Como|Lombardia|45.81|9.08|t
bergamo|Bergamo|Lombardia|45.70|9.67|t
brescia|Brescia|Lombardia|45.54|10.22|t
mantua|Mantua|Lombardia|45.16|10.79|t
verona|Verona|Veneto|45.44|10.99|t
padua|Padua|Veneto|45.41|11.88|t
vicenza|Vicenza|Veneto|45.55|11.55|t
trento|Trento|Trentino-Alto Adige|46.07|11.12|t
bolzano|Bolzano|Trentino-Alto Adige|46.50|11.35|t
trieste|Trieste|Friuli-Venezia Giulia|45.65|13.78|p
udine|Udine|Friuli-Venezia Giulia|46.06|13.24|t
parma|Parma|Emilia-Romagna|44.80|10.33|t
modena|Modena|Emilia-Romagna|44.65|10.93|t
bologna|Bologna|Emilia-Romagna|44.49|11.34|t
ferrara|Ferrara|Emilia-Romagna|44.84|11.62|t
ravenna|Ravenna|Emilia-Romagna|44.42|12.20|p
rimini|Rimini|Emilia-Romagna|44.06|12.57|p
la-spezia|La Spezia|Liguria|44.10|9.82|p
pisa|Pisa|Toscana|43.72|10.40|t
lucca|Lucca|Toscana|43.84|10.50|t
livorno|Livorno|Toscana|43.55|10.31|p
arezzo|Arezzo|Toscana|43.46|11.88|t
perugia|Perugia|Umbria|43.11|12.39|t
assisi|Assisi|Umbria|43.07|12.62|t
orvieto|Orvieto|Umbria|42.72|12.11|t
ancona|Ancona|Marche|43.62|13.52|p
urbino|Urbino|Marche|43.73|12.64|t
laquila|L'Aquila|Abruzzo|42.35|13.40|t
pescara|Pescara|Abruzzo|42.46|14.21|p
viterbo|Viterbo|Lazio|42.42|12.10|t
salerno|Salerno|Campania|40.68|14.76|p
amalfi|Amalfi|Campania|40.63|14.60|v
bari|Bari|Puglia|41.12|16.87|p
lecce|Lecce|Puglia|40.35|18.17|t
taranto|Taranto|Puglia|40.47|17.24|p
matera|Matera|Basilicata|40.67|16.60|t
reggio-calabria|Reggio Calabria|Calabria|38.11|15.65|p
palermo|Palermo|Sicilia|38.12|13.36|p
catania|Catania|Sicilia|37.50|15.09|p
syracuse|Syracuse|Sicilia|37.08|15.29|p
messina|Messina|Sicilia|38.19|15.55|p
cagliari|Cagliari|Sardegna|39.22|9.12|p
alberobello|Alberobello|Puglia|40.78|17.24|v
pienza|Pienza|Toscana|43.08|11.68|v
vernazza|Vernazza|Liguria|44.13|9.68|v
`);
  add('NL',`
the-hague|The Hague|Zuid-Holland|52.08|4.31|t
haarlem|Haarlem|Noord-Holland|52.38|4.64|t
gouda|Gouda|Zuid-Holland|52.01|4.71|t
schiedam|Schiedam|Zuid-Holland|51.92|4.40|p
alkmaar|Alkmaar|Noord-Holland|52.63|4.75|t
hoorn|Hoorn|Noord-Holland|52.64|5.06|p
enkhuizen|Enkhuizen|Noord-Holland|52.70|5.29|p
den-helder|Den Helder|Noord-Holland|52.96|4.76|p
zaandam|Zaandam|Noord-Holland|52.44|4.83|t
amersfoort|Amersfoort|Utrecht|52.16|5.39|t
hilversum|Hilversum|Noord-Holland|52.22|5.17|t
arnhem|Arnhem|Gelderland|51.98|5.91|t
nijmegen|Nijmegen|Gelderland|51.84|5.86|t
apeldoorn|Apeldoorn|Gelderland|52.21|5.97|t
zutphen|Zutphen|Gelderland|52.14|6.20|t
deventer|Deventer|Overijssel|52.25|6.16|t
zwolle|Zwolle|Overijssel|52.52|6.09|t
kampen|Kampen|Overijssel|52.56|5.91|p
enschede|Enschede|Overijssel|52.22|6.89|t
groningen|Groningen|Groningen|53.22|6.57|t
delfzijl|Delfzijl|Groningen|53.33|6.92|p
leeuwarden|Leeuwarden|Friesland|53.20|5.80|t
harlingen|Harlingen|Friesland|53.17|5.42|p
sneek|Sneek|Friesland|53.03|5.66|t
assen|Assen|Drenthe|52.99|6.56|t
emmen|Emmen|Drenthe|52.79|6.90|t
lelystad|Lelystad|Flevoland|52.52|5.47|t
almere|Almere|Flevoland|52.37|5.22|t
den-bosch|'s-Hertogenbosch|Noord-Brabant|51.69|5.30|t
eindhoven|Eindhoven|Noord-Brabant|51.44|5.48|t
tilburg|Tilburg|Noord-Brabant|51.56|5.09|t
breda|Breda|Noord-Brabant|51.59|4.78|t
bergen-op-zoom|Bergen op Zoom|Noord-Brabant|51.49|4.29|t
middelburg|Middelburg|Zeeland|51.50|3.61|t
vlissingen|Vlissingen|Zeeland|51.44|3.57|p
zierikzee|Zierikzee|Zeeland|51.65|3.92|p
venlo|Venlo|Limburg|51.37|6.17|t
roermond|Roermond|Limburg|51.19|5.99|t
gorinchem|Gorinchem|Zuid-Holland|51.83|4.97|t
giethoorn|Giethoorn|Overijssel|52.74|6.08|v
volendam|Volendam|Noord-Holland|52.50|5.07|v
marken|Marken|Noord-Holland|52.46|5.10|v
thorn|Thorn|Limburg|51.16|5.84|v
kinderdijk|Kinderdijk|Zuid-Holland|51.88|4.64|v
`);
  add('BE',`
ostend|Ostend|West-Vlaanderen|51.23|2.92|p
nieuwpoort|Nieuwpoort|West-Vlaanderen|51.13|2.75|p
zeebrugge|Zeebrugge|West-Vlaanderen|51.33|3.21|p
ypres|Ypres|West-Vlaanderen|50.85|2.89|t
kortrijk|Kortrijk|West-Vlaanderen|50.83|3.26|t
roeselare|Roeselare|West-Vlaanderen|50.95|3.12|t
veurne|Veurne|West-Vlaanderen|51.07|2.66|t
aalst|Aalst|Oost-Vlaanderen|50.94|4.04|t
sint-niklaas|Sint-Niklaas|Oost-Vlaanderen|51.16|4.14|t
oudenaarde|Oudenaarde|Oost-Vlaanderen|50.85|3.61|t
dendermonde|Dendermonde|Oost-Vlaanderen|51.03|4.10|t
mechelen|Mechelen|Antwerpen|51.03|4.48|t
lier|Lier|Antwerpen|51.13|4.57|t
turnhout|Turnhout|Antwerpen|51.32|4.94|t
hasselt|Hasselt|Limburg|50.93|5.34|t
tongeren|Tongeren|Limburg|50.78|5.46|t
genk|Genk|Limburg|50.97|5.50|t
sint-truiden|Sint-Truiden|Limburg|50.82|5.19|t
tienen|Tienen|Vlaams-Brabant|50.81|4.94|t
diest|Diest|Vlaams-Brabant|50.99|5.05|t
halle|Halle|Vlaams-Brabant|50.73|4.24|t
vilvoorde|Vilvoorde|Vlaams-Brabant|50.93|4.43|t
wavre|Wavre|Brabant wallon|50.72|4.61|t
nivelles|Nivelles|Brabant wallon|50.60|4.33|t
waterloo|Waterloo|Brabant wallon|50.71|4.40|t
mons|Mons|Hainaut|50.45|3.95|t
tournai|Tournai|Hainaut|50.61|3.39|t
charleroi|Charleroi|Hainaut|50.41|4.44|t
la-louviere|La Louvière|Hainaut|50.48|4.19|t
binche|Binche|Hainaut|50.41|4.17|t
chimay|Chimay|Hainaut|50.05|4.32|t
dinant|Dinant|Namur|50.26|4.91|t
huy|Huy|Liège|50.52|5.24|t
verviers|Verviers|Liège|50.59|5.86|t
spa|Spa|Liège|50.49|5.87|t
eupen|Eupen|Liège|50.63|6.04|t
malmedy|Malmedy|Liège|50.43|6.03|t
bastogne|Bastogne|Luxembourg|50.00|5.72|t
arlon|Arlon|Luxembourg|49.68|5.82|t
bouillon|Bouillon|Luxembourg|49.79|5.07|t
la-roche|La Roche-en-Ardenne|Luxembourg|50.18|5.58|v
durbuy|Durbuy|Luxembourg|50.35|5.46|v
lissewege|Lissewege|West-Vlaanderen|51.29|3.20|v
torgny|Torgny|Luxembourg|49.51|5.48|v
`);
  add('US',`
los-angeles|Los Angeles|California|34.05|-118.24|c
san-diego|San Diego|California|32.72|-117.16|p
sacramento|Sacramento|California|38.58|-121.49|t
seattle|Seattle|Washington|47.61|-122.33|p
portland|Portland|Oregon|45.52|-122.68|p
las-vegas|Las Vegas|Nevada|36.17|-115.14|t
phoenix|Phoenix|Arizona|33.45|-112.07|t
salt-lake-city|Salt Lake City|Utah|40.76|-111.89|t
denver|Denver|Colorado|39.74|-104.99|t
santa-fe|Santa Fe|New Mexico|35.69|-105.94|t
houston|Houston|Texas|29.76|-95.37|p
dallas|Dallas|Texas|32.78|-96.80|t
san-antonio|San Antonio|Texas|29.42|-98.49|t
austin|Austin|Texas|30.27|-97.74|t
oklahoma-city|Oklahoma City|Oklahoma|35.47|-97.52|t
kansas-city|Kansas City|Missouri|39.10|-94.58|t
st-louis|St. Louis|Missouri|38.63|-90.20|t
omaha|Omaha|Nebraska|41.26|-95.93|t
minneapolis|Minneapolis|Minnesota|44.98|-93.27|t
milwaukee|Milwaukee|Wisconsin|43.04|-87.91|p
detroit|Detroit|Michigan|42.33|-83.05|t
cleveland|Cleveland|Ohio|41.50|-81.69|p
cincinnati|Cincinnati|Ohio|39.10|-84.51|t
columbus|Columbus|Ohio|39.96|-83.00|t
indianapolis|Indianapolis|Indiana|39.77|-86.16|t
louisville|Louisville|Kentucky|38.25|-85.76|t
nashville|Nashville|Tennessee|36.16|-86.78|t
memphis|Memphis|Tennessee|35.15|-90.05|t
atlanta|Atlanta|Georgia|33.75|-84.39|t
savannah|Savannah|Georgia|32.08|-81.09|p
charleston|Charleston|South Carolina|32.78|-79.93|p
charlotte|Charlotte|North Carolina|35.23|-80.84|t
richmond|Richmond|Virginia|37.54|-77.44|t
norfolk|Norfolk|Virginia|36.85|-76.29|p
baltimore|Baltimore|Maryland|39.29|-76.61|p
pittsburgh|Pittsburgh|Pennsylvania|40.44|-80.00|t
buffalo|Buffalo|New York|42.89|-78.88|p
albany|Albany|New York|42.65|-73.76|t
providence|Providence|Rhode Island|41.82|-71.41|p
portland-maine|Portland|Maine|43.66|-70.26|p
miami|Miami|Florida|25.76|-80.19|p
tampa|Tampa|Florida|27.95|-82.46|p
jacksonville|Jacksonville|Florida|30.33|-81.66|p
birmingham|Birmingham|Alabama|33.52|-86.80|t
stowe|Stowe|Vermont|44.47|-72.69|v
williamsburg|Williamsburg|Virginia|37.27|-76.71|v
taos|Taos|New Mexico|36.41|-105.57|v
galena|Galena|Illinois|42.42|-90.43|v
`);
  add('BR',`
porto-alegre|Porto Alegre|Rio Grande do Sul|-30.03|-51.23|p
pelotas|Pelotas|Rio Grande do Sul|-31.77|-52.34|t
caxias-do-sul|Caxias do Sul|Rio Grande do Sul|-29.17|-51.18|t
florianopolis|Florianópolis|Santa Catarina|-27.60|-48.55|p
joinville|Joinville|Santa Catarina|-26.30|-48.85|t
blumenau|Blumenau|Santa Catarina|-26.92|-49.07|t
curitiba|Curitiba|Paraná|-25.43|-49.27|t
londrina|Londrina|Paraná|-23.31|-51.16|t
foz-do-iguacu|Foz do Iguaçu|Paraná|-25.55|-54.59|t
santos|Santos|São Paulo|-23.96|-46.33|p
campinas|Campinas|São Paulo|-22.91|-47.06|t
ribeirao-preto|Ribeirão Preto|São Paulo|-21.18|-47.81|t
sao-jose-dos-campos|São José dos Campos|São Paulo|-23.18|-45.89|t
niteroi|Niterói|Rio de Janeiro|-22.88|-43.10|p
petropolis|Petrópolis|Rio de Janeiro|-22.51|-43.18|t
vitoria|Vitória|Espírito Santo|-20.32|-40.34|p
ouro-preto|Ouro Preto|Minas Gerais|-20.39|-43.50|t
juiz-de-fora|Juiz de Fora|Minas Gerais|-21.76|-43.35|t
uberlandia|Uberlândia|Minas Gerais|-18.92|-48.28|t
diamantina|Diamantina|Minas Gerais|-18.24|-43.60|t
tiradentes|Tiradentes|Minas Gerais|-21.11|-44.18|v
goiania|Goiânia|Goiás|-16.69|-49.26|t
cuiaba|Cuiabá|Mato Grosso|-15.60|-56.10|t
campo-grande|Campo Grande|Mato Grosso do Sul|-20.44|-54.65|t
corumba|Corumbá|Mato Grosso do Sul|-19.01|-57.65|p
palmas|Palmas|Tocantins|-10.18|-48.33|t
ilheus|Ilhéus|Bahia|-14.79|-39.05|p
porto-seguro|Porto Seguro|Bahia|-16.44|-39.06|p
feira-de-santana|Feira de Santana|Bahia|-12.27|-38.97|t
lencois|Lençóis|Bahia|-12.56|-41.39|v
aracaju|Aracaju|Sergipe|-10.91|-37.07|p
maceio|Maceió|Alagoas|-9.67|-35.74|p
olinda|Olinda|Pernambuco|-8.01|-34.86|t
caruaru|Caruaru|Pernambuco|-8.28|-35.97|t
joao-pessoa|João Pessoa|Paraíba|-7.12|-34.86|p
campina-grande|Campina Grande|Paraíba|-7.23|-35.88|t
natal|Natal|Rio Grande do Norte|-5.79|-35.21|p
fortaleza|Fortaleza|Ceará|-3.73|-38.52|p
teresina|Teresina|Piauí|-5.09|-42.80|t
sao-luis|São Luís|Maranhão|-2.53|-44.30|p
belem|Belém|Pará|-1.46|-48.50|p
santarem|Santarém|Pará|-2.44|-54.71|p
macapa|Macapá|Amapá|0.03|-51.07|p
boa-vista|Boa Vista|Roraima|2.82|-60.67|t
porto-velho|Porto Velho|Rondônia|-8.76|-63.90|t
rio-branco|Rio Branco|Acre|-9.97|-67.81|t
jericoacoara|Jericoacoara|Ceará|-2.80|-40.51|v
pirenopolis|Pirenópolis|Goiás|-15.85|-48.96|v
`);
  add('EG',`
port-said|Port Said|Port Said|31.26|32.30|p
ismailia|Ismailia|Ismailia|30.60|32.27|t
tanta|Tanta|Gharbia|30.79|31.00|t
mansoura|Mansoura|Dakahlia|31.04|31.38|t
zagazig|Zagazig|Sharqia|30.59|31.50|t
mahalla|El Mahalla El Kubra|Gharbia|30.97|31.17|t
damanhur|Damanhur|Beheira|31.04|30.47|t
rosetta|Rosetta|Beheira|31.40|30.42|p
kafr-el-sheikh|Kafr El Sheikh|Kafr El Sheikh|31.11|30.94|t
banha|Banha|Qalyubia|30.46|31.18|t
shibin-el-kom|Shibin El Kom|Monufia|30.55|31.01|t
helwan|Helwan|Cairo|29.85|31.33|t
sixth-of-october|6th of October City|Giza|29.94|30.92|t
mit-rahina|Mit Rahina|Giza|29.85|31.25|v
faiyum|Faiyum|Faiyum|29.31|30.84|t
beni-suef|Beni Suef|Beni Suef|29.07|31.10|t
minya|Minya|Minya|28.10|30.75|t
mallawi|Mallawi|Minya|27.73|30.84|t
asyut|Asyut|Asyut|27.18|31.18|t
sohag|Sohag|Sohag|26.56|31.69|t
girga|Girga|Sohag|26.34|31.89|t
el-balyana|El Balyana|Sohag|26.24|32.00|t
qena|Qena|Qena|26.16|32.72|t
nag-hammadi|Nag Hammadi|Qena|26.05|32.24|t
esna|Esna|Luxor|25.29|32.55|t
edfu|Edfu|Aswan|24.98|32.87|t
kom-ombo|Kom Ombo|Aswan|24.48|32.95|t
abu-simbel|Abu Simbel|Aswan|22.34|31.63|v
hurghada|Hurghada|Red Sea|27.26|33.81|p
safaga|Safaga|Red Sea|26.73|33.94|p
quseir|El Quseir|Red Sea|26.10|34.28|p
marsa-alam|Marsa Alam|Red Sea|25.07|34.89|p
ras-gharib|Ras Gharib|Red Sea|28.36|33.08|p
ain-sokhna|Ain Sokhna|Suez|29.60|32.34|p
sharm-el-sheikh|Sharm El Sheikh|South Sinai|27.92|34.33|p
dahab|Dahab|South Sinai|28.50|34.51|v
saint-catherine|Saint Catherine|South Sinai|28.56|33.95|v
el-tor|El Tor|South Sinai|28.24|33.62|p
arish|Arish|North Sinai|31.13|33.80|p
marsa-matruh|Marsa Matruh|Matruh|31.35|27.24|p
el-alamein|El Alamein|Matruh|30.83|28.95|t
sallum|Sallum|Matruh|31.55|25.16|p
bawiti|Bawiti|Giza|28.35|28.86|v
farafra|Farafra|New Valley|27.06|27.97|v
mut|Mut|New Valley|25.49|28.98|v
kharga|Kharga|New Valley|25.44|30.55|t
`);
  add('IN',`
hyderabad|Hyderabad|Telangana|17.39|78.49|c
ahmedabad|Ahmedabad|Gujarat|23.02|72.57|t
surat|Surat|Gujarat|21.17|72.83|p
vadodara|Vadodara|Gujarat|22.31|73.18|t
rajkot|Rajkot|Gujarat|22.30|70.80|t
pune|Pune|Maharashtra|18.52|73.86|t
nagpur|Nagpur|Maharashtra|21.15|79.09|t
nashik|Nashik|Maharashtra|20.00|73.79|t
aurangabad|Aurangabad|Maharashtra|19.88|75.34|t
panaji|Panaji|Goa|15.49|73.83|p
mangaluru|Mangaluru|Karnataka|12.91|74.86|p
mysuru|Mysuru|Karnataka|12.30|76.64|t
kochi|Kochi|Kerala|9.93|76.27|p
thiruvananthapuram|Thiruvananthapuram|Kerala|8.52|76.94|p
kozhikode|Kozhikode|Kerala|11.26|75.78|p
munnar|Munnar|Kerala|10.09|77.06|v
madurai|Madurai|Tamil Nadu|9.93|78.12|t
coimbatore|Coimbatore|Tamil Nadu|11.02|76.96|t
tiruchirappalli|Tiruchirappalli|Tamil Nadu|10.79|78.70|t
puducherry|Puducherry|Puducherry|11.94|79.81|p
visakhapatnam|Visakhapatnam|Andhra Pradesh|17.69|83.22|p
vijayawada|Vijayawada|Andhra Pradesh|16.51|80.65|t
bhubaneswar|Bhubaneswar|Odisha|20.30|85.82|t
puri|Puri|Odisha|19.81|85.83|p
raipur|Raipur|Chhattisgarh|21.25|81.63|t
bhopal|Bhopal|Madhya Pradesh|23.26|77.41|t
indore|Indore|Madhya Pradesh|22.72|75.86|t
gwalior|Gwalior|Madhya Pradesh|26.22|78.18|t
khajuraho|Khajuraho|Madhya Pradesh|24.85|79.92|v
agra|Agra|Uttar Pradesh|27.18|78.01|t
lucknow|Lucknow|Uttar Pradesh|26.85|80.95|t
kanpur|Kanpur|Uttar Pradesh|26.45|80.33|t
prayagraj|Prayagraj|Uttar Pradesh|25.44|81.85|t
patna|Patna|Bihar|25.59|85.14|t
ranchi|Ranchi|Jharkhand|23.34|85.31|t
guwahati|Guwahati|Assam|26.14|91.74|t
shillong|Shillong|Meghalaya|25.58|91.89|t
darjeeling|Darjeeling|West Bengal|27.04|88.26|t
jodhpur|Jodhpur|Rajasthan|26.24|73.02|t
udaipur|Udaipur|Rajasthan|24.59|73.71|t
jaisalmer|Jaisalmer|Rajasthan|26.92|70.91|t
pushkar|Pushkar|Rajasthan|26.49|74.55|v
amritsar|Amritsar|Punjab|31.63|74.87|t
chandigarh|Chandigarh|Chandigarh|30.73|76.78|t
shimla|Shimla|Himachal Pradesh|31.10|77.17|t
dehradun|Dehradun|Uttarakhand|30.32|78.03|t
srinagar|Srinagar|Jammu and Kashmir|34.08|74.80|t
leh|Leh|Ladakh|34.15|77.58|t
`);
  add('JP',`
hakodate|Hakodate|Hokkaido|41.77|140.73|p
asahikawa|Asahikawa|Hokkaido|43.77|142.36|t
otaru|Otaru|Hokkaido|43.19|141.00|p
kushiro|Kushiro|Hokkaido|42.98|144.38|p
aomori|Aomori|Aomori|40.82|140.74|p
hirosaki|Hirosaki|Aomori|40.60|140.46|t
morioka|Morioka|Iwate|39.70|141.15|t
akita|Akita|Akita|39.72|140.10|t
sendai|Sendai|Miyagi|38.27|140.87|t
yamagata|Yamagata|Yamagata|38.24|140.36|t
fukushima|Fukushima|Fukushima|37.75|140.47|t
aizuwakamatsu|Aizuwakamatsu|Fukushima|37.49|139.93|t
ouchi-juku|Ouchi-juku|Fukushima|37.33|139.86|v
niigata|Niigata|Niigata|37.92|139.04|p
nikko|Nikko|Tochigi|36.72|139.70|t
mito|Mito|Ibaraki|36.37|140.47|t
chiba|Chiba|Chiba|35.61|140.12|p
kamakura|Kamakura|Kanagawa|35.32|139.55|t
hakone|Hakone|Kanagawa|35.23|139.11|v
nagano|Nagano|Nagano|36.65|138.18|t
matsumoto|Matsumoto|Nagano|36.24|137.97|t
tsumago|Tsumago|Nagano|35.58|137.60|v
takayama|Takayama|Gifu|36.14|137.25|t
gifu|Gifu|Gifu|35.42|136.76|t
kanazawa|Kanazawa|Ishikawa|36.56|136.66|t
toyama|Toyama|Toyama|36.70|137.21|t
fukui|Fukui|Fukui|36.06|136.22|t
shizuoka|Shizuoka|Shizuoka|34.98|138.38|t
hamamatsu|Hamamatsu|Shizuoka|34.71|137.73|t
ise|Ise|Mie|34.49|136.71|t
nara|Nara|Nara|34.69|135.80|t
ine|Ine|Kyoto|35.67|135.29|v
kobe|Kobe|Hyogo|34.69|135.20|p
himeji|Himeji|Hyogo|34.82|134.69|t
wakayama|Wakayama|Wakayama|34.23|135.17|t
okayama|Okayama|Okayama|34.66|133.92|t
kurashiki|Kurashiki|Okayama|34.59|133.77|t
hiroshima|Hiroshima|Hiroshima|34.39|132.46|p
matsue|Matsue|Shimane|35.47|133.05|t
tottori|Tottori|Tottori|35.50|134.24|t
hagi|Hagi|Yamaguchi|34.41|131.40|t
shimonoseki|Shimonoseki|Yamaguchi|33.96|130.94|p
takamatsu|Takamatsu|Kagawa|34.34|134.05|p
matsuyama|Matsuyama|Ehime|33.84|132.77|t
kochi|Kochi|Kochi|33.56|133.53|p
tokushima|Tokushima|Tokushima|34.07|134.55|t
fukuoka|Fukuoka|Fukuoka|33.59|130.40|p
kumamoto|Kumamoto|Kumamoto|32.80|130.71|t
kagoshima|Kagoshima|Kagoshima|31.60|130.56|p
oita|Oita|Oita|33.24|131.61|t
miyazaki|Miyazaki|Miyazaki|31.91|131.42|t
`);
  add('AU',`
darwin|Darwin|Northern Territory|-12.46|130.84|p
alice-springs|Alice Springs|Northern Territory|-23.70|133.88|t
katherine|Katherine|Northern Territory|-14.47|132.26|t
cairns|Cairns|Queensland|-16.92|145.77|p
townsville|Townsville|Queensland|-19.26|146.82|p
mackay|Mackay|Queensland|-21.14|149.19|p
rockhampton|Rockhampton|Queensland|-23.38|150.51|t
bundaberg|Bundaberg|Queensland|-24.87|152.35|t
toowoomba|Toowoomba|Queensland|-27.56|151.95|t
gold-coast|Gold Coast|Queensland|-28.02|153.40|p
mount-isa|Mount Isa|Queensland|-20.73|139.49|t
longreach|Longreach|Queensland|-23.44|144.25|t
newcastle|Newcastle|New South Wales|-32.93|151.78|p
wollongong|Wollongong|New South Wales|-34.42|150.89|p
bathurst|Bathurst|New South Wales|-33.42|149.58|t
orange|Orange|New South Wales|-33.28|149.10|t
dubbo|Dubbo|New South Wales|-32.24|148.60|t
tamworth|Tamworth|New South Wales|-31.09|150.93|t
armidale|Armidale|New South Wales|-30.51|151.67|t
coffs-harbour|Coffs Harbour|New South Wales|-30.30|153.11|p
byron-bay|Byron Bay|New South Wales|-28.64|153.61|v
wagga-wagga|Wagga Wagga|New South Wales|-35.11|147.37|t
albury|Albury|New South Wales|-36.08|146.92|t
broken-hill|Broken Hill|New South Wales|-31.95|141.47|t
goulburn|Goulburn|New South Wales|-34.75|149.72|t
geelong|Geelong|Victoria|-38.15|144.36|p
ballarat|Ballarat|Victoria|-37.56|143.85|t
bendigo|Bendigo|Victoria|-36.76|144.28|t
mildura|Mildura|Victoria|-34.19|142.16|t
warrnambool|Warrnambool|Victoria|-38.38|142.48|p
beechworth|Beechworth|Victoria|-36.36|146.69|v
launceston|Launceston|Tasmania|-41.43|147.14|t
devonport|Devonport|Tasmania|-41.18|146.36|p
richmond-tas|Richmond|Tasmania|-42.73|147.44|v
mount-gambier|Mount Gambier|South Australia|-37.83|140.78|t
port-augusta|Port Augusta|South Australia|-32.49|137.77|p
port-lincoln|Port Lincoln|South Australia|-34.73|135.86|p
whyalla|Whyalla|South Australia|-33.03|137.58|p
coober-pedy|Coober Pedy|South Australia|-29.01|134.75|t
hahndorf|Hahndorf|South Australia|-35.03|138.81|v
fremantle|Fremantle|Western Australia|-32.06|115.75|p
bunbury|Bunbury|Western Australia|-33.33|115.64|p
albany|Albany|Western Australia|-35.02|117.88|p
kalgoorlie|Kalgoorlie|Western Australia|-30.75|121.47|t
geraldton|Geraldton|Western Australia|-28.77|114.61|p
broome|Broome|Western Australia|-17.96|122.24|p
port-hedland|Port Hedland|Western Australia|-20.31|118.60|p
esperance|Esperance|Western Australia|-33.86|121.89|p
`);
})(typeof window!=='undefined'?window:globalThis);
