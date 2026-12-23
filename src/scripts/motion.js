// Animation helpers. Everything collapses to "instant" for people who ask
// their system for reduced motion.
export const reduceMotion = () => Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
);

export const duration = (ms) => (reduceMotion() ? 0 : ms);

// Tween the number shown in an element from whatever it showed last.
export function countTo(element, target, format, ms = 700) {
    const from = typeof element.__shown === 'number' ? element.__shown : 0;
    element.__shown = target;
    if (element.__frame) cancelAnimationFrame(element.__frame);
    const length = duration(ms);
    if (!length || typeof target !== 'number' || !Number.isFinite(target)) {
        element.textContent = format(target);
        return;
    }
    const start = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - start) / length);
        const eased = 1 - (1 - t) ** 3;
        element.textContent = format(from + (target - from) * eased);
        if (t < 1) element.__frame = requestAnimationFrame(step);
    };
    element.__frame = requestAnimationFrame(step);
}
