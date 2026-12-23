// Combine freshly fetched data with the previous file so a failed source
// never leaves holes: whatever could not be fetched keeps its previous value.

// Line a population series up with the registration years. Years outside
// the census range reuse the nearest estimate.
export function alignPopulation(years, popYears, values) {
    return years.map((year) => {
        let index = 0;
        popYears.forEach((popYear, i) => {
            if (popYear <= year) index = i;
        });
        return values[index];
    });
}

export function mergeStateData({ previous, history, population, ports, models, failures, today }) {
    const prevStates = (previous && previous.states) || {};
    const failed = new Set(failures);
    const years = history ? history.years : (previous && previous.years) || [];
    const names = new Set([
        ...(history ? Object.keys(history.byState) : Object.keys(prevStates)),
        ...Object.keys(models),
    ]);

    const states = {};
    for (const name of [...names].sort()) {
        const prev = prevStates[name] || {};
        const entry = {};

        const series = history ? history.byState[name] : prev;
        if (series && series.ev) {
            entry.ev = series.ev;
            entry.phev = series.phev;
        }

        if (population && population.states[name]) {
            entry.population = alignPopulation(years, population.years, population.states[name]);
        } else if (!population && prev.population && prev.population.length) {
            // census unavailable: reuse what we had, repeating the last figure for any new year
            entry.population = years.map((_, i) => prev.population[Math.min(i, prev.population.length - 1)]);
        }

        const portCount = ports ? ports[name] : prev.ports;
        if (portCount != null) entry.ports = portCount;

        const modelData = models[name] || (failed.has(name) ? prev.models : null);
        if (modelData) entry.models = modelData;

        states[name] = entry;
    }

    return { generatedAt: today, years, states };
}
