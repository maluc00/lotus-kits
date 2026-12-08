/**
 * ============================================================================
 * Sistema Lótus - Catálogo de Insumos: Estado, Filtros, Busca NFD & Paginação
 * ============================================================================
 */

var catalogFilterState = {
    search: '',
    category: 'Todas',
    supplier: 'Todos',
    sortBy: 'nome-asc',
    sortField: 'nome',
    sortDir: 'asc',
    pageSize: typeof getLotusUiPref === 'function' ? (Number(getLotusUiPref('catalog_page_size', 25)) || 25) : 25,
    currentPage: 1
};
var catalogLastFilteredIds = [];
var selectedCatalogIds = new Set();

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
    const sup = catalogFilterState.supplier || 'Todos';

    let filtered = appState.itens.filter(item => {
        if (term) {
            const matchNome = normalizeSearch(item.nome).includes(term);
            const matchCat = normalizeSearch(item.categoria).includes(term);
            const matchMarca = normalizeSearch(item.marca || '').includes(term);
            const matchUn = normalizeSearch(item.unidade).includes(term);
            if (!matchNome && !matchCat && !matchMarca && !matchUn) return false;
        }
        if (sup !== 'Todos' && String(item.marca || '').trim() !== sup) return false;
        if (cat === 'ESTOQUE_BAIXO') {
            return typeof isLowStock === 'function' ? isLowStock(item) : (Number(item.estoque_minimo ?? 5) > 0 && Number(item.estoque_atual ?? 0) <= Number(item.estoque_minimo ?? 5));
        }
        if (cat === 'VENDAVEL_AVULSO') return Boolean(item.vendavel_avulso);
        if (cat === 'SEM_USO_KITS') return getItemUsageCount(item.id) === 0;
        return cat === 'Todas' || item.categoria === cat;
    });

    const field = catalogFilterState.sortField || 'nome';
    const dir = catalogFilterState.sortDir === 'desc' ? -1 : 1;
    filtered.sort((a, b) => {
        if (field === 'categoria') return dir * (a.categoria || '').localeCompare(b.categoria || '');
        if (field === 'marca') return dir * (a.marca || '').localeCompare(b.marca || '');
        if (field === 'custo') return dir * ((Number(a.custo) || 0) - (Number(b.custo) || 0));
        if (field === 'estoque') return dir * ((Number(a.estoque_atual) || 0) - (Number(b.estoque_atual) || 0));
        if (field === 'minimo') return dir * ((Number(a.estoque_minimo ?? 5) || 0) - (Number(b.estoque_minimo ?? 5) || 0));
        if (field === 'valor') {
            const va = (Number(a.custo) || 0) * Math.max(0, Number(a.estoque_atual) || 0);
            const vb = (Number(b.custo) || 0) * Math.max(0, Number(b.estoque_atual) || 0);
            return dir * (va - vb);
        }
        return dir * (a.nome || '').localeCompare(b.nome || '');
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
    const lowCount = appState.itens.filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5))).length;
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
    const raw = String(val || 'nome-asc');
    const [f, d] = raw.split('-');
    catalogFilterState.sortBy = raw;
    catalogFilterState.sortField = f || 'nome';
    catalogFilterState.sortDir = d === 'desc' ? 'desc' : 'asc';
    catalogFilterState.currentPage = 1;
    if (typeof renderItensList === 'function') renderItensList();
}

function toggleCatalogSort(field) {
    if (!field) return;
    if (catalogFilterState.sortField === field) {
        catalogFilterState.sortDir = catalogFilterState.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
        catalogFilterState.sortField = field;
        catalogFilterState.sortDir = (field === 'nome' || field === 'categoria' || field === 'marca') ? 'asc' : 'desc';
    }
    catalogFilterState.sortBy = `${catalogFilterState.sortField}-${catalogFilterState.sortDir}`;
    catalogFilterState.currentPage = 1;
    if (typeof renderItensList === 'function') renderItensList();
}

function setCatalogSupplierFilter(val) {
    catalogFilterState.supplier = String(val || 'Todos');
    catalogFilterState.currentPage = 1;
    if (typeof renderItensList === 'function') renderItensList();
}

function setCatalogPageSize(size) {
    const parsed = Number(size);
    catalogFilterState.pageSize = [10, 25, 50, 100].includes(parsed) ? parsed : 25;
    catalogFilterState.currentPage = 1;
    if (typeof setLotusUiPref === 'function') setLotusUiPref('catalog_page_size', catalogFilterState.pageSize);
    if (typeof renderItensList === 'function') renderItensList();
}

var handleCatalogSearchDebounced = typeof lotusDebounce === 'function'
    ? lotusDebounce(setCatalogSearch, 150)
    : setCatalogSearch;

function toggleCatalogItemSelection(id) {
    if (!id) return;
    if (selectedCatalogIds.has(id)) selectedCatalogIds.delete(id);
    else selectedCatalogIds.add(id);
    if (typeof renderItensList === 'function') renderItensList();
}

function toggleCatalogPageSelection(ids = [], checked = false) {
    (ids || []).forEach(id => {
        if (checked) selectedCatalogIds.add(id);
        else selectedCatalogIds.delete(id);
    });
    if (typeof renderItensList === 'function') renderItensList();
}

function clearCatalogSelection() {
    selectedCatalogIds.clear();
    if (typeof renderItensList === 'function') renderItensList();
}

function applyBatchCategoryToSelected(novaCategoria) {
    const cat = String(novaCategoria || '').trim();
    if (!cat || selectedCatalogIds.size === 0) return 0;
    let count = 0;
    (appState.itens || []).forEach(item => {
        if (selectedCatalogIds.has(item.id)) {
            item.categoria = cat;
            count++;
        }
    });
    selectedCatalogIds.clear();
    if (count > 0) {
        saveState(true);
        if (typeof renderItensList === 'function') renderItensList();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    }
    return count;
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

function _pushStockAdjustmentAudit(item, anterior, novo, motivo) {
    if (!Array.isArray(appState.historico_baixas)) appState.historico_baixas = [];
    const delta = Number((novo - anterior).toFixed(2));
    const unit = item.unidade || 'un';
    const reg = {
        id: generateId('aj'),
        data: new Date().toISOString(),
        tipo: 'ajuste_estoque',
        item_id: item.id,
        nome_item: item.nome,
        unidade: unit,
        quantidade: Math.abs(delta),
        delta,
        saldo_anterior: anterior,
        saldo_novo: novo,
        motivo: String(motivo || 'Ajuste de estoque').trim(),
        descricao: `Ajuste de saldo: ${item.nome} (${formatQty(anterior, unit)} -> ${formatQty(novo, unit)} ${unit})`,
        itens: [{ item_id: item.id, nome: item.nome, unidade: unit, quantidade: Math.abs(delta) }]
    };
    appState.historico_baixas.unshift(reg);
    return reg;
}

function recordManualStockAdjustment(itemId, novoSaldo, motivo) {
    const cleanMotivo = String(motivo || '').trim();
    if (!cleanMotivo) throw new Error('Informe o motivo do ajuste de saldo.');
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) throw new Error('Insumo não encontrado.');
    const anterior = Math.max(0, Number(item.estoque_atual) || 0);
    const novo = Math.max(0, Number((Number(novoSaldo) || 0).toFixed(2)));
    if (Math.abs(novo - anterior) < 0.001) return null;
    item.estoque_atual = novo;
    clearPendingStockForItem(itemId);
    const reg = _pushStockAdjustmentAudit(item, anterior, novo, cleanMotivo);
    saveState(true);
    if (typeof renderItensList === 'function') renderItensList();
    if (typeof renderKitsCards === 'function') renderKitsCards();
    return reg;
}

function applyPendingStockAdjustments() {
    const changes = getPendingStockChangesList();
    let count = 0;
    changes.forEach(ch => {
        const item = (appState.itens || []).find(i => i.id === ch.id);
        if (item) {
            item.estoque_atual = ch.novo;
            _pushStockAdjustmentAudit(item, ch.atual, ch.novo, 'Ajuste rápido em lote (+/-)');
            count++;
        }
    });
    pendingStockAdjustments = {};
    if (count > 0) {
        saveState(true);
        if (typeof renderItensList === 'function') renderItensList();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    }
    return count;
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

function handleCatalogSearch(val) { return setCatalogSearch(val); }
function handleCategoryFilter(val) { return setCatalogCategory(val); }
function handleCatalogSort(val) { return setCatalogSort(val); }
function handlePageSizeChange(val) { return setCatalogPageSize(val); }

/**
 * Gera a Lista de Compras com todos os insumos em estoque crítico ou zerado
 */
function getCriticalShoppingList() {
    const itens = (appState.itens || [])
        .filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5)))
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



