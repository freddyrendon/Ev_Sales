// Combine freshly fetched data with the previous file so a failed source
// never leaves holes: failed states keep the model data they had before.
export function mergeStateData({ previous, totals, totalsYear, models, failures, today }) {
    const prevStates = (previous && previous.states) || {};
    const failed = new Set(failures);
    const names = new Set([
        ...Object.keys(totals || {}),
        ...Object.keys(models),
        ...(totals ? [] : Object.keys(prevStates)),
        ...failures.filter((name) => prevStates[name]),
    ]);

    const states = {};
    for (const name of [...names].sort()) {
        const prev = prevStates[name] || {};
        const entry = {};
        const total = totals ? totals[name] : prev.totalEvs;
        if (total != null) entry.totalEvs = total;
        const source = models[name] || (failed.has(name) && prev.topModels ? prev : null);
        if (source) {
            entry.topModels = source.topModels;
            entry.modelsSource = source.modelsSource;
            entry.modelsAsOf = source.modelsAsOf;
        }
        states[name] = entry;
    }

    return {
        generatedAt: today,
        totalsYear: totals ? totalsYear : (previous && previous.totalsYear) || null,
        states,
    };
}
