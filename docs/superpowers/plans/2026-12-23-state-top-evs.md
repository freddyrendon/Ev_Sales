# Top EVs Per State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hovering a state shows its total EVs and top 3 models from real public data, on a dark futuristic page.

**Architecture:** A Node script (`npm run refresh-data`) pulls Atlas EV Hub CSVs, the Washington Socrata API and the DOE AFDC table, and writes `data/state-evs.json`. Webpack bundles that JSON; the D3 map reads it to tint states and fill a cursor-following card.

**Tech Stack:** Node 18+ (built-in `fetch`, `node:test`), D3 v4 and Chart.js 2.9 (already loaded from CDN), webpack 5, SCSS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-state-top-evs-design.md`

## Global Constraints

- No hand-typed per-state numbers anywhere in `src/` or `data/state-evs.json`.
- User-facing copy says "registered" / "registrations", never "sold" / "sales", for the per-state data.
- No new npm dependencies.
- `dist/` stays committed and rebuilt.
- State keys in the JSON are full state names as used by the map's shapes file (e.g. "District of Columbia").

## Review Focus

1. A CSV field containing a quoted comma (`"MODEL S, PLAID"`) must not shift columns — test in Task 1.
2. Same model spelled with different case/spacing (`MODEL Y`, `Model Y `) must merge into one count — test in Task 1.
3. A source that fails mid-refresh must keep the state's previous entry, not drop it — test in Task 2.
4. A state with a total but no model data must render the "not published" line, and a state missing entirely must not throw — test in Task 3.
5. Card near the right/bottom window edge must flip to stay visible — test in Task 3.

---

### Task 1: Parsing and aggregation library

**Files:**
- Create: `scripts/lib/sources.mjs`
- Test: `scripts/lib/sources.test.mjs`
- Modify: `package.json` (`"test": "node --test scripts/ src/"`)

**Interfaces — Produces:**
- `parseCsvLine(line: string): string[]` — handles quoted fields and `""` escapes.
- `tidyName(make: string, model: string): string` — `("TESLA","MODEL Y")` → `"Tesla Model Y"`; keeps `BMW`, `VW`, `GMC`, `MINI`, `KIA`→`Kia`; alphanumeric model codes stay upper (`ID.4`, `EV6`, `I3`→`i3` for BMW, `F-150`).
- `createAtlasAggregator(): { addLine(line: string): void, result(): { counts: Map<string, number>, asOf: string|null } }` — first line is the header; locates columns by header name; keeps rows whose `Latest DMV Snapshot Flag` is `True` (case-insensitive); sums `Vehicle Count` keyed by `tidyName`; `asOf` is the date inside `DMV Snapshot (M/D/YYYY)` as `YYYY-MM-DD`.
- `topModels(counts: Map<string, number>, n = 3): {name: string, count: number}[]` — descending, ties by name.
- `findAtlasLinks(html: string): Record<string, string>` — state abbreviation → absolute CSV URL, from `href="…/XX_EV_Registrations….csv"`.
- `parseAfdcTotals(html: string): Record<string, number>` — state name → Electric (EV) count from the `headers="state"` / `headers="Electric"` cells; skips the "United States" row.
- `STATE_NAMES: Record<string, string>` — abbreviation → full name, 50 states + DC.

- [ ] Step 1: Write failing tests: quoted comma line; case/space merge (`MODEL Y` + `Model Y ` → one key, summed); False-flag rows ignored; `asOf` parsed; `topModels` order; `findAtlasLinks` with one relative and one absolute href; `parseAfdcTotals` with a two-row fixture containing `1,533,900`.
- [ ] Step 2: `npm test` → FAIL (module missing).
- [ ] Step 3: Implement.
- [ ] Step 4: `npm test` → PASS.
- [ ] Step 5: Commit.

### Task 2: Refresh script and first real data file

**Files:**
- Create: `scripts/refresh-data.mjs`, `data/state-evs.json` (generated)
- Test: `scripts/lib/merge.test.mjs`, create `scripts/lib/merge.mjs`
- Modify: `package.json` (`"refresh-data": "node scripts/refresh-data.mjs && npm run build"`)

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `mergeStateData({ previous, totals, totalsYear, models, failures, today }): object` in `merge.mjs` — returns the spec's file shape. `models` is `Record<stateName, {topModels, modelsSource, modelsAsOf}>`; for each state name in `failures`, model fields are copied from `previous.states[name]` if present. `data/state-evs.json` in the spec's shape.

Script behaviour: fetch AFDC (try current year down to 2020, first page with a non-empty table wins → `totalsYear`); fetch Atlas page → links; stream each CSV line by line through the aggregator (do not buffer whole files; NY is 1.5 GB), 4 at a time; fetch WA via `$select=make,model,count(*) as n&$group=make,model&$order=n DESC&$limit=50`; print one line per source with ok/failed; exit 1 only if AFDC fails and no previous file exists. `modelsSource`: `"Atlas EV Hub"` or `"Washington State DOL"`.

- [ ] Step 1: Failing test: a state in `failures` keeps previous `topModels`; a state with totals only has no `topModels` key; `generatedAt` equals `today`.
- [ ] Step 2: `npm test` → FAIL. Step 3: implement `merge.mjs` + script. Step 4: `npm test` → PASS.
- [ ] Step 5: Run `node scripts/refresh-data.mjs`; verify 51 states have `totalEvs`, ≥ 12 have 3 `topModels`, and Washington's #1 matches a direct API call.
- [ ] Step 6: Commit script and data file.

### Task 3: Hover card logic

**Files:**
- Create: `src/scripts/stateCard.js`
- Test: `src/scripts/stateCard.test.mjs`

**Interfaces — Produces:**
- `cardHtml(name: string, entry: object|undefined): string` — name; total line `"<n> EVs registered"` with thousands separators (or `"No data"` if `entry` undefined); with `topModels`: a ranked list, each with count and a bar whose width % is `count / topModels[0].count * 100` rounded; without: `"Model breakdown not published"`. All text HTML-escaped.
- `cardPosition(cursor: {x, y}, card: {w, h}, viewport: {w, h}, gap = 16): {left, top}` — right/below the cursor; flips left and/or up when it would overflow; never negative.

- [ ] Steps: failing tests for the three `cardHtml` cases (bar widths `100`, and `57` for 39264/68361), escaping of `<`, and `cardPosition` normal / right edge / bottom edge → fail → implement → pass → commit.

### Task 4: Map, page and styles

**Files:**
- Modify: `src/scripts/usMap.js` (rewrite, delete commented-out blocks), `src/scripts/barGraph.js` (colours/options only, data untouched), `src/index.scss`, `src/styles/usmap.scss`, `index.html`, `README.md`, `dist/*` (rebuilt)

**Interfaces — Consumes:** `data/state-evs.json` (imported), `cardHtml`, `cardPosition`.

- Map: responsive SVG via `viewBox="0 0 960 600"`; fill from a log scale of `totalEvs` between two dark-teal/cyan stops; states with `topModels` get a brighter outline; `mousemove` positions the card with `cardPosition` using `clientX/clientY` and `position: fixed`; `mouseleave` hides it; shapes-file load failure shows a message in the map panel instead of throwing.
- Page: near-black background with a faint grid/glow, glass panels, one cyan accent and one violet secondary, a display font for headings from Google Fonts with system fallback; legend under the map (low → high, and "model data available" marker); source line built from `generatedAt`, `totalsYear`: "Registrations, not sales. Totals: US DOE AFDC (<year>). Models: Atlas EV Hub and Washington State DOL. Refreshed <date>." with links.
- Remove the `.battery-cursor` wrapper's unclosed div; keep LinkedIn/GitHub links.
- Bar chart: same data, single accent gradient, light-on-dark axis text, heading keeps "Sales" (that data is national sales).
- README: add "Data" section with the three sources, the Atlas ODbL credit, and `npm run refresh-data`.

- [ ] Step 1: Implement. Step 2: `npm run build` succeeds, `npm test` passes.
- [ ] Step 3: Open `index.html` in a browser; hover Washington (top 3 shown), a totals-only state ("not published"), and a state at the right edge (card flips); check console is clean; check at 1440 px and 390 px widths.
- [ ] Step 4: Commit, push, open PR.
