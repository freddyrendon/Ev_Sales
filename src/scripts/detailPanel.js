import { escapeHtml } from './stateCard.js';
import {
    valueFor, rankStates, formatValue, formatCompact, growthPercent, evsPerPort, phevShare,
} from './metrics.js';
import { duration } from './motion.js';

const MAKE_COLORS = ['#2ee6ff', '#8b7cff', '#4ade80', '#fbbf24', '#f472b6', '#60a5fa'];
const OTHER_COLOR = '#334155';

const formatMonth = (iso) => {
    const [year, month] = String(iso).split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[Number(month) - 1] ? `${names[Number(month) - 1]} ${year}` : String(iso);
};

// Slide-in panel with everything known about one state.
class DetailPanel {
    constructor(store, data) {
        this.store = store;
        this.data = data;
        this.panel = document.getElementById('detail');
        this.body = document.getElementById('detail-body');
        this.backdrop = document.getElementById('detail-backdrop');
        this.returnFocus = null;

        document.getElementById('detail-close').addEventListener('click', () => this.close());
        this.backdrop.addEventListener('click', () => this.close());
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && this.store.get().selected) this.close();
        });

        store.subscribe((state, changed) => {
            if (changed.includes('selected')) this.toggle(state.selected);
            if (state.selected && changed.some((key) => ['selected', 'yearIndex', 'metric'].includes(key))) {
                this.render(changed.includes('selected'));
            }
        });
    }

    close() {
        this.store.set({ selected: null });
    }

    toggle(selected) {
        const open = Boolean(selected);
        if (open && !this.panel.classList.contains('is-open')) this.returnFocus = document.activeElement;
        this.panel.classList.toggle('is-open', open);
        this.backdrop.classList.toggle('is-open', open);
        this.panel.setAttribute('aria-hidden', String(!open));
        // while the profile is open, the page behind it is out of reach of Tab and screen readers
        document.querySelectorAll('.site-header, main, .site-footer').forEach((el) => {
            if (open) el.setAttribute('inert', '');
            else el.removeAttribute('inert');
        });
        if (open) {
            this.panel.removeAttribute('inert');
            this.panel.focus({ preventScroll: true });
        } else {
            this.panel.setAttribute('inert', '');
            const target = this.returnFocus && this.returnFocus.isConnected && this.returnFocus !== document.body
                ? this.returnFocus
                : document.getElementById('state-picker');
            target.focus({ preventScroll: true });
        }
    }

    render(animate) {
        const { selected, yearIndex } = this.store.get();
        const { states, years } = this.data;
        const state = states[selected] || {};
        const year = years[yearIndex];
        const last = years.length - 1;

        const rankOf = (metric) => {
            const row = rankStates(states, yearIndex, metric).find((r) => r.name === selected);
            return row && row.rank ? `#${row.rank}` : '—';
        };
        const growth = growthPercent(state, 0, yearIndex);
        const perPort = evsPerPort(state, last);
        const share = phevShare(state, yearIndex);

        const tile = (value, label, note = '') => `
            <div class="tile">
                <span class="tile-value">${value}</span>
                <span class="tile-label">${label}</span>
                ${note ? `<span class="tile-note">${note}</span>` : ''}
            </div>`;

        this.body.innerHTML = `
            <p class="eyebrow">State profile · ${year}</p>
            <h2 id="detail-title" class="detail-title">${escapeHtml(selected)}</h2>
            <div class="tiles">
                ${tile(formatValue(valueFor(state, yearIndex, 'total'), 'total'), 'plug-in EVs registered', `${rankOf('total')} in the US`)}
                ${tile(formatValue(valueFor(state, yearIndex, 'perCapita'), 'perCapita'), 'per 1,000 residents', `${rankOf('perCapita')} in the US`)}
                ${tile(growth === null ? '—' : `${growth >= 0 ? '+' : ''}${formatValue(growth, 'total')}%`, `growth since ${years[0]}`)}
                ${tile(formatValue(state.ports, 'total'), 'public charging ports today', perPort === null ? '' : `${formatValue(perPort, 'perCapita')} EVs per port`)}
            </div>
            <section class="detail-section">
                <div class="detail-section-head">
                    <h3>Growth</h3>
                    <p class="chart-key">
                        <span><i style="background:#2ee6ff"></i>All-electric</span>
                        <span><i style="background:#8b7cff"></i>Plug-in hybrid${share === null ? '' : ` · ${Math.round(share)}%`}</span>
                    </p>
                </div>
                <div id="detail-chart" class="detail-chart"></div>
                <p class="detail-note">Click a year on the chart to move the map to it.</p>
            </section>
            ${this.modelsHtml(state.models)}`;

        this.drawChart(state, animate);
    }

    modelsHtml(models) {
        if (!models || !models.top || models.top.length === 0) {
            return `
            <section class="detail-section">
                <h3>Most registered models</h3>
                <p class="detail-empty">This state does not publish registrations by model, so only its totals are shown.</p>
            </section>`;
        }
        const max = models.top[0].count || 1;
        const rows = models.top.map((model, i) => `
            <li class="model-row">
                <span class="model-rank">${i + 1}</span>
                <span class="model-name">${escapeHtml(model.name)}</span>
                <span class="model-count">${formatValue(model.count, 'total')}</span>
                <span class="model-bar"><span style="width:${Math.max(1, Math.round((model.count / max) * 100))}%"></span></span>
            </li>`).join('');

        const makes = models.makes || [];
        const counted = models.total || makes.reduce((sum, make) => sum + make.count, 0) || 1;
        const other = Math.max(0, counted - makes.reduce((sum, make) => sum + make.count, 0));
        const segments = makes.map((make, i) => ({ ...make, color: MAKE_COLORS[i % MAKE_COLORS.length] }));
        if (other > 0) segments.push({ name: 'Other', count: other, color: OTHER_COLOR });
        const pct = (count) => (count / counted) * 100;

        const makesHtml = makes.length === 0 ? '' : `
            <section class="detail-section">
                <h3>Brand share</h3>
                <div class="share-bar">
                    ${segments.map((s) => `<span style="width:${pct(s.count)}%;background:${s.color}" title="${escapeHtml(s.name)} ${Math.round(pct(s.count))}%"></span>`).join('')}
                </div>
                <ul class="share-key">
                    ${segments.map((s) => `<li><i style="background:${s.color}"></i>${escapeHtml(s.name)} <b>${Math.round(pct(s.count))}%</b></li>`).join('')}
                </ul>
            </section>`;

        return `
            <section class="detail-section">
                <h3>Most registered models</h3>
                <ol class="model-list">${rows}</ol>
                <p class="detail-note">${escapeHtml(models.source)} · snapshot ${escapeHtml(formatMonth(models.asOf))} · ${formatCompact(counted)} vehicles counted</p>
            </section>
            ${makesHtml}`;
    }

    drawChart(state, animate) {
        const { years } = this.data;
        const { yearIndex } = this.store.get();
        const container = d3.select('#detail-chart');
        if (!state.ev || !state.phev) {
            container.append('p').attr('class', 'detail-empty').text('No yearly data for this state.');
            return;
        }

        const width = 440;
        const height = 190;
        const margin = { top: 10, right: 10, bottom: 24, left: 40 };
        const rows = years.map((year, i) => ({ year, ev: state.ev[i] || 0, phev: state.phev[i] || 0 }));
        const x = d3.scaleLinear().domain([years[0], years[years.length - 1]]).range([margin.left, width - margin.right]);
        const y = d3.scaleLinear()
            .domain([0, d3.max(rows, (row) => row.ev + row.phev) || 1]).nice(4)
            .range([height - margin.bottom, margin.top]);

        const svg = container.append('svg')
            .attr('viewBox', `0 0 ${width} ${height}`)
            .attr('role', 'img')
            .attr('aria-label', 'Registered plug-in EVs by year');

        svg.append('g').selectAll('g')
            .data(y.ticks(4))
            .enter()
            .append('g')
            .attr('transform', (tick) => `translate(0,${y(tick)})`)
            .each(function drawTick(tick) {
                d3.select(this).append('line').attr('class', 'chart-grid').attr('x1', margin.left).attr('x2', width - margin.right);
                d3.select(this).append('text').attr('class', 'chart-tick').attr('x', margin.left - 6).attr('dy', '0.32em')
                    .attr('text-anchor', 'end')
                    .text(formatCompact(tick));
            });

        const series = d3.stack().keys(['ev', 'phev'])(rows);
        const area = d3.area()
            .x((point) => x(point.data.year))
            .y0((point) => y(point[0]))
            .y1((point) => y(point[1]))
            .curve(d3.curveMonotoneX);
        const flat = d3.area()
            .x((point) => x(point.data.year))
            .y0(y(0))
            .y1(y(0))
            .curve(d3.curveMonotoneX);

        svg.append('g').selectAll('path')
            .data(series)
            .enter()
            .append('path')
            .attr('class', (layer) => `chart-area chart-area-${layer.key}`)
            .attr('d', animate ? flat : area)
            .transition()
            .duration(animate ? duration(700) : 0)
            .attr('d', area);

        svg.append('g').selectAll('text')
            .data(rows.filter((row, i) => i % 3 === 0 || i === rows.length - 1))
            .enter()
            .append('text')
            .attr('class', 'chart-tick')
            .attr('x', (row) => x(row.year))
            .attr('y', height - 6)
            .attr('text-anchor', 'middle')
            .text((row) => row.year);

        const current = rows[yearIndex];
        svg.append('line').attr('class', 'chart-marker')
            .attr('x1', x(current.year)).attr('x2', x(current.year))
            .attr('y1', margin.top).attr('y2', height - margin.bottom);
        svg.append('circle').attr('class', 'chart-dot')
            .attr('cx', x(current.year)).attr('cy', y(current.ev + current.phev)).attr('r', 4);

        const step = (x(years[1]) - x(years[0])) || width;
        svg.append('g').selectAll('rect')
            .data(rows)
            .enter()
            .append('rect')
            .attr('class', 'chart-hit')
            .attr('x', (row) => x(row.year) - step / 2)
            .attr('y', margin.top)
            .attr('width', step)
            .attr('height', height - margin.top - margin.bottom)
            .on('click', (row, i) => this.store.set({ yearIndex: i, playing: false }))
            .append('title')
            .text((row) => `${row.year}: ${formatValue(row.ev + row.phev, 'total')}`);
    }
}

export default DetailPanel;
