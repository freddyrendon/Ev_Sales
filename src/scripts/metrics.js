// Number crunching for the explorer. Pure functions over data/state-evs.json.

export const METRICS = ['total', 'perCapita'];

export const METRIC_LABELS = {
    total: 'plug-in EVs registered',
    perCapita: 'per 1,000 residents',
};

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);

function total(state, yearIndex) {
    if (!state || !state.ev || !state.phev) return null;
    const ev = state.ev[yearIndex];
    const phev = state.phev[yearIndex];
    return isNumber(ev) && isNumber(phev) ? ev + phev : null;
}

export function valueFor(state, yearIndex, metric) {
    const count = total(state, yearIndex);
    if (count === null || metric === 'total') return count;
    const population = state.population && state.population[yearIndex];
    return isNumber(population) && population > 0 ? (count / population) * 1000 : null;
}

export function rankStates(states, yearIndex, metric) {
    const rows = Object.keys(states).map((name) => ({ name, value: valueFor(states[name], yearIndex, metric) }));
    rows.sort((a, b) => {
        if (a.value === null || b.value === null) {
            if (a.value === b.value) return a.name.localeCompare(b.name);
            return a.value === null ? 1 : -1;
        }
        return b.value - a.value || a.name.localeCompare(b.name);
    });
    return rows.map((row, i) => ({ ...row, rank: row.value === null ? null : i + 1 }));
}

export function nationalTotal(states, yearIndex) {
    return Object.values(states).reduce((sum, state) => sum + (total(state, yearIndex) || 0), 0);
}

export function growthPercent(state, fromIndex, toIndex) {
    const from = total(state, fromIndex);
    const to = total(state, toIndex);
    if (from === null || to === null || from <= 0) return null;
    return ((to - from) / from) * 100;
}

export function formatValue(value, metric) {
    if (!isNumber(value)) return '—';
    if (metric === 'perCapita') return value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return Math.round(value).toLocaleString('en-US');
}

export function formatCompact(value) {
    if (!isNumber(value)) return '—';
    if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
    return String(Math.round(value));
}

export function nextYearIndex(index, count) {
    return index + 1 < count ? index + 1 : null;
}

export function evsPerPort(state, yearIndex) {
    const count = total(state, yearIndex);
    if (count === null || !state.ports) return null;
    return count / state.ports;
}

export function phevShare(state, yearIndex) {
    const count = total(state, yearIndex);
    if (!count) return null;
    return (state.phev[yearIndex] / count) * 100;
}
