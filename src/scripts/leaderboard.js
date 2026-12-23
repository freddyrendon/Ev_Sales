import { rankStates, formatValue } from './metrics.js';
import { duration } from './motion.js';

const TOP = 10;

// Ranked list beside the map. Rows are keyed by state so they can slide to
// their new position when the year or metric changes.
class Leaderboard {
    constructor(store, data) {
        this.store = store;
        this.data = data;
        this.list = document.getElementById('leaderboard');
        this.rows = new Map();
        store.subscribe((state, changed) => {
            if (changed.some((key) => ['yearIndex', 'metric', 'selected'].includes(key))) this.render();
            if (changed.includes('hovered') || changed.includes('selected')) this.highlight();
        });
        this.render();
    }

    createRow(name) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'lb-row';
        ['lb-rank', 'lb-name', 'lb-value', 'lb-bar'].forEach((className) => {
            const span = document.createElement('span');
            span.className = className;
            button.append(span);
        });
        button.querySelector('.lb-name').textContent = name;
        button.querySelector('.lb-bar').append(document.createElement('span'));
        button.addEventListener('mouseenter', () => this.store.set({ hovered: name }));
        button.addEventListener('mouseleave', () => this.store.set({ hovered: null }));
        button.addEventListener('focus', () => this.store.set({ hovered: name }));
        button.addEventListener('blur', () => this.store.set({ hovered: null }));
        button.addEventListener('click', () => this.store.set({ selected: name, playing: false }));
        item.append(button);
        item.dataset.name = name;
        return item;
    }

    render() {
        const { yearIndex, metric, selected } = this.store.get();
        const ranked = rankStates(this.data.states, yearIndex, metric).filter((row) => row.rank !== null);
        const shown = ranked.slice(0, TOP);
        const extra = selected && ranked.find((row) => row.name === selected && row.rank > TOP);
        if (extra) shown.push(extra);
        const max = shown.length ? shown[0].value : 1;

        // FLIP: remember where each row was, reorder, then slide from old to new
        const before = new Map();
        this.rows.forEach((item, name) => before.set(name, item.getBoundingClientRect().top));

        const keep = new Set(shown.map((row) => row.name));
        this.rows.forEach((item, name) => {
            if (!keep.has(name)) {
                item.remove();
                this.rows.delete(name);
            }
        });

        const focused = this.list.contains(document.activeElement) ? document.activeElement : null;
        shown.forEach((row, i) => {
            let item = this.rows.get(row.name);
            if (!item) {
                item = this.createRow(row.name);
                this.rows.set(row.name, item);
            }
            // only touch the DOM when the order really changed
            if (this.list.children[i] !== item) this.list.insertBefore(item, this.list.children[i] || null);
            item.classList.toggle('is-extra', row.rank > TOP);
            item.querySelector('.lb-rank').textContent = row.rank;
            item.querySelector('.lb-value').textContent = formatValue(row.value, metric);
            item.querySelector('.lb-bar span').style.width = `${Math.max(2, (row.value / max) * 100)}%`;
        });

        // moving a row drops keyboard focus from it; put it back
        if (focused && focused.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });

        const ms = duration(520);
        if (ms) {
            this.rows.forEach((item, name) => {
                const now = item.getBoundingClientRect().top;
                const was = before.has(name) ? before.get(name) : now + 24;
                if (was === now) return;
                item.style.transition = 'none';
                item.style.transform = `translateY(${was - now}px)`;
                item.style.opacity = before.has(name) ? '1' : '0';
                item.getBoundingClientRect(); // commit the start position before animating
                requestAnimationFrame(() => {
                    item.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity ${ms}ms ease`;
                    item.style.transform = '';
                    item.style.opacity = '1';
                });
            });
        }
        this.highlight();
    }

    highlight() {
        const { hovered, selected } = this.store.get();
        this.rows.forEach((item, name) => {
            item.classList.toggle('is-hovered', name === hovered);
            item.classList.toggle('is-selected', name === selected);
        });
    }
}

export default Leaderboard;
