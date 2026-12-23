// The hover card: what it says and where it sits. Pure functions, no DOM.
import { formatValue, METRIC_LABELS } from './metrics.js';

export const escapeHtml = (text) => String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// view: { year, metric, total, perCapita, rank, models? }
export function cardHtml(name, view) {
    const rank = view.rank ? `<span class="card-rank-badge">#${escapeHtml(view.rank)}</span>` : '';
    const title = `<h3 class="card-state">${escapeHtml(name)}${rank}</h3>`;
    if (view.total == null) return `${title}<p class="card-empty">No data</p>`;

    const figure = (metric, value, lead) => `
        <p class="card-total${lead ? ' is-lead' : ''}">
            <span class="card-total-number">${formatValue(value, metric)}</span>
            <span class="card-total-label">${METRIC_LABELS[metric]}${lead ? ` · ${escapeHtml(view.year)}` : ''}</span>
        </p>`;
    const order = view.metric === 'perCapita' ? ['perCapita', 'total'] : ['total', 'perCapita'];
    const figures = order
        .filter((metric) => view[metric] != null)
        .map((metric, i) => figure(metric, view[metric], i === 0))
        .join('');

    const hint = '<p class="card-hint">Click for details</p>';
    const models = (view.models || []).slice(0, 3);
    if (models.length === 0) {
        return `${title}${figures}<p class="card-empty">Model breakdown not published</p>${hint}`;
    }

    const max = models[0].count || 1;
    const rows = models.map((model, i) => `
        <li class="card-model">
            <span class="card-rank">${i + 1}</span>
            <span class="card-model-name">${escapeHtml(model.name)}</span>
            <span class="card-model-count">${formatValue(model.count, 'total')}</span>
            <span class="card-bar"><span class="card-bar-fill" style="width: ${Math.round((model.count / max) * 100)}%"></span></span>
        </li>`).join('');

    return `${title}${figures}<p class="card-heading">Most registered models</p><ol class="card-models">${rows}</ol>${hint}`;
}

// Right of and below the cursor; flips to the other side near an edge.
export function cardPosition(cursor, card, viewport, gap = 16) {
    let left = cursor.x + gap;
    let top = cursor.y + gap;
    if (left + card.w > viewport.w) left = cursor.x - gap - card.w;
    if (top + card.h > viewport.h) top = cursor.y - gap - card.h;
    return { left: Math.max(0, left), top: Math.max(0, top) };
}
