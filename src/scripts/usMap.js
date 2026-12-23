import stateEvs from '../../data/state-evs.json';
import usStates from '../../data/us-states.json';
import { cardHtml, cardPosition } from './stateCard.js';

const WIDTH = 960;
const HEIGHT = 600;
const LOW_COLOR = '#0d2b3e';
const HIGH_COLOR = '#2ee6ff';

class Usmap {
    constructor() {
        this.states = stateEvs.states;
        this.card = document.getElementById('tooltip');
        this.drawUsmap();
        this.drawStats();
        this.drawSourceLine();
    }

    drawUsmap() {
        const svg = d3.select('#map-canvas')
            .append('svg')
            .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
            .attr('role', 'img')
            .attr('aria-label', 'Map of plug-in EV registrations by US state');

        const projection = d3.geoAlbersUsa()
            .translate([WIDTH / 2, HEIGHT / 2])
            .scale(1250);
        const path = d3.geoPath().projection(projection);

        const totals = Object.values(this.states).map((s) => s.totalEvs).filter((n) => n > 0);
        const color = d3.scaleLog()
            .domain([d3.min(totals), d3.max(totals)])
            .range([LOW_COLOR, HIGH_COLOR])
            .interpolate(d3.interpolateHcl)
            .clamp(true);

        // geoAlbersUsa has no room for territories; skip shapes it cannot draw
        const features = usStates.features.filter((f) => path(f));
        const entryFor = (d) => this.states[d.properties.name];

        svg.append('g')
            .selectAll('path')
            .data(features)
            .enter()
            .append('path')
            .attr('d', path)
            .attr('class', (d) => {
                const entry = entryFor(d);
                return `state${entry && entry.topModels ? ' has-models' : ''}`;
            })
            .attr('fill', (d) => {
                const entry = entryFor(d);
                return entry && entry.totalEvs > 0 ? color(entry.totalEvs) : '#141c2b';
            })
            .on('mouseenter', (d) => this.showCard(d))
            .on('mousemove', () => this.moveCard(d3.event))
            .on('click', (d) => {
                this.showCard(d);
                this.moveCard(d3.event);
            })
            .on('mouseleave', () => this.hideCard());

        // Touch screens never fire mouseleave: dismiss on scroll or a tap elsewhere.
        window.addEventListener('scroll', () => this.hideCard(), { passive: true });
        document.addEventListener('click', (event) => {
            if (!event.target.closest || !event.target.closest('.state')) this.hideCard();
        });

        // raise the highlighted outlines above their neighbours
        svg.selectAll('.state.has-models').raise();
    }

    showCard(d) {
        this.card.innerHTML = cardHtml(d.properties.name, this.states[d.properties.name], stateEvs.totalsYear);
        this.card.classList.add('visible');
    }

    moveCard(event) {
        this.card.classList.add('visible'); // may have been dismissed by a scroll
        const pos = cardPosition(
            { x: event.clientX, y: event.clientY },
            { w: this.card.offsetWidth, h: this.card.offsetHeight },
            { w: window.innerWidth, h: window.innerHeight },
        );
        this.card.style.left = `${pos.left}px`;
        this.card.style.top = `${pos.top}px`;
    }

    hideCard() {
        this.card.classList.remove('visible');
    }

    drawStats() {
        const entries = Object.entries(this.states).filter(([, s]) => s.totalEvs > 0);
        const national = entries.reduce((sum, [, s]) => sum + s.totalEvs, 0);
        const [leader] = entries.slice().sort((a, b) => b[1].totalEvs - a[1].totalEvs);
        const withModels = entries.filter(([, s]) => s.topModels).length;

        const stats = [
            [national.toLocaleString('en-US'), 'plug-in EVs registered nationwide'],
            [leader ? leader[0] : '—', 'state with the most'],
            [String(withModels), 'states publishing model data'],
        ];
        const row = document.getElementById('stats');
        stats.forEach(([value, label]) => {
            const stat = document.createElement('div');
            stat.className = 'stat';
            const valueEl = document.createElement('span');
            valueEl.className = 'stat-value';
            valueEl.textContent = value;
            const labelEl = document.createElement('span');
            labelEl.className = 'stat-label';
            labelEl.textContent = label;
            stat.append(valueEl, labelEl);
            row.append(stat);
        });
    }

    drawSourceLine() {
        const refreshed = new Date(`${stateEvs.generatedAt}T12:00:00`).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric',
        });
        document.getElementById('totals-year').textContent = stateEvs.totalsYear || '';
        document.getElementById('refreshed').textContent = refreshed;
    }
}

export default Usmap;
