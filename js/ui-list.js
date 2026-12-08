/**
 * ============================================================================
 * Sistema Lótus - Fundações de Escala: Preferências UI, Paginador, Ordenação & Drawer
 * Arquivo: js/ui-list.js (< 250 linhas)
 * ============================================================================
 */

const LOTUS_UI_PREFS_KEY = 'lotus_ui_prefs';
let _lotusUiPrefsMemory = {};
let _lotusDrawerOnClose = null;

function getLotusUiPrefs() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(LOTUS_UI_PREFS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    _lotusUiPrefsMemory = parsed;
                    return { ...parsed };
                }
            }
        }
    } catch (_) {}
    return { ..._lotusUiPrefsMemory };
}

function getLotusUiPref(key, fallback = null) {
    if (!key) return fallback;
    const prefs = getLotusUiPrefs();
    return Object.prototype.hasOwnProperty.call(prefs, key) ? prefs[key] : fallback;
}

function setLotusUiPref(key, value) {
    if (!key) return null;
    const prefs = getLotusUiPrefs();
    prefs[key] = value;
    _lotusUiPrefsMemory = prefs;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(LOTUS_UI_PREFS_KEY, JSON.stringify(prefs));
        }
    } catch (_) {}
    return prefs[key];
}

function lotusDebounce(fn, delayMs = 150) {
    let timerId = null;
    const debounced = function (...args) {
        if (timerId !== null) clearTimeout(timerId);
        timerId = setTimeout(() => {
            timerId = null;
            fn.apply(this, args);
        }, delayMs);
    };
    debounced.cancel = function () {
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
    };
    return debounced;
}

function buildLotusPager({
    currentPage = 1,
    totalPages = 1,
    totalItems = 0,
    startIdx = 0,
    endIdx = 0,
    pageSize = 25,
    pageSizes = [25, 50, 100],
    itemLabel = 'itens',
    onPageChangeExpr = 'setPage',
    onPageSizeChangeExpr = 'setPageSize'
} = {}) {
    const safeTotal = Math.max(0, Number(totalItems) || 0);
    const safePages = Math.max(1, Number(totalPages) || 1);
    const safeCur = Math.min(safePages, Math.max(1, Number(currentPage) || 1));
    const safeSize = Math.max(1, Number(pageSize) || 25);
    const sizes = Array.isArray(pageSizes) && pageSizes.length > 0 ? pageSizes : [25, 50, 100];
    const fromNum = safeTotal === 0 ? 0 : Math.min(safeTotal, Math.max(1, Number(startIdx) + 1));
    const toNum = safeTotal === 0 ? 0 : Math.min(safeTotal, Math.max(fromNum, Number(endIdx) || 0));

    const prevDisabled = safeCur <= 1;
    const nextDisabled = safeCur >= safePages;
    const btnCls = (dis) => dis
        ? 'opacity-40 cursor-not-allowed px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold'
        : 'btn-press px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition';

    const sizeOptions = sizes.map(sz => `<option value="${sz}" ${safeSize === sz ? 'selected' : ''}>${sz}</option>`).join('');

    const firstLastHtml = safePages > 2;
    return `
        <div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 rounded-b-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div class="flex flex-wrap items-center gap-3">
                <span>Mostrando <strong>${fromNum}&ndash;${toNum}</strong> de <strong>${safeTotal}</strong> ${escapeHtml(itemLabel)}</span>
                <div class="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
                    <span class="text-[11px]">Por página:</span>
                    <select onchange="${onPageSizeChangeExpr}(this.value)" class="lotus-select" aria-label="Itens por página">${sizeOptions}</select>
                </div>
            </div>
            <div class="flex items-center gap-1.5">
                ${firstLastHtml ? `<button type="button" onclick="${onPageChangeExpr}(1)" ${prevDisabled ? 'disabled' : ''} class="${btnCls(prevDisabled)}" title="Primeira página" aria-label="Primeira página">&laquo;</button>` : ''}
                <button type="button" onclick="${onPageChangeExpr}(${safeCur - 1})" ${prevDisabled ? 'disabled' : ''} class="${btnCls(prevDisabled)}">Anterior</button>
                <span class="px-2 font-semibold text-slate-700 dark:text-slate-300">Página ${safeCur} de ${safePages}</span>
                <button type="button" onclick="${onPageChangeExpr}(${safeCur + 1})" ${nextDisabled ? 'disabled' : ''} class="${btnCls(nextDisabled)}">Próxima</button>
                ${firstLastHtml ? `<button type="button" onclick="${onPageChangeExpr}(${safePages})" ${nextDisabled ? 'disabled' : ''} class="${btnCls(nextDisabled)}" title="Última página" aria-label="Última página">&raquo;</button>` : ''}
            </div>
        </div>`;
}

function buildLotusSortHeader({
    label = '',
    field = '',
    activeField = '',
    activeDir = 'asc',
    onSortExpr = 'sortBy',
    align = 'left'
} = {}) {
    const isAct = field && field === activeField;
    const dir = isAct && activeDir === 'desc' ? 'desc' : 'asc';
    const ariaSort = isAct ? (dir === 'asc' ? 'ascending' : 'descending') : 'none';
    const iconName = isAct ? (dir === 'asc' ? 'arrow-up' : 'arrow-down') : 'arrow-up-down';
    const justifyCls = align === 'right' ? 'justify-end' : (align === 'center' ? 'justify-center' : 'justify-start');
    const thAlign = align === 'right' ? 'text-right' : (align === 'center' ? 'text-center' : 'text-left');

    return `<th scope="col" aria-sort="${ariaSort}" class="py-3 px-3 ${thAlign}"><button type="button" onclick="${onSortExpr}('${escapeHtml(field)}')" class="lotus-sort-btn ${justifyCls}${isAct ? ' is-active' : ''}"><span>${escapeHtml(label)}</span><i data-lucide="${iconName}" class="w-3 h-3 shrink-0"></i></button></th>`;
}

function isLotusDrawerOpen() {
    if (typeof document === 'undefined') return false;
    const bd = document.getElementById('lotus-drawer-backdrop');
    return Boolean(bd && !bd.classList.contains('hidden'));
}

function openLotusDrawer({
    title = '',
    subtitle = '',
    headerBadgesHtml = '',
    bodyHtml = '',
    footerHtml = '',
    onPrevExpr = null,
    onNextExpr = null,
    prevDisabled = false,
    nextDisabled = false,
    widthClass = 'sm:max-w-[540px]',
    onClose = null
} = {}) {
    if (typeof document === 'undefined') return false;
    const bd = document.getElementById('lotus-drawer-backdrop');
    if (!bd) return false;
    if (typeof closeAllLotusMenus === 'function') closeAllLotusMenus();

    _lotusDrawerOnClose = typeof onClose === 'function' ? onClose : null;
    const navHtml = (onPrevExpr || onNextExpr) ? `
        <div class="inline-flex items-center gap-1 shrink-0">
            <button type="button" ${onPrevExpr ? `onclick="${onPrevExpr}"` : ''} ${prevDisabled || !onPrevExpr ? 'disabled' : ''} class="btn-press p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent ${(prevDisabled || !onPrevExpr) ? 'opacity-40 cursor-not-allowed' : ''}" aria-label="Anterior" title="Anterior"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
            <button type="button" ${onNextExpr ? `onclick="${onNextExpr}"` : ''} ${nextDisabled || !onNextExpr ? 'disabled' : ''} class="btn-press p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent ${(nextDisabled || !onNextExpr) ? 'opacity-40 cursor-not-allowed' : ''}" aria-label="Próximo" title="Próximo"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
        </div>` : '';

    bd.innerHTML = `
        <div class="lotus-drawer-panel w-full ${widthClass} h-full flex flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl animate-drawer-in">
            <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <h3 id="lotus-drawer-title" class="font-bold text-base truncate text-slate-900 dark:text-white">${escapeHtml(title)}</h3>
                        ${headerBadgesHtml || ''}
                    </div>
                    ${subtitle ? `<p id="lotus-drawer-subtitle" class="text-xs text-slate-400 truncate">${escapeHtml(subtitle)}</p>` : '<p id="lotus-drawer-subtitle" class="hidden"></p>'}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${navHtml}
                    <button type="button" id="lotus-drawer-close-btn" onclick="closeLotusDrawer()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0" aria-label="Fechar painel"><i data-lucide="x" class="w-5 h-5"></i></button>
                </div>
            </div>
            <div id="lotus-drawer-body" class="flex-1 overflow-y-auto p-5 space-y-4"></div>
            <div id="lotus-drawer-footer" class="hidden"></div>
        </div>`;

    bd.classList.remove('hidden');
    bd.classList.add('flex');
    updateLotusDrawerBody(bodyHtml);
    updateLotusDrawerFooter(footerHtml);
    const closeBtn = document.getElementById('lotus-drawer-close-btn');
    if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
    return true;
}

function updateLotusDrawerBody(html) {
    if (typeof document === 'undefined') return false;
    const body = document.getElementById('lotus-drawer-body');
    if (!body) return false;
    body.innerHTML = html || '';
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
    return true;
}

function updateLotusDrawerFooter(html) {
    if (typeof document === 'undefined') return false;
    const footer = document.getElementById('lotus-drawer-footer');
    if (!footer) return false;
    footer.innerHTML = html || '';
    if (html) {
        footer.className = 'px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 shrink-0';
    } else {
        footer.className = 'hidden';
    }
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
    return true;
}

function closeLotusDrawer() {
    if (typeof document === 'undefined') return false;
    const bd = document.getElementById('lotus-drawer-backdrop');
    if (!bd) return false;
    bd.classList.add('hidden');
    bd.classList.remove('flex');
    bd.innerHTML = '';
    const cb = _lotusDrawerOnClose;
    _lotusDrawerOnClose = null;
    if (typeof cb === 'function') cb();
    return true;
}
