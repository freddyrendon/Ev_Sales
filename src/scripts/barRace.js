import salesRows from '../../data/10567_pev_sales';
import { raceFrames } from './salesRace.js';
import { formatValue } from './metrics.js';
import { duration, reduceMotion } from './motion.js';

const STEP_MS = 1300;
// The chart is drawn at one of two sizes so labels stay readable on phones.
const WIDE = { width: 900, row: 34, bars: 12, margin: { top: 8, right: 86, bottom: 8, left: 190 }, yearSize: 110 };
const NARROW = { width: 420, row: 32, bars: 10, margin: { top: 8, right: 62, bottom: 8, left: 132 }, yearSize: 64 };
const PALETTE = ['#2ee6ff', '#8b7cff', '#4ade80', '#fbbf24', '#f472b6', '#60a5fa', '#fb923c', '#a3e635', '#e879f9', '#5eead4'];

const brandOf = (name) => name.split(' ')[0].toLowerCase();

// National sales by model as an animated "race": cumulative sales, one step per year.
class BarRace {
    constructor() {
        this.frames = raceFrames(salesRows);
        this.index = reduceMotion() ? this.frames.length - 1 : 0;
        this.timer = null;
        this.color = d3.scaleOrdinal(PALETTE);
        // give the eventual leaders the first colours
        this.frames[this.frames.length - 1].bars.forEach((bar) => this.color(brandOf(bar.name)));

        const canvas = document.getElementById('race-canvas');
        this.layout = canvas.clientWidth && canvas.clientWidth < 560 ? NARROW : WIDE;
        const { width: WIDTH, row: ROW, bars: BARS, margin: MARGIN } = this.layout;
        canvas.classList.toggle('is-narrow', this.layout === NARROW);

        this.height = MARGIN.top + MARGIN.bottom + ROW * BARS;
        this.x = d3.scaleLinear().range([MARGIN.left, WIDTH - MARGIN.right]);
        this.svg = d3.select(canvas).append('svg')
            .attr('viewBox', `0 0 ${WIDTH} ${this.height}`)
            .attr('role', 'img')
            .attr('aria-label', 'Cumulative US plug-in vehicle sales by model');
        this.year = this.svg.append('text').attr('class', 'race-year')
            .attr('x', WIDTH - 6).attr('y', this.height - 14).attr('text-anchor', 'end')
            .style('font-size', `${this.layout.yearSize}px`);
        this.layer = this.svg.append('g');

        this.button = document.getElementById('race-play');
        this.touched = false; // once the visitor takes control, never auto-start
        this.button.addEventListener('click', () => {
            this.touched = true;
            if (this.timer) this.pause();
            else this.play();
        });
        this.buildYearButtons();
        this.render(0);

        // start the first time the chart scrolls into view
        if (!reduceMotion() && 'IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    observer.disconnect();
                    if (!this.touched) this.play();
                }
            }, { threshold: 0.35 });
            observer.observe(document.getElementById('race-canvas'));
        }
    }

    buildYearButtons() {
        const holder = document.getElementById('race-years');
        this.yearButtons = this.frames.map((frame, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'chip';
            button.textContent = frame.year;
            button.addEventListener('click', () => {
                this.touched = true;
                this.pause();
                this.index = i;
                this.render(600);
            });
            holder.append(button);
            return button;
        });
    }

    play() {
        if (this.index >= this.frames.length - 1) {
            this.index = 0;
            this.render(0);
        }
        this.setPlaying(true);
        this.timer = setInterval(() => {
            this.index += 1;
            this.render(STEP_MS);
            if (this.index >= this.frames.length - 1) this.pause();
        }, STEP_MS);
    }

    pause() {
        clearInterval(this.timer);
        this.timer = null;
        this.setPlaying(false);
    }

    setPlaying(playing) {
        this.button.classList.toggle('is-playing', playing);
        const atEnd = this.index >= this.frames.length - 1;
        this.button.querySelector('.play-text').textContent = playing ? 'Pause' : (atEnd ? 'Replay' : 'Play');
    }

    render(ms) {
        const { row: ROW, bars: BARS, margin: MARGIN } = this.layout;
        const frame = this.frames[this.index];
        const bars = frame.bars.slice(0, BARS);
        const time = duration(ms);
        const ease = d3.easeLinear;
        this.x.domain([0, bars[0].value]);
        const yOf = (i) => MARGIN.top + i * ROW;
        const widthOf = (bar) => Math.max(2, this.x(bar.value) - MARGIN.left);

        const rows = this.layer.selectAll('g.race-row').data(bars, (bar) => bar.name);

        rows.exit()
            .transition().duration(time).ease(ease)
            .attr('transform', `translate(0,${this.height})`)
            .style('opacity', 0)
            .remove();

        const entered = rows.enter().append('g')
            .attr('class', 'race-row')
            .attr('transform', `translate(0,${this.height})`)
            .style('opacity', 0);
        entered.append('rect')
            .attr('x', MARGIN.left).attr('height', ROW - 10).attr('rx', 4)
            .attr('width', 2)
            .attr('fill', (bar) => this.color(brandOf(bar.name)));
        entered.append('text').attr('class', 'race-name')
            .attr('x', MARGIN.left - 10).attr('y', (ROW - 10) / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
            .text((bar) => bar.name);
        entered.append('text').attr('class', 'race-value')
            .attr('y', (ROW - 10) / 2).attr('dy', '0.35em')
            .attr('x', MARGIN.left + 8)
            .each(function remember() { this.__shown = 0; });

        const all = entered.merge(rows);
        all.transition().duration(time).ease(ease)
            .attr('transform', (bar, i) => `translate(0,${yOf(i)})`)
            .style('opacity', 1);
        all.select('rect').transition().duration(time).ease(ease).attr('width', widthOf);
        all.select('.race-value').transition().duration(time).ease(ease)
            .attr('x', (bar) => MARGIN.left + widthOf(bar) + 8)
            .tween('text', function count(bar) {
                const interpolate = d3.interpolateNumber(this.__shown || 0, bar.value);
                this.__shown = bar.value;
                return (t) => { this.textContent = formatValue(interpolate(t), 'total'); };
            });

        this.year.text(frame.year);
        this.yearButtons.forEach((button, i) => {
            button.classList.toggle('is-active', i === this.index);
            button.setAttribute('aria-pressed', String(i === this.index));
        });
        this.setPlaying(Boolean(this.timer));
    }
}

export default BarRace;
