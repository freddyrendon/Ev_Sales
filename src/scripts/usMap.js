import usStates from '../../data/us-states.json';
import { cardHtml, cardPosition } from './stateCard.js';
import { valueFor, rankStates } from './metrics.js';
import { duration } from './motion.js';

const WIDTH = 960;
const HEIGHT = 600;
const RAMP = ['#0a1c2e', '#12617f', '#22c8e6', '#b9fbff'];
const RAMP_AT = [0, 0.5, 0.82, 1];
const NO_DATA = '#141c2b';

class Usmap {
    constructor(store, data) {
        this.store = store;
        this.data = data;
        this.card = document.getElementById('tooltip');
        this.scales = {
            total: this.buildScale('total'),
            perCapita: this.buildScale('perCapita'),
        };
        this.draw();
        this.paint(0);
        store.subscribe((state, changed) => this.update(state, changed));
    }

    // One colour scale per metric, fixed across every year, so pressing play
    // shows the whole country brightening rather than re-normalising each year.
    buildScale(metric) {
        const values = [];
        Object.values(this.data.states).forEach((state) => {
            this.data.years.forEach((_, i) => {
                const value = valueFor(state, i, metric);
                if (value > 0) values.push(value);
            });
        });
        const min = d3.min(values);
        const max = d3.max(values);
        // positions along the log range: keeps the palest colour for the very top
        const stops = RAMP_AT.map((at) => min * (max / min) ** at);
        return d3.scaleLog().domain(stops).range(RAMP).interpolate(d3.interpolateHcl).clamp(true);
    }

    draw() {
        const svg = d3.select('#map-canvas')
            .append('svg')
            .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
            .attr('role', 'img')
            .attr('aria-label', 'Map of plug-in EV registrations by US state');

        const projection = d3.geoAlbersUsa().translate([WIDTH / 2, HEIGHT / 2]).scale(1250);
        const path = d3.geoPath().projection(projection);
        // geoAlbersUsa has no room for territories; skip shapes it cannot draw
        const features = usStates.features.filter((feature) => path(feature));

        this.paths = svg.append('g')
            .selectAll('path')
            .data(features)
            .enter()
            .append('path')
            .attr('d', path)
            .attr('class', (d) => `state${this.data.states[d.properties.name] && this.data.states[d.properties.name].models ? ' has-models' : ''}`)
            .attr('fill', NO_DATA)
            .on('mouseenter', (d) => {
                this.store.set({ hovered: d.properties.name });
                this.renderCard(d.properties.name);
                this.card.classList.add('visible');
            })
            .on('mousemove', () => this.moveCard(d3.event))
            .on('mouseleave', () => {
                this.store.set({ hovered: null });
                this.hideCard();
            })
            .on('click', (d) => {
                this.hideCard();
                this.store.set({ selected: d.properties.name, playing: false });
            });

        // states sweep in from west to east
        this.paths
            .style('opacity', 0)
            .transition()
            .delay((d) => duration(path.centroid(d)[0] * 0.9))
            .duration(duration(500))
            .style('opacity', 1);

        // touch screens never fire mouseleave
        window.addEventListener('scroll', () => this.hideCard(), { passive: true });
    }

    paint(ms) {
        const { yearIndex, metric } = this.store.get();
        const scale = this.scales[metric];
        this.paths
            .transition('fill')
            .duration(duration(ms))
            .attr('fill', (d) => {
                const value = valueFor(this.data.states[d.properties.name], yearIndex, metric);
                return value > 0 ? scale(value) : NO_DATA;
            });
    }

    update(state, changed) {
        if (changed.includes('yearIndex') || changed.includes('metric')) {
            this.paint(650);
            if (state.hovered && this.card.classList.contains('visible')) this.renderCard(state.hovered);
        }
        if (changed.includes('hovered') || changed.includes('selected')) {
            this.paths
                .classed('is-hovered', (d) => d.properties.name === state.hovered)
                .classed('is-selected', (d) => d.properties.name === state.selected);
            this.paths.filter((d) => d.properties.name === state.hovered || d.properties.name === state.selected).raise();
        }
    }

    renderCard(name) {
        const { yearIndex, metric } = this.store.get();
        const entry = this.data.states[name];
        const ranked = rankStates(this.data.states, yearIndex, metric).find((row) => row.name === name);
        this.card.innerHTML = cardHtml(name, {
            year: this.data.years[yearIndex],
            metric,
            total: valueFor(entry, yearIndex, 'total'),
            perCapita: valueFor(entry, yearIndex, 'perCapita'),
            rank: ranked ? ranked.rank : null,
            models: entry && entry.models ? entry.models.top : undefined,
        });
    }

    moveCard(event) {
        // a scroll may have dismissed the card while the cursor stayed on the state
        if (this.store.get().hovered) this.card.classList.add('visible');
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
}

export default Usmap;
