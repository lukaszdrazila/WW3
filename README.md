# WORLD WAR 3

Interactive map of current wars, alliances, elections and escalation scenarios. Static site, no build step.

## Sections

- **Live**: events, headlines and front line changes, with a timeline back to February 2022
- **Conflicts**: state of play and directions of attack in 18 conflicts and flashpoints
- **Alliances**: seven-step alignment scale, reasons for each country, 12-month shift, 25 pacts
- **Elections**: calendar, polls and the effect of possible results
- **Scenarios** and **Planner**: escalation step by step, and your own plans

## Data

| Files | Content | Updated |
| --- | --- | --- |
| `data/front.json` | Ukrainian front from DeepStateMap | every 2 hours by GitHub Actions, and live in the browser |
| `data/feed.json` | headlines from public RSS feeds | every 2 hours |
| `data/events/*.json` | events from Wikipedia's Current events portal | every 2 hours |
| `data/front-history.json` | monthly front line since April 2022 | by hand |
| `assets/content/*.js` | alignment, pacts, conflicts, elections, scenarios, bases, routes | by hand |

Update by hand: `pip install beautifulsoup4 && python scripts/update.py`

Run locally: `python -m http.server`, then open http://localhost:8000

## Changing the alignment of a country

Edit `ADJ` in `assets/content/alignment.js`. Each entry is `[date, points, reason, source]`. The score, trend, history chart and map colours follow from it.

## Sources and licences

DeepStateMap (front line, credit required), Wikipedia (CC BY-SA 4.0), Natural Earth (public domain), Marine Regions (CC BY 4.0), OpenFreeMap and OpenStreetMap, MapLibre GL JS (BSD 3-Clause).
