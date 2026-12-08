/**
 * ============================================================================
 * Sistema Lótus - Catálogo de Insumos: Estado, Filtros, Busca NFD & Paginação
 * ============================================================================
 */

var catalogFilterState = {
    search: '',
    category: 'Todas',
    sortBy: 'nome-asc',
    pageSize: 10,
    currentPage: 1
};

/**
 * Retorna em quantos kits salvos este insumo está presente no snapshot BOM
 */
function getItemUsageCount(itemId) {
    return appState.kits.reduce((count, kit) => {
        const used = (kit.itens_snapshot || []).some(s => s.item_id === itemId);
        return count + (used ? 1 : 0);
    }, 0);
}

/**
 * Filtra e ordena insumos com busca inteligente as-you-type e normalização NFD
 */
function getFilteredAndSortedItens() {
    const term = normalizeSearch(catalogFilterState.search);
    const cat = catalogFilterState.category;

    let filtered = appState.itens.filter(item => {
        if (term) {
            const matchNome = normalizeSearch(item.nome).includes(term);
            const matchCat = normalizeSearch(item.categoria).includes(term);
            const matchMarca = normalizeSearch(item.marca || '').includes(term);
            const matchUn = normalizeSearch(item.unidade).includes(term);
            if (!matchNome && !matchCat && !matchMarca && !matchUn) return false;
        }

        if (cat === 'ESTOQUE_BAIXO') {
            return Number(item.estoque_atual ?? 0) <= Number(item.estoque_minimo ?? 5);
        }
        if (cat === 'VENDAVEL_AVULSO') {
            return Boolean(item.vendavel_avulso);
        }
        return cat === 'Todas' || item.categoria === cat;
    });

    const sort = catalogFilterState.sortBy;
    filtered.sort((a, b) => {
        if (sort === 'nome-asc') return (a.nome || '').localeCompare(b.nome || '');
        if (sort === 'nome-desc') return (b.nome || '').localeCompare(a.nome || '');
        if (sort === 'custo-asc') return (Number(a.custo) || 0) - (Number(b.custo) || 0);
        if (sort === 'custo-desc') return (Number(b.custo) || 0) - (Number(a.custo) || 0);
        if (sort === 'estoque-asc') return (Number(a.estoque_atual) || 0) - (Number(b.estoque_atual) || 0);
        if (sort === 'estoque-desc') return (Number(b.estoque_atual) || 0) - (Number(a.estoque_atual) || 0);
        return 0;
    });

    return filtered;
}

/**
 * Retorna corte paginado para a tabela de insumos
 */
function getCatalogPagination(filteredItems = []) {
    const totalItems = filteredItems.length;
    const pageSize = Math.max(1, Number(catalogFilterState.pageSize) || 10);
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    if (catalogFilterState.currentPage > totalPages) {
        catalogFilterState.currentPage = totalPages;
    }
    if (catalogFilterState.currentPage < 1) {
        catalogFilterState.currentPage = 1;
    }

    const startIdx = (catalogFilterState.currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, totalItems);
    const pagedItems = filteredItems.slice(startIdx, endIdx);

    return {
        totalItems,
        pageSize,
        totalPages,
        currentPage: catalogFilterState.currentPage,
        startIdx,
        endIdx,
        pagedItems
    };
}

function setCatalogSearch(val) {
    catalogFilterState.search = String(val || '');
    catalogFilterState.currentPage = 1;
    if (typeof renderItensList === 'function') renderItensList();
}

function setCatalogCategory(val) {
    catalogFilterState.category = String(val || 'Todas');
    catalogFilterState.currentPage = 1;
    if (typeof syncCriticalStockButtonUI === 'function') syncCriticalStockButtonUI();
    if (typeof renderItensList === 'function') renderItensList();
}

function toggleCatalogCriticalStockFilter() {
    if (catalogFilterState.category === 'ESTOQUE_BAIXO') {
        catalogFilterState.category = 'Todas';
    } else {
        catalogFilterState.category = 'ESTOQUE_BAIXO';
    }
    const catSelect = document.getElementById('catalog-category-filter');
    if (catSelect && catalogFilterState.category !== 'ESTOQUE_BAIXO') {
        catSelect.value = catalogFilterState.category;
    }
    syncCriticalStockButtonUI();
    setCatalogPage(1);
}

function syncCriticalStockButtonUI() {
    const btn = document.getElementById('btn-toggle-critical-stock');
    const label = document.getElementById('label-critical-stock-count');
    const lowCount = appState.itens.filter(i => Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5)).length;
    if (label) {
        label.textContent = `Crítico (${lowCount})`;
    }
    if (btn) {
        if (catalogFilterState.category === 'ESTOQUE_BAIXO') {
            btn.className = 'btn-press px-3 py-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/50 text-xs font-bold flex items-center gap-1.5 shadow-sm transition';
        } else {
            btn.className = `lotus-btn-secondary ${lowCount > 0 ? 'text-amber-500 hover:border-amber-500/50' : 'text-slate-400 opacity-75'}`;
        }
    }

    const shopBtn = document.getElementById('btn-open-shopping-list');
    const shopLabel = document.getElementById('label-shopping-list-btn');
    if (shopLabel) shopLabel.textContent = lowCount > 0 ? `Lista de Compras (${lowCount})` : 'Lista de Compras';
    if (shopBtn) {
        shopBtn.className = lowCount > 0
            ? 'btn-press px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-500/20 transition shadow-sm whitespace-nowrap shrink-0'
            : 'lotus-btn-secondary';
    }
}

function setCatalogSort(val) {
    catalogFilterState.sortBy = String(val || 'nome-asc');
    if (typeof renderItensList === 'function') renderItensList();
}

function setCatalogPageSize(size) {
    catalogFilterState.pageSize = Math.max(5, Number(size) || 10);
    catalogFilterState.currentPage = 1;
    if (typeof renderItensList === 'function') renderItensList();
}

function setCatalogPage(page) {
    catalogFilterState.currentPage = page;
    if (typeof renderItensList === 'function') renderItensList();
}

var pendingStockAdjustments = {};

function getPendingStockDelta(id) {
    return Number(pendingStockAdjustments[id] || 0);
}

function clearPendingStockForItem(id) {
    if (id && Object.prototype.hasOwnProperty.call(pendingStockAdjustments, id)) delete pendingStockAdjustments[id];
}

function getPendingStockChangesList() {
    const list = [];
    Object.keys(pendingStockAdjustments).forEach(id => {
        const item = (appState.itens || []).find(i => i.id === id);
        if (!item) { delete pendingStockAdjustments[id]; return; }
        const atual = Math.max(0, Number(item.estoque_atual) || 0);
        const rawDelta = Number(pendingStockAdjustments[id]) || 0;
        const novo = Math.max(0, Number((atual + rawDelta).toFixed(2)));
        const delta = Number((novo - atual).toFixed(2));
        if (Math.abs(delta) < 0.001) { delete pendingStockAdjustments[id]; return; }
        list.push({ id: item.id, nome: item.nome, unidade: item.unidade || 'un', atual, novo, delta });
    });
    return list;
}

function hasPendingStockAdjustments() {
    return getPendingStockChangesList().length > 0;
}

function quickStepItemStock(id, delta) {
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    const item = appState.itens.find(i => i.id === id);
    if (!item) return;
    const base = Math.max(0, Number(item.estoque_atual) || 0);
    const currentDraft = getPendingStockDelta(id);
    const nextProposed = Math.max(0, Number((base + currentDraft + delta).toFixed(2)));
    const effectiveDelta = Number((nextProposed - base).toFixed(2));
    if (Math.abs(effectiveDelta) < 0.001) delete pendingStockAdjustments[id];
    else pendingStockAdjustments[id] = effectiveDelta;
    if (typeof renderItensList === 'function') renderItensList();
}

function discardPendingStockAdjustments(silent = false) {
    pendingStockAdjustments = {};
    if (typeof renderItensList === 'function') renderItensList();
    if (!silent) showToast('Ajustes de estoque pendentes descartados.', 'info');
}

function applyPendingStockAdjustments() {
    const changes = getPendingStockChangesList();
    let count = 0;
    changes.forEach(ch => {
        const item = (appState.itens || []).find(i => i.id === ch.id);
        if (item) { item.estoque_atual = ch.novo; count++; }
    });
    pendingStockAdjustments = {};
    if (count > 0) {
        saveState(true);
        if (typeof renderItensList === 'function') renderItensList();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    }
    return count;
}

function executeConfirmPendingStockAdjustments() {
    const count = applyPendingStockAdjustments();
    if (typeof closePromptModal === 'function') closePromptModal(true);
    if (count > 0) showToast(`${count} ajuste(s) de estoque confirmado(s) e salvo(s)!`);
}

function executeDiscardPendingStockAdjustments() {
    discardPendingStockAdjustments(false);
    if (typeof closePromptModal === 'function') closePromptModal(false);
}

function confirmPendingStockAdjustmentsModal() {
    const changes = getPendingStockChangesList();
    if (changes.length === 0) return false;
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return false;

    const rowsHtml = changes.map(ch => {
        const sign = ch.delta > 0 ? '+' : '';
        const cls = ch.delta > 0 ? 'text-emerald-500' : 'text-rose-500';
        return `<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <span class="font-semibold truncate">${escapeHtml(ch.nome)}</span>
            <span class="shrink-0 whitespace-nowrap">${formatQty(ch.atual, ch.unidade)} &rarr; <strong>${formatQty(ch.novo, ch.unidade)} ${escapeHtml(ch.unidade)}</strong> <span class="font-bold ${cls}">(${sign}${formatQty(ch.delta, ch.unidade)})</span></span>
        </div>`;
    }).join('');

    container.classList.remove('max-w-md', 'max-w-xl', 'max-w-2xl');
    container.classList.add('max-w-lg');
    container.innerHTML = `
        <div class="space-y-4">
            <div>
                <h4 class="font-bold text-base">Deseja alterar esses dados?</h4>
                <p class="text-xs text-slate-400 mt-0.5">Revise os ${changes.length} item(ns) ajustado(s) antes de gravar definitivamente no estoque.</p>
            </div>
            <div class="max-h-64 overflow-y-auto space-y-2 pr-1">${rowsHtml}</div>
            <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-ghost">Continuar Editando</button>
                <button type="button" onclick="executeDiscardPendingStockAdjustments()" class="lotus-btn-secondary text-rose-500">Descartar Tudo</button>
                <button type="button" onclick="executeConfirmPendingStockAdjustments()" class="lotus-btn-primary">Confirmar Alterações</button>
            </div>
        </div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
    return true;
}

function duplicateCatalogItem(id) {
    const orig = appState.itens.find(i => i.id === id);
    if (!orig) return;
    const copy = { ...JSON.parse(JSON.stringify(orig)), id: generateId('item'), nome: `${orig.nome} (Variação)`, foto_id: null };
    appState.itens.unshift(copy);
    saveState(true);
    if (typeof renderItensList === 'function') renderItensList();
    if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
    showToast(`Insumo "${orig.nome}" duplicado!`, 'info');
}

function exportItensCSV() {
    if (appState.itens.length === 0) { showToast('Nenhum insumo cadastrado para exportar.', 'error'); return; }
    const headers = ['ID', 'Nome', 'Categoria', 'Unidade', 'Custo Unitário (R$)', 'Vendável Avulso', 'Preço Venda (R$)', 'Estoque Atual', 'Estoque Mínimo', 'Valor Total Estoque (R$)', 'Uso em Kits'];
    const rows = appState.itens.map(i => [
        `"${i.id}"`, `"${(i.nome || '').replace(/"/g, '""')}"`, `"${i.categoria || 'Outro'}"`, `"${i.unidade || 'un'}"`,
        Number(i.custo || 0).toFixed(2).replace('.', ','), i.vendavel_avulso ? 'Sim' : 'Não', Number(i.preco_venda || 0).toFixed(2).replace('.', ','),
        Number(i.estoque_atual || 0), Number(i.estoque_minimo || 5),
        (Number(i.custo || 0) * Number(i.estoque_atual || 0)).toFixed(2).replace('.', ','), getItemUsageCount(i.id)
    ].join(';'));
    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const filename = `lotus_insumos_${new Date().toISOString().slice(0, 10)}.csv`;
    if (typeof saveOrShareTextFile === 'function') {
        saveOrShareTextFile({ filename, content: csvContent, mimeType: 'text/csv;charset=utf-8;', title: 'Catálogo de Insumos Lótus' });
    }
    showToast('Planilha de insumos exportada (.CSV)!', 'success');
}

function exportCatalogCSV() { return exportItensCSV(); }
function handleCatalogSearch(val) { return setCatalogSearch(val); }
function handleCategoryFilter(val) { return setCatalogCategory(val); }
function handleCatalogSort(val) { return setCatalogSort(val); }
function handlePageSizeChange(val) { return setCatalogPageSize(val); }

/**
 * Gera a Lista de Compras com todos os insumos em estoque crítico ou zerado
 */
function getCriticalShoppingList() {
    const itens = (appState.itens || [])
        .filter(i => Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5))
        .map(i => {
            const estAtual = Math.max(0, Number(i.estoque_atual) || 0);
            const estMin = Math.max(0, Number(i.estoque_minimo ?? 5));
            const falta = Math.max(1, Number(((estMin * 2) - estAtual).toFixed(2)));
            const custo = Math.max(0, Number(i.custo) || 0);
            return {
                item_id: i.id,
                nome: i.nome,
                categoria: i.categoria || 'Outro',
                unidade: i.unidade || 'un',
                estoque_atual: estAtual,
                estoque_minimo: estMin,
                falta,
                custo_unit: custo,
                custo_estimado: Number((falta * custo).toFixed(2))
            };
        });
    const totalCusto = itens.reduce((acc, it) => acc + it.custo_estimado, 0);
    return { items: itens, totalCusto: Number(totalCusto.toFixed(2)) };
}

function generateShoppingListWhatsAppText(itemsList = null, titulo = 'LISTA DE COMPRAS (ESTOQUE CRÍTICO)') {
    const list = Array.isArray(itemsList) ? itemsList : getCriticalShoppingList().items;
    if (!list || list.length === 0) return null;
    let total = 0;
    let text = `🌸 *LÓTUS — ${titulo}*\n`;
    text += `📅 ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}\n\n`;
    list.forEach(it => {
        const qtd = Number(it.falta || it.quantidade || 1);
        const sub = Number(it.custo_estimado || it.custo_falta || (qtd * (it.custo_unit || 0)));
        total += sub;
        text += `• *${it.nome}*: repor ${formatQty(qtd, it.unidade)} ${it.unidade || 'un'} (Est.: ${formatCurrency(sub)})\n`;
    });
    text += `\n💰 *Total Estimado:* ${formatCurrency(total)}`;
    return text;
}

function dispatchShoppingListWhatsApp(customItems = null, titulo = 'LISTA DE COMPRAS (ESTOQUE CRÍTICO)') {
    const text = generateShoppingListWhatsAppText(customItems, titulo);
    if (!text) {
        showToast('Todos os insumos estão abastecidos! Nenhum item crítico para enviar.', 'info');
        return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    showToast('Lista de compras pronta no WhatsApp!', 'info');
}

function openNovaCompraFromShoppingList() {
    const { items } = getCriticalShoppingList();
    if (typeof closePromptModal === 'function') closePromptModal(null);
    if (items.length === 0) {
        showToast('Nenhum insumo em alerta crítico para repor.', 'info');
        return;
    }
    if (typeof openNovaCompraModal === 'function') {
        openNovaCompraModal(items.map(i => ({ item_id: i.item_id, quantidade: i.falta, custo_unitario: i.custo_unit })));
    }
}

function openShoppingListModal() {
    const { items, totalCusto } = getCriticalShoppingList();
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const listHtml = items.length === 0
        ? `<div class="py-8 text-center space-y-2"><i data-lucide="check-circle-2" class="w-10 h-10 text-emerald-500 mx-auto"></i><p class="text-sm font-bold text-emerald-500">Estoque 100% saudável!</p><p class="text-xs text-slate-400">Nenhum insumo está abaixo ou no limite do estoque mínimo.</p></div>`
        : items.map(it => `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0 flex-1">
                    <span class="font-bold text-slate-800 dark:text-slate-100 block truncate">${escapeHtml(it.nome)}</span>
                    <span class="text-[11px] text-slate-400">Atual: <strong class="text-amber-500">${formatQty(it.estoque_atual, it.unidade)}</strong> • Mín: ${formatQty(it.estoque_minimo, it.unidade)} ${escapeHtml(it.unidade)}</span>
                </div>
                <div class="text-right shrink-0">
                    <span class="block font-bold text-lotus-accent">Repor ${formatQty(it.falta, it.unidade)} ${escapeHtml(it.unidade)}</span>
                    <span class="text-[11px] text-slate-400">${formatCurrency(it.custo_estimado)}</span>
                </div>
            </div>`).join('');

    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-2xl');
    container.classList.add('max-w-xl');
    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-start justify-between gap-3">
                <div>
                    <h4 class="font-bold text-base flex items-center gap-2"><i data-lucide="shopping-cart" class="w-5 h-5 text-lotus-accent"></i> Lista de Compras (Faltantes)</h4>
                    <p class="text-xs text-slate-400 mt-0.5">${items.length} insumo(s) em alerta crítico • Investimento est.: <strong class="text-slate-800 dark:text-white">${formatCurrency(totalCusto)}</strong></p>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="p-1.5 rounded-lg text-slate-400 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="max-h-72 overflow-y-auto space-y-2 pr-1">${listHtml}</div>
            <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Fechar</button>
                ${items.length > 0 ? `
                    <button type="button" onclick="dispatchShoppingListWhatsApp()" class="lotus-btn-secondary text-emerald-500"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WhatsApp</button>
                    <button type="button" onclick="openNovaCompraFromShoppingList()" class="lotus-btn-primary"><i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i> Lançar Compra</button>
                ` : ''}
            </div>
        </div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}


