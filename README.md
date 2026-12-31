# WORLD WAR 3

Interactive map of current wars, alliances, elections and escalation scenarios. Static site, no build step.

## Sections

- **Prediction**: the main line of the site, on the front page. One button plays the most likely course of the next two years on the map: which crises break out and when, whether they grow, who probably wins the key elections and what that changes, a ceasefire in Ukraine, what probably does not happen and how the blocs look at the end. At every fork the reader can take the other way
- **Live**: events, headlines and front line changes, with a timeline back to February 2022
- **Conflicts**: 51 conflicts and flashpoints with the state of play, sides, timeline, deaths by independent count or marked as a claim, and directions of attack. In Ukraine and twelve other wars the map shows who holds what on any day since 2022, town by town. There is also a list of hybrid attacks (hacking, sabotage, cables, drones, jamming)
- **Alliances**: seven-step alignment scale, reasons for each country, 12-month shift, 25 pacts with their own profiles that can be shown together with their overlaps, profiles of states with limited recognition
- **Elections**: polls and the effect of possible results in key countries, and the next vote in every country
- **Resources**: 30 raw materials with the share of each country in production and reserves, main sites, about 1,850 further deposits and the share of the blue, neutral and red side
- **Projects**: 25 planned or unfinished pipelines, railways, canals and corridors with the official date, a realistic range and the chance that they are finished by a chosen month
- **Scenarios** and **Planner**: seventeen scenarios from the Baltic to Congo and the Balkans, outlook from today with probabilities for 6 months to 4 years, combinations of crises and a story mode, and your own plans
- **Click a country**: alignment with reasons, its economic zone, territorial sea, seabed claims and disputed areas light up on the map, with its land claims, sea borders, mineral wealth, elections and events in the profile
- **Layers**: War, Military, Economy, Politics and Terrain switch on and off independently, All and None at once. They contain bases, fleets, ports, resources, trade and energy routes, disputed borders, maritime zones, relief, sea floor, rivers and lakes

## Data

| Files | Content | Updated |
| --- | --- | --- |
| `data/front.json` | Ukrainian front from DeepStateMap | every 2 hours by GitHub Actions, and live in the browser |
| `data/feed.json` | headlines from public RSS feeds | every 2 hours |
| `data/events/*.json` | events since January 2022 from Wikipedia's Current events portal | every 2 hours |
| `data/markets.json` | prices of the prediction markets in `scripts/markets.json` (Polymarket) | every 2 hours |
| `data/calendar.json` | last and next election of every country, from Wikipedia | once a day |
| `data/front-history.json` | Ukrainian front since the first day of the full invasion, from DeepStateMap, for the first five weeks from past versions of the map on Wikipedia | every two weeks |
| `data/towns/*.json` | who holds which town in thirteen other wars, monthly since 2022, from the control maps on Wikipedia (CC BY-SA 4.0). Eastern Congo is drawn from the dated reports in `scripts/places.json`. The areas are those of the nearest known town (`scripts/towns.py`) | every 2 hours, when a map has changed |
| `data/affected.json` | provinces hit by violence in conflicts without a map of control, made by `scripts/build_affected.py` | by hand |
| `data/routes.json` | courses of pipelines from Global Energy Monitor (CC BY 4.0), data cables from TeleGeography (CC BY-NC-SA 3.0), sea lanes and railways, made by `scripts/build_routes.py` | by hand |
| `data/areas/*.json` | areas in which each raw material occurs, built by `scripts/build_areas.py` from USGS, PRIO and an open mine database | names of regions in `scripts/area_names.json` |
| `assets/content/*.js` | alignment, pacts, conflicts, elections, scenarios, risk windows, bases, routes | see [UPDATING.md](UPDATING.md) |
| `data/zones/*.json`, `data/contested.json` | sea zones, seabed claims and land claims of each state, made by `scripts/build_zones.py` from Marine Regions and Natural Earth | rarely |
| `data/minerals.json` | production, reserves and deposits, made by `scripts/build_minerals.py` | once a year |
| `tiles/` | relief and sea floor, made by `scripts/build_relief.py` | rarely |

Update by hand: `pip install beautifulsoup4 shapely && python scripts/update.py`

Run locally: `python -m http.server`, then open http://localhost:8000

Check the hand-written content: `node scripts/check.mjs`

## Languages
The site is written in English. The switch at the top right (in the menu on a phone) offers Czech, German, Spanish, French, Portuguese, Russian, Chinese, Japanese, Arabic and Hindi, `?lang=cs` in the address does the same.
- `assets/i18n.js` translates every text at the moment it appears, from `data/i18n/<language>.json` (English text -> translation). The other code does not know about languages, so a new English text works at once and is translated later. `#` in a key stands for any number, `{}` for a part that changes. Names of states and months come from the browser.
- `scripts/i18n/*.cs.txt` holds all of the Czech (interface, content, names on the map), `python scripts/translate.py open` prints what is missing there, `scripts/i18n/core.tsv` the most visible texts of the other languages. After a change run `python scripts/translate.py hand`.
- `.github/workflows/translate.yml` runs after every change of the content and every night. It fills what is missing in the nine other languages with Gemma 4 26B on GitHub's machines and never overwrites the texts of `scripts/i18n`. `node scripts/i18n.mjs` prints how much is missing.
- Names of cities, seas and landforms: `scripts/build_names.py` from Natural Earth. Names of cables, pipelines and Russian units, headlines and automatic events stay in the original.

## Changing the alignment of a country

Edit `ADJ` in `assets/content/alignment.js`. Each entry is `[date, points, reason, source]`. The score, trend, history chart and map colours follow from it.

## Outlook and combinations of crises

The main prediction (`path` in `assets/sim.js`) goes through the 2,000 runs and takes the more likely way at every fork: it keeps only the runs in which the steps so far came true and looks for the next crisis that starts in at least half of them, in its median month. Three more events come from prediction markets. Their odds per month are assumed to stay the same after the market ends.

The Scenarios section starts from today's wars. The chance of a flare-up in 2027 (`assets/content/estimates.js`) blends four kinds of evidence with equal weight: prediction markets, a survey of experts, intelligence services and institutes, and history. The number of reports from the region (`data/pulse.json`, automatic) moves it a little up or down. The reader can switch sources off. `assets/sim.js` calibrates monthly odds to these chances and makes 2,000 random runs with seasons, elections (`WINDOWS`) and the influence of crises on each other (`LINKS`). Crises chosen by the reader start in the month that suits the combination, which can be changed. Story mode (`assets/content/story.js`) tells each scenario or combination chapter by chapter. The map flies to a place first and the explanation follows. A time strip shows the running date and the phases of every crisis. From any story the reader can go on to the next crisis it makes more likely, and the earlier ones continue in the background. The concrete steps, with who acts, where and why the place matters, are in `assets/content/moments.js`. They are schematic and use public knowledge only. `forces.js` moves the units, colours captured land and cuts supply lines, `wars.js` tells the war that follows and its possible endings with own estimates of their shares. `assets/units.js` draws all of it. `why.js` says why each step happens at that time, depending on the month, and how fast a story runs. `blocs.js` explains step by step why one crisis raises the danger of another and which countries it moves towards the blue or the red side. `hybrid.js` holds the hybrid war before each crisis.

For every crisis, and for a combination of them, the site shows the most likely way there from today and the most likely road ahead. Both are counted from the runs in which the crisis really starts: what came before it, when, and what followed within a year.

Elections are part of the model (`assets/content/votes.js`). Every one of the 2,000 runs draws a result for each vote, from prediction markets and our own estimate, and the result raises or lowers the monthly odds of the crises from the month in which the new course counts. The main prediction assumes the most likely results, and the reader can switch to another one.

The chance of a project (`assets/content/projects.js`) comes from an early, a middle and a late date and from the chance that it is never built. Crises stop the clock for some months. Finished projects add or remove a little pressure on the crises, so they are part of the outlook.

`data/world.json` holds the light country shapes. `data/world-detail.json` (4.7 MB, about 1.5 MB compressed) replaces them once the reader zooms in.

## Estimates

Alignment scores, the China indices and risk windows are editorial estimates, not forecasts. −100 is reserved for states openly at war with Ukraine or a NATO member (`AT_WAR`). China's score includes two indices of its own: closeness to Russia and the risk of an attack on Taiwan.

## Sources and licences

DeepStateMap (front line, credit required), Wikipedia (CC BY-SA 4.0), Natural Earth (public domain), Terrain Tiles on AWS (elevation and bathymetry from SRTM, GMTED2010, ETOPO1 and others), Marine Regions (CC BY 4.0), US Geological Survey (public domain), Our World in Data (CC BY 4.0, based on the Energy Institute and the EIA), World Nuclear Association, OpenFreeMap and OpenStreetMap, MapLibre GL JS (BSD 3-Clause).
