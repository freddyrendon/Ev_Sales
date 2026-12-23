// One shared state object for the page; every view subscribes to it.
export function createStore(initial) {
    let state = { ...initial };
    const listeners = [];
    return {
        get: () => state,
        set(patch) {
            const changed = Object.keys(patch).filter((key) => state[key] !== patch[key]);
            if (changed.length === 0) return;
            state = { ...state, ...patch };
            listeners.forEach((listener) => listener(state, changed));
        },
        subscribe(listener) {
            listeners.push(listener);
        },
    };
}
