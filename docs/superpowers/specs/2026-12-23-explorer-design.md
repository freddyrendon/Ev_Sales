# EV explorer — design

Approved by Freddy on 2026-12-23 ("add more. need to make this site wow"),
building on `2026-12-23-state-top-evs-design.md`.

## Intent

The page goes in Freddy's portfolio. One hover interaction reads as basic; it
should feel like a small product a visitor can play with, and look striking.
Still no hand-typed numbers.

## Goals

- **Timeline:** year slider 2016 → latest with play/pause; map, headline
  numbers, leaderboard and hover card all follow the selected year.
- **Metric toggle:** total plug-in EVs / per 1,000 residents.
- **Leaderboard:** ranked states beside the map, re-sorting with animation;
  hovering a row highlights the state and the reverse; clicking opens it.
- **State panel (click):** rank, growth chart over the years (electric vs
  plug-in hybrid), per-1,000 figure, charging ports and EVs per port, top 10
  models and brand share where published. Closes with X, Esc, or click outside.
- **Sales race:** the national 2011–2019 chart becomes an animated bar race
  (cumulative sales by model, top 12, play/replay, year scrubber).
- **Motion:** states draw in on load, numbers count up, colours tween,
  ambient background glow. All motion off under `prefers-reduced-motion`.
- README: what it is, features, data sources, how to refresh.

## Non-goals

- Model data for more than the states that publish it.
- Comparing two states side by side; county-level maps.
- Publishing to GitHub Pages (asked separately; it changes repo settings).

## Anti-goals

- Decoration that hides the data or makes the map slow or hard to read.
- Anything typed in by hand; calling registrations "sales".

## Approaches

1. **Extend the existing D3 page with small modules around one shared state
   object (picked).** Keeps the stack the repo already has, no framework, and
   every number-crunching piece is a pure function that can be tested.
2. Rebuild in React/Vite. More "modern" on a CV but replaces working code for
   no visible gain on a one-page visualisation.
3. Drop in a charting dashboard library. Fast, but looks like every other
   dashboard, which is the opposite of the brief.

## New data (all via `npm run refresh-data`)

- DOE AFDC registration table for every year available from 2016: Electric
  and PHEV counts per state per year.
- US Census state population estimates CSV (`NST-EST<year>-ALLDATA.csv`),
  2020 onward; years before 2020 use the 2020 figure.
- DOE AFDC station counts table: charging ports per state (today's count).
- Atlas / Washington: top 10 models, top makes, and total counted.

## Data file shape (replaces the first version)

```json
{
  "generatedAt": "2026-12-23",
  "years": [2016, 2017],
  "states": {
    "Washington": {
      "ev": [16000, 22000], "phev": [8000, 9000],
      "population": [7700000, 7700000],
      "ports": 6500,
      "models": {
        "source": "Washington State DOL", "asOf": "2026-12-23", "total": 280000,
        "top": [{ "name": "Tesla Model Y", "count": 68361 }],
        "makes": [{ "name": "Tesla", "count": 130000 }]
      }
    }
  }
}
```

A source that fails keeps that part of the previous file.

## Claude's calls

- Chart.js is removed; the race and panel charts are D3, like the map.
- Per-1,000 for 2016–2019 uses 2020 population (Census series starts 2020).
- EVs-per-port uses the latest year's EVs against today's port count.
- Stacked as a second pull request on top of the first.
