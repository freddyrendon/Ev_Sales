import data from '../data/state-evs.json';
import { createStore } from './scripts/store.js';
import { METRICS } from './scripts/metrics.js';
import Usmap from './scripts/usMap.js';
import Timeline from './scripts/timeline.js';
import Leaderboard from './scripts/leaderboard.js';
import Stats from './scripts/stats.js';
import DetailPanel from './scripts/detailPanel.js';
import BarRace from './scripts/barRace.js';

function setupMetricToggle(store) {
    const buttons = [...document.querySelectorAll('[data-metric]')];
    const sync = () => buttons.forEach((button) => {
        const active = button.dataset.metric === store.get().metric;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
    });
    buttons.forEach((button) => button.addEventListener('click', () => {
        if (METRICS.includes(button.dataset.metric)) store.set({ metric: button.dataset.metric });
    }));
    store.subscribe((state, changed) => changed.includes('metric') && sync());
    sync();
}

function setupStatePicker(store) {
    const picker = document.getElementById('state-picker');
    Object.keys(data.states).sort().forEach((name) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        picker.append(option);
    });
    picker.addEventListener('change', () => {
        if (picker.value) store.set({ selected: picker.value, playing: false });
    });
    store.subscribe((state, changed) => {
        if (changed.includes('selected')) picker.value = state.selected || '';
    });
}

function setupSourceLine() {
    const refreshed = new Date(`${data.generatedAt}T12:00:00`).toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
    });
    document.getElementById('refreshed').textContent = refreshed;
}

document.addEventListener('DOMContentLoaded', () => {
    const store = createStore({
        yearIndex: data.years.length - 1,
        metric: 'total',
        selected: null,
        hovered: null,
        playing: false,
    });

    new Usmap(store, data);
    new Leaderboard(store, data);
    new Stats(store, data);
    new DetailPanel(store, data);
    const timeline = new Timeline(store, data);
    new BarRace();
    setupMetricToggle(store);
    setupStatePicker(store);
    setupSourceLine();

    // let the states finish sweeping in, then play the decade once
    // unless the visitor has already started exploring
    let touched = false;
    const markTouched = () => { touched = true; };
    ['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, markTouched, { once: true }));
    setTimeout(() => {
        if (!touched) timeline.autoplay();
    }, 1400);
});
