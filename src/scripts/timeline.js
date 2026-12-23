import { nextYearIndex } from './metrics.js';
import { reduceMotion } from './motion.js';

const STEP_MS = 950;

// Year slider with play / pause. The store's `playing` flag drives the timer.
class Timeline {
    constructor(store, data) {
        this.store = store;
        this.years = data.years;
        this.slider = document.getElementById('year-slider');
        this.button = document.getElementById('play-button');
        this.label = document.getElementById('year-label');
        this.timer = null;

        this.slider.min = 0;
        this.slider.max = this.years.length - 1;
        document.getElementById('year-first').textContent = this.years[0];
        document.getElementById('year-last').textContent = this.years[this.years.length - 1];

        this.slider.addEventListener('input', () => {
            store.set({ yearIndex: Number(this.slider.value), playing: false });
        });
        this.button.addEventListener('click', () => this.toggle());

        store.subscribe((state, changed) => {
            if (changed.includes('yearIndex')) this.render();
            if (changed.includes('playing')) this.syncTimer();
        });
        this.render();
        this.syncTimer();
    }

    toggle() {
        const { playing, yearIndex } = this.store.get();
        if (playing) {
            this.store.set({ playing: false });
            return;
        }
        // pressing play at the end starts the story over
        const atEnd = nextYearIndex(yearIndex, this.years.length) === null;
        this.store.set({ yearIndex: atEnd ? 0 : yearIndex, playing: true });
    }

    syncTimer() {
        const { playing } = this.store.get();
        clearInterval(this.timer);
        this.timer = null;
        if (playing) {
            this.timer = setInterval(() => {
                const next = nextYearIndex(this.store.get().yearIndex, this.years.length);
                if (next === null) this.store.set({ playing: false });
                else this.store.set({ yearIndex: next, playing: nextYearIndex(next, this.years.length) !== null });
            }, STEP_MS);
        }
        this.button.classList.toggle('is-playing', playing);
        this.button.setAttribute('aria-label', playing ? 'Pause timeline' : 'Play timeline');
    }

    render() {
        const { yearIndex } = this.store.get();
        const year = this.years[yearIndex];
        this.slider.value = yearIndex;
        this.slider.setAttribute('aria-valuetext', String(year));
        this.slider.style.setProperty('--fill', `${(yearIndex / (this.years.length - 1)) * 100}%`);
        this.label.textContent = year;
    }

    // First visit: play the whole story once.
    autoplay() {
        if (reduceMotion()) return;
        this.store.set({ yearIndex: 0, playing: true });
    }
}

export default Timeline;
