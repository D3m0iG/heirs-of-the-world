# Alpha 0.2 — Geography expansion
- 8 selectable geographic origins, 80 curated settlements. All coordinates approximate modern reference points. Historic sovereignty is not yet modeled.
- Creation form prioritizes country and birthplace and previews house, location and scenario year. Existing playable scenarios retained; no modern eras enabled prematurely.
- Settlement map uses relative latitude/longitude positions and shows great-circle distances in km. Four active settlement slots per dynasty are retained for existing economic and family systems. No geographic borders, coastline or routing yet; travel charges and political simulation remain legacy.
- Save key unchanged. Existing v1 and v2 geography data supported. No modification of the Aldermere repository.
- Verified 325 engine assertions on all 80 starts, save round-trips, actions, map coordinates, distance symmetry, search and classic state restoration; six JS files passed syntax check. Founder preview syntax checked; real browser, visual/phone and deployed cache not yet tested. Art bytes stubbed for engine tests.
- GeoNames import blocked by DNS in current execution environment. world-imported.js still empty. Source attribution: GeoNames (https://www.geonames.org/), CC BY 4.0, adapted when imported. The curated catalogue is not a full data import.
- Next: download real country datasets, per-country lazy loading, independent locality entities, realistic road network, real boundaries, political engine replacement.
