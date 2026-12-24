# EV Atlas — Rise of Electric Vehicles

An interactive map of plug-in electric vehicle registrations in every US state, from 2016 to today.

**Live site:** https://freddyrendon.github.io/Ev_Sales/

![EV Atlas: US map with the year timeline, state ranking and a hover card showing Texas's most registered EVs](docs/screenshot.jpg)

## What you can do

- **Play the timeline.** Drag the year slider or press play and watch EVs spread across the country, year by year.
- **Switch to per-person.** Total EVs favours big states; "per 1,000 people" shows where EVs are actually most common.
- **Hover a state** for its numbers and three most registered models.
- **Watch the leaderboard** re-sort as the year or the metric changes.
- **Click a state** for its full profile: national rank, growth chart (all-electric vs plug-in hybrid), public charging ports, top 10 models and brand share.

![State profile panel for Washington: rank, growth chart and most registered models](docs/screenshot-state.jpg)

- **Replay the early sales race:** cumulative US sales by model, 2011 – 2019.

![Animated bar chart race of cumulative US plug-in vehicle sales by model](docs/screenshot-race.jpg)

## Data

Nothing on the page is typed in by hand. `npm run refresh-data` pulls the latest
numbers from public sources, writes `data/state-evs.json` and rebuilds the page.

| What | Source |
| --- | --- |
| EVs and plug-in hybrids per state, per year | [US DOE Alternative Fuels Data Center](https://afdc.energy.gov/vehicle-registration) |
| Public charging ports per state | [US DOE Alternative Fuels Data Center](https://afdc.energy.gov/stations/states) |
| State population | [US Census Bureau population estimates](https://www.census.gov/programs-surveys/popest.html) |
| Top models and brands, 14 states | [Atlas EV Hub](https://www.atlasevhub.com/materials/state-ev-registration-data/), made available under the Open Database License |
| Top models and brands, Washington | [Washington State DOL open data API](https://data.wa.gov/Transportation/Electric-Vehicle-Population-Data/f6w7-q2d2) |
| National sales by model, 2011 – 2019 | [US DOE Alternative Fuels Data Center](https://afdc.energy.gov/data/10567) |

Things worth knowing:

- The map shows vehicle **registrations**, not sales. Sales by state and model are not published for free.
- Only some states publish registrations by model. The rest show totals, growth and charging data.
- Per-person figures for 2016 – 2019 use the 2020 population, because the Census series used here starts in 2020.

## How it's built

- **JavaScript and [D3.js](https://d3js.org/)** for the map, the growth chart and the sales race. No framework.
- **One small shared state object** (year, metric, selected state) that the map, leaderboard, panel and timeline all subscribe to, so they always agree.
- **A Node data script** that streams the source files (the largest is 1.5 GB), aggregates them, and keeps the previous values if a source is down.
- **Tested maths and parsing** with Node's built-in test runner (`npm test`).
- **Accessible by default:** keyboard access to the slider, ranking and state panel, and all animation switches off for people who ask their system for reduced motion.
- SCSS, bundled with webpack. Hosted on GitHub Pages.

## Running it locally

```
npm install
npm run build      # or: npm run watch
npm test
```

Then open `index.html` in a browser.
