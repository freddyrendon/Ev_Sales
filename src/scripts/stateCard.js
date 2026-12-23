// The hover card: what it says and where it sits. Pure functions, no DOM.

const escapeHtml = (text) => String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatNumber = (n) => Number(n).toLocaleString('en-US');

const formatDate = (iso) => {
    const [year, month] = String(iso).split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[Number(month) - 1] ? `${names[Number(month) - 1]} ${year}` : String(iso);
};

export function cardHtml(name, entry, totalsYear) {
    const title = `<h3 class="card-state">${escapeHtml(name)}</h3>`;
    if (!entry) return `${title}<p class="card-empty">No data</p>`;

    const total = entry.totalEvs == null ? '' : `
        <p class="card-total">
            <span class="card-total-number">${formatNumber(entry.totalEvs)}</span>
            <span class="card-total-label">plug-in EVs registered${totalsYear ? ` · ${escapeHtml(totalsYear)}` : ''}</span>
        </p>`;

    if (!entry.topModels || entry.topModels.length === 0) {
        return `${title}${total}<p class="card-empty">Model breakdown not published</p>`;
    }

    const max = entry.topModels[0].count || 1;
    const rows = entry.topModels.map((model, i) => `
        <li class="card-model">
            <span class="card-rank">${i + 1}</span>
            <span class="card-model-name">${escapeHtml(model.name)}</span>
            <span class="card-model-count">${formatNumber(model.count)}</span>
            <span class="card-bar"><span class="card-bar-fill" style="width: ${Math.round((model.count / max) * 100)}%"></span></span>
        </li>`).join('');

    const source = entry.modelsSource
        ? `<p class="card-source">${escapeHtml(entry.modelsSource)}${entry.modelsAsOf ? ` · ${escapeHtml(formatDate(entry.modelsAsOf))}` : ''}</p>`
        : '';

    return `${title}${total}<p class="card-heading">Most registered models</p><ol class="card-models">${rows}</ol>${source}`;
}

// Right of and below the cursor; flips to the other side near an edge.
export function cardPosition(cursor, card, viewport, gap = 16) {
    let left = cursor.x + gap;
    let top = cursor.y + gap;
    if (left + card.w > viewport.w) left = cursor.x - gap - card.w;
    if (top + card.h > viewport.h) top = cursor.y - gap - card.h;
    return { left: Math.max(0, left), top: Math.max(0, top) };
}
