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
            const matchUn = normalizeSearch(item.unidade).includes(term);
            if (!matchNome && !matchCat && !matchUn) return false;
        }

        if (cat === 'ESTOQUE_BAIXO') {
            return Number(item.estoque_atual ?? 0) <= Number(item.estoque_minimo ?? 5);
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
            btn.className = `btn-press px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 transition ${lowCount > 0 ? 'text-amber-500 hover:border-amber-500/50' : 'text-slate-400 opacity-60'}`;
        }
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

/**
 * Ajuste rápido de estoque (- / +) direto na linha da tabela
 */
function quickStepItemStock(id, delta) {
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    const item = appState.itens.find(i => i.id === id);
    if (!item) return;
    const current = Number(item.estoque_atual) || 0;
    item.estoque_atual = Math.max(0, Number((current + delta).toFixed(2)));
    saveState(true);
    if (typeof renderItensList === 'function') renderItensList();
    if (typeof renderKitsCards === 'function') renderKitsCards();
    if (typeof renderBatchPlanner === 'function') renderBatchPlanner();
}

/**
 * Duplica rapidamente um insumo no catálogo
 */
function duplicateCatalogItem(id) {
    const orig = appState.itens.find(i => i.id === id);
    if (!orig) return;
    const copy = {
        ...JSON.parse(JSON.stringify(orig)),
        id: generateId('item'),
        nome: `${orig.nome} (Variação)`
    };
    appState.itens.unshift(copy);
    saveState(true);
    if (typeof renderItensList === 'function') renderItensList();
    if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
    showToast(`Insumo "${orig.nome}" duplicado!`, 'info');
}

/**
 * Exporta o Catálogo de Insumos para planilha CSV (UTF-8 com BOM)
 */
function exportItensCSV() {
    if (appState.itens.length === 0) {
        showToast('Nenhum insumo cadastrado para exportar.', 'error');
        return;
    }
    const headers = ['ID', 'Nome', 'Categoria', 'Unidade', 'Custo Unitário (R$)', 'Estoque Atual', 'Estoque Mínimo', 'Valor Total Estoque (R$)', 'Uso em Kits'];
    const rows = appState.itens.map(i => {
        const usage = getItemUsageCount(i.id);
        const totalEst = (Number(i.custo || 0) * Number(i.estoque_atual || 0)).toFixed(2).replace('.', ',');
        const custoFmt = Number(i.custo || 0).toFixed(2).replace('.', ',');
        return [
            `"${i.id}"`,
            `"${(i.nome || '').replace(/"/g, '""')}"`,
            `"${i.categoria || 'Outro'}"`,
            `"${i.unidade || 'un'}"`,
            custoFmt,
            Number(i.estoque_atual || 0),
            Number(i.estoque_minimo || 5),
            totalEst,
            usage
        ].join(';');
    });
    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `lotus_insumos_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Planilha de insumos exportada (.CSV)!', 'success');
}

function exportCatalogCSV() { return exportItensCSV(); }
function handleCatalogSearch(val) { return setCatalogSearch(val); }
function handleCategoryFilter(val) { return setCatalogCategory(val); }
function handleCatalogSort(val) { return setCatalogSort(val); }
function handlePageSizeChange(val) { return setCatalogPageSize(val); }

