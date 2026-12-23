import { nationalTotal, rankStates, formatValue, METRIC_LABELS } from './metrics.js';
import { countTo } from './motion.js';

// The three headline numbers under the title.
class Stats {
    constructor(store, data) {
        this.store = store;
        this.data = data;
        this.total = document.getElementById('stat-total');
        this.totalLabel = document.getElementById('stat-total-label');
        this.leader = document.getElementById('stat-leader');
        this.leaderLabel = document.getElementById('stat-leader-label');
        this.growth = document.getElementById('stat-growth');
        this.growthLabel = document.getElementById('stat-growth-label');
        store.subscribe((state, changed) => {
            if (changed.includes('yearIndex') || changed.includes('metric')) this.render();
        });
        this.render();
    }

    render() {
        const { yearIndex, metric } = this.store.get();
        const { states, years } = this.data;
        const year = years[yearIndex];

        const national = nationalTotal(states, yearIndex);
        countTo(this.total, national, (n) => formatValue(n, 'total'));
        this.totalLabel.textContent = `plug-in EVs registered nationwide · ${year}`;

        const [leader] = rankStates(states, yearIndex, metric);
        this.leader.textContent = leader && leader.rank ? leader.name : '—';
        this.leaderLabel.textContent = metric === 'perCapita'
            ? `most ${METRIC_LABELS.perCapita} · ${year}`
            : `most plug-in EVs · ${year}`;

        const base = nationalTotal(states, 0);
        countTo(this.growth, base ? national / base : NaN, (n) => (Number.isFinite(n) ? `${n.toFixed(1)}×` : '—'));
        this.growthLabel.textContent = `the ${years[0]} fleet`;
    }
}

export default Stats;
