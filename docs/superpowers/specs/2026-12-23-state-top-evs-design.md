# Top EVs per state on hover — design

Approved by Freddy on 2026-12-23 ("yes do it pls").

## Intent

Hovering a state on the US map shows which EVs are most common there. This
finishes the main feature the README promises. The numbers must come from real
public data, not values typed in by hand, and the page should look sleek,
elegant and futuristic.

## Goals

- Hover card: state name, total EVs registered, top 3 models with counts.
- All 50 states + DC show a real total; states with model data show the top 3.
- States without model data say "model breakdown not published".
- Dark, neon-accent look for the whole page (header, map, bar chart).
- A source line: these are registrations, where they come from, when refreshed.

## Non-goals

- Year filter (README lists it; separate step).
- True sales by state (not published for free anywhere).
- Changing the national bar chart's data.

## Anti-goals

- Hand-typed per-state numbers.
- Calling registrations "sales" in the hover card or source line.

## Approaches

1. **Refresh script writes one data file (picked).** `npm run refresh-data`
   pulls every source and writes `data/state-evs.json`, which the page loads.
   About 15 states with models, all 50 with totals. Picked because it is the
   only free route that covers more than two states and keeps the page fast.
2. **Browser calls APIs live.** Only Washington and Connecticut have usable
   live APIs; the Atlas files are 4 MB to 1.5 GB each, far too big per visit.
3. **Paid industry data.** All 50 states with models, thousands of dollars a year.

## Data sources

- **Atlas EV Hub** state registration CSVs (CO, CT, ME, MN, MT, NJ, NM, NY, NC,
  OR, TN, TX, VT, VA). Links are scraped from
  `atlasevhub.com/materials/state-ev-registration-data/` because file names
  change with each update. Keep rows where `Latest DMV Snapshot Flag` is True,
  sum `Vehicle Count` by make + model. Open Database License: credit required.
- **Washington** live Socrata API (`data.wa.gov/resource/f6w7-q2d2.json`),
  grouped by make + model.
- **US DOE AFDC** `afdc.energy.gov/vehicle-registration` table: Electric (EV)
  count per state, latest year available.

## Data file shape

```json
{
  "generatedAt": "2026-12-23",
  "totalsYear": 2024,
  "states": {
    "Washington": {
      "totalEvs": 152100,
      "modelsSource": "Washington State DOL",
      "modelsAsOf": "2026-12-23",
      "topModels": [{ "name": "Tesla Model Y", "count": 68361 }]
    },
    "Ohio": { "totalEvs": 50400 }
  }
}
```

Keys are the state names used by the map's shapes file.

## Page behaviour

- Card follows the cursor, stays inside the window, hides on mouse out.
- Map: near-black background, thin glowing outlines, states tinted by total
  EVs (log scale), hovered state lights up.
- Top-model bars in the card are scaled to the state's #1 model.
- If one source fails during a refresh, the script keeps that state's previous
  entry and reports it, rather than writing a file with holes.

## Left to the builder (Claude's calls)

- Exact colours, fonts and spacing.
- Make/model name tidy-up ("TESLA MODEL Y" → "Tesla Model Y").
- `dist/` stays committed, as it is today, so the page works without a build.
