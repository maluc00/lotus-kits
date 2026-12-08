/**
 * ============================================================================
 * Sistema Lótus - Portfólio Comercial Unificado (Produtos Avulsos & Kits)
 * Arquivo: js/kits-ui.js (< 300 linhas)
 * ============================================================================
 */

const PORTFOLIO_VIEW_KEY = 'lotus_portfolio_view';
var portfolioTypeFilter = 'todos'; // 'todos' | 'kits' | 'avulsos'
var portfolioCategoryFilter = 'Todas';
var portfolioPage = 1;
var portfolioPageSize = typeof getLotusUiPref === 'function' ? (Number(getLotusUiPref('portfolio_page_size', 25)) || 25) : 25;
var portfolioSortField = typeof getLotusUiPref === 'function' ? getLotusUiPref('portfolio_sort_field', 'nome') : 'nome';
var portfolioSortDir = typeof getLotusUiPref === 'function' ? getLotusUiPref('portfolio_sort_dir', 'asc') : 'asc';
var _lastPortfolioFilterSig = '';
var portfolioViewMode = (function () {
    try {
        const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(PORTFOLIO_VIEW_KEY) : null;
        return ['cards', 'list', 'gallery'].includes(saved) ? saved : 'cards';
    } catch (e) { return 'cards'; }
})();

function syncPortfolioViewButtonsUI() {
    const activeCls = 'btn-press px-2.5 py-1.5 rounded-lg text-xs font-bold bg-lotus-accent text-white shadow-sm flex items-center gap-1 transition';
    const idleCls = 'btn-press px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition';
    ['cards', 'list', 'gallery'].forEach(mode => {
        const btn = document.getElementById(`btn-view-${mode}`);
        if (btn) btn.className = mode === portfolioViewMode ? activeCls : idleCls;
    });
}

function setPortfolioViewMode(mode) {
    portfolioViewMode = ['cards', 'list', 'gallery'].includes(mode) ? mode : 'cards';
    portfolioPage = 1;
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PORTFOLIO_VIEW_KEY, portfolioViewMode); } catch (e) {}
    syncPortfolioViewButtonsUI();
    renderKitsCards();
}

function setPortfolioPage(page) {
    portfolioPage = Math.max(1, Number(page) || 1);
    renderKitsCards();
}

function setPortfolioPageSize(size) {
    const parsed = Number(size);
    portfolioPageSize = [25, 50, 100].includes(parsed) ? parsed : 25;
    portfolioPage = 1;
    if (typeof setLotusUiPref === 'function') setLotusUiPref('portfolio_page_size', portfolioPageSize);
    renderKitsCards();
}

function togglePortfolioSort(field) {
    if (!field) return;
    if (portfolioSortField === field) {
        portfolioSortDir = portfolioSortDir === 'asc' ? 'desc' : 'asc';
    } else {
        portfolioSortField = field;
        portfolioSortDir = (field === 'nome' || field === 'categoria') ? 'asc' : 'desc';
    }
    portfolioPage = 1;
    if (typeof setLotusUiPref === 'function') {
        setLotusUiPref('portfolio_sort_field', portfolioSortField);
        setLotusUiPref('portfolio_sort_dir', portfolioSortDir);
    }
    renderKitsCards();
}

function setPortfolioCategoryFilter(cat) {
    portfolioCategoryFilter = String(cat || 'Todas');
    portfolioPage = 1;
    const sel = document.getElementById('filter-kit-category');
    if (sel) sel.value = portfolioCategoryFilter;
    renderKitsCards();
}

function resetPortfolioFilters() {
    const s = document.getElementById('filter-kit-search');
    const st = document.getElementById('filter-kit-status');
    const c = document.getElementById('filter-kit-category');
    if (s) s.value = '';
    if (st) st.value = 'todas';
    portfolioCategoryFilter = 'Todas';
    portfolioPage = 1;
    if (c) c.value = 'Todas';
    setPortfolioTypeFilter('todos');
}

function setPortfolioTypeFilter(type) {
    portfolioTypeFilter = ['kits', 'avulsos'].includes(type) ? type : 'todos';
    portfolioPage = 1;
    const activeCls = 'btn-press px-3.5 py-1.5 rounded-lg text-xs font-bold bg-lotus-accent text-white shadow-sm transition';
    const idleCls = 'btn-press px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition';
    ['todos', 'kits', 'avulsos'].forEach(key => {
        const btn = document.getElementById(`btn-portfolio-${key}`);
        if (btn) btn.className = key === portfolioTypeFilter ? activeCls : idleCls;
    });
    renderKitsCards();
}

function renderKitPortfolioCard(kit) {
    const m = getSavedKitMetrics(kit);
    const cap = getKitProductionCapacity(kit);
    const div = checkKitSnapshotDivergence(kit);
    const isExpanded = expandedKitCards.has(kit.id);

    return `
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 flex flex-col justify-between hover:border-lotus-accent/60 transition">
            <div class="space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                        ${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('kit', kit, 'w-11 h-11 rounded-xl') : ''}
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1">
                                <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">Kit</span>
                                ${getCategoryBadge(kit.categoria || 'Kits Temáticos')}
                            </div>
                            <button type="button" onclick="openPortfolioQuickPreview('kit', '${kit.id}')" class="font-bold text-base leading-snug text-left hover:text-lotus-accent transition block w-full">${escapeHtml(kit.nome)}</button>
                        </div>
                    </div>
                    ${getSemaphoreBadgeHTML(m.margem)}
                </div>

                <div class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center">
                    <div><span class="text-[10px] text-slate-400 block uppercase">Custo (CMV)</span><strong class="text-xs font-bold">${formatCurrency(m.cmv)}</strong></div>
                    <div><span class="text-[10px] text-slate-400 block uppercase">Venda</span><strong class="text-xs font-bold text-lotus-accent">${formatCurrency(m.pv)}</strong></div>
                    <div><span class="text-[10px] text-slate-400 block uppercase">Lucro</span><strong class="text-xs font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(m.lucro)}</strong></div>
                </div>

                <div class="grid grid-cols-2 gap-2 p-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 text-xs border border-slate-100 dark:border-slate-800">
                    <div><span class="text-[10px] uppercase text-slate-400 block font-semibold">Prontos (Prateleira)</span><strong class="text-sm font-bold ${(kit.estoque_pronto || 0) > 0 ? 'text-lotus-accent' : 'text-slate-400'}">${kit.estoque_pronto || 0} un</strong></div>
                    <div class="text-right"><span class="text-[10px] uppercase text-slate-400 block font-semibold">Capacidade Montagem</span><strong class="text-sm font-bold ${cap.maxKits > 0 ? 'text-emerald-500' : 'text-amber-500'}">${cap.maxKits} un</strong></div>
                </div>

                ${cap.bottleneckItem ? `
                    <div class="px-2.5 py-1 rounded-lg ${cap.maxKits > 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'} text-[11px] font-medium flex items-center justify-between">
                        <span class="truncate">Gargalo: <strong>${escapeHtml(cap.bottleneckItem.nome || cap.bottleneckItem)}</strong></span>
                        <span class="shrink-0 text-[10px] ml-1 opacity-80">${cap.bottleneckItem.estoque !== undefined ? `${formatQty(cap.bottleneckItem.estoque, cap.bottleneckItem.unidade)} ${cap.bottleneckItem.unidade}` : ''}</span>
                    </div>` : ''}

                <div class="flex items-center justify-between gap-2 text-xs pt-0.5">
                    <span class="text-slate-400">Markup: <strong>${m.markupMult.toFixed(2)}x</strong></span>
                    <span class="text-[11px] text-slate-400">${(kit.itens_snapshot || []).length} insumo(s)</span>
                </div>

                ${div.isOutdated ? `
                    <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-600 dark:text-amber-400 flex items-center justify-between gap-2">
                        <span>${div.outdatedCount} insumo(s) divergente(s)</span>
                        <button type="button" onclick="syncSavedKitWithCatalog('${kit.id}')" class="font-bold underline hover:no-underline">Sincronizar</button>
                    </div>` : ''}

                <div>
                    <button type="button" onclick="toggleKitCardDetails('${kit.id}')" class="text-xs font-medium text-slate-400 hover:text-lotus-accent flex items-center gap-1 transition">
                        <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5"></i>
                        ${isExpanded ? 'Ocultar Ficha Técnica' : `Ver Ficha (${kit.itens_snapshot?.length || 0} insumos)`}
                    </button>
                    ${isExpanded ? `
                        <div class="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5 animate-fade-in">
                            ${(kit.itens_snapshot || []).map(snap => `<div class="flex items-center justify-between text-[11px]"><span class="truncate pr-2">${snap.quantidade}x ${escapeHtml(snap.nome_snapshot)}</span><strong class="shrink-0 text-slate-500">${formatCurrency(snap.custo_unitario_snapshot * snap.quantidade)}</strong></div>`).join('')}
                            ${Number(kit.custo_extra) > 0 ? `<div class="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/50 dark:border-slate-700/50 text-slate-400"><span>Mão de Obra / Extra</span><strong class="text-slate-700 dark:text-slate-300">${formatCurrency(kit.custo_extra)}</strong></div>` : ''}
                        </div>` : ''}
                </div>
            </div>

            <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button type="button" onclick="openNovaVendaModal({ tipo: 'kit', ref_id: '${kit.id}' })" class="lotus-btn-primary"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender</button>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="openMontarKitModal('${kit.id}')" class="lotus-btn-secondary"><i data-lucide="hammer" class="w-3.5 h-3.5 text-emerald-500"></i> Montar</button>
                    ${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('kit-menu-' + kit.id, [
                        { label: 'Simular na Calc', icon: 'calculator', onclick: `loadKitIntoQuickCalc('${kit.id}')` },
                        { label: 'Foto de Referência', icon: 'camera', onclick: `pickPhotoForEntity('kit', '${kit.id}')` },
                        { label: 'Editar Kit', icon: 'pencil', onclick: `openKitBuilderModal('${kit.id}')` },
                        { label: 'Duplicar', icon: 'copy', onclick: `duplicateKit('${kit.id}')` },
                        { label: 'Baixa Manual (Perda/Amostra)', icon: 'package-minus', onclick: `openBaixarKitProntoModal('${kit.id}')` },
                        { label: 'Excluir Kit', icon: 'trash-2', onclick: `deleteKit('${kit.id}')`, danger: true, dividerBefore: true }
                    ], { ariaLabel: `Ações de ${kit.nome}` }) : ''}
                </div>
            </div>
        </div>`;
}

function renderSingleProductCard(item) {
    const m = typeof getItemSaleMetrics === 'function'
        ? getItemSaleMetrics(item)
        : calculateKitMetrics({ precoVenda: item.preco_venda || 0, cmvInsumos: item.custo || 0, tipoComissao: item.tipo_comissao || 'percentual', valorComissao: item.valor_comissao || 0 });
    const estAtual = Number(item.estoque_atual ?? 0);
    const isLow = typeof isLowStock === 'function' ? isLowStock(item) : (Number(item.estoque_minimo ?? 5) > 0 && estAtual <= Number(item.estoque_minimo ?? 5));
    const unit = item.unidade || 'un';
    const usage = typeof getItemUsageCount === 'function' ? getItemUsageCount(item.id) : 0;

    return `
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 flex flex-col justify-between hover:border-lotus-accent/60 transition">
            <div class="space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                        ${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('avulso', item, 'w-11 h-11 rounded-xl') : ''}
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1">
                                <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-lotus-soft border text-lotus-accent">Produto Avulso</span>
                                ${getCategoryBadge(item.categoria)}
                            </div>
                            <button type="button" onclick="openPortfolioQuickPreview('avulso', '${item.id}')" class="font-bold text-base leading-snug text-left hover:text-lotus-accent transition block w-full">${escapeHtml(item.nome)}</button>
                            ${item.marca ? `<span class="text-[11px] text-slate-400 block mt-0.5">${escapeHtml(item.marca)}</span>` : ''}
                        </div>
                    </div>
                    ${getSemaphoreBadgeHTML(m.margem)}
                </div>

                <div class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center">
                    <div><span class="text-[10px] text-slate-400 block uppercase">Custo</span><strong class="text-xs font-bold">${formatCurrency(m.cmv)}</strong></div>
                    <div><span class="text-[10px] text-slate-400 block uppercase">Venda</span><strong class="text-xs font-bold text-lotus-accent">${formatCurrency(m.pv)}</strong></div>
                    <div><span class="text-[10px] text-slate-400 block uppercase">Lucro</span><strong class="text-xs font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(m.lucro)}</strong></div>
                </div>

                <div class="grid grid-cols-2 gap-2 p-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 text-xs border border-slate-100 dark:border-slate-800">
                    <div><span class="text-[10px] uppercase text-slate-400 block font-semibold">Estoque Físico</span><strong class="text-sm font-bold ${isLow ? 'text-amber-500' : 'text-emerald-500'}">${formatQty(estAtual, unit)} ${escapeHtml(unit)}</strong></div>
                    <div class="text-right"><span class="text-[10px] uppercase text-slate-400 block font-semibold">Em Kits</span><strong class="text-sm font-bold text-slate-600 dark:text-slate-300">${usage} kit(s)</strong></div>
                </div>

                <div class="flex items-center justify-between gap-2 text-xs pt-0.5">
                    <span class="text-slate-400">Markup: <strong>${m.markupMult.toFixed(2)}x</strong></span>
                    <span class="text-[11px] text-slate-400">${escapeHtml(unit)}</span>
                </div>
            </div>

            <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button type="button" onclick="openNovaVendaModal({ tipo: 'avulso', ref_id: '${item.id}' })" class="lotus-btn-primary"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender</button>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="loadItemIntoQuickCalc('${item.id}')" class="lotus-btn-secondary"><i data-lucide="calculator" class="w-3.5 h-3.5 text-lotus-accent"></i> Simular</button>
                    ${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('avulso-menu-' + item.id, [
                        { label: 'Foto de Referência', icon: 'camera', onclick: `pickPhotoForEntity('item', '${item.id}')` },
                        { label: 'Editar Produto', icon: 'pencil', onclick: `openInsumoModal('${item.id}')` },
                        { label: 'Duplicar', icon: 'copy', onclick: `duplicateCatalogItem('${item.id}')` },
                        { label: 'Baixa Manual (Perda/Amostra)', icon: 'arrow-down-circle', onclick: `openBaixaInsumoModal('${item.id}')` }
                    ], { ariaLabel: `Ações de ${item.nome}` }) : ''}
                </div>
            </div>
        </div>`;
}

function _kitMatchesCategory(kit, catKey) {
    const kCat = normalizeSearch(kit.categoria || 'Kits Temáticos');
    if (kCat === catKey) return true;
    return (kit.itens_snapshot || []).some(snap => {
        const ref = (appState.itens || []).find(i => i.id === snap.item_id) || (appState.itens || []).find(i => i.nome === snap.nome_snapshot);
        return ref && normalizeSearch(ref.categoria) === catKey;
    });
}

function renderKitsCards() {
    const container = document.getElementById('kits-cards-container');
    if (!container) return;
    syncPortfolioViewButtonsUI();

    const search = normalizeSearch(document.getElementById('filter-kit-search')?.value || '');
    const rawStatus = document.getElementById('filter-kit-status')?.value;
    const status = ['todas', 'excelente', 'ideal', 'atencao', 'critica'].includes(rawStatus) ? rawStatus : 'todas';
    const catSelect = document.getElementById('filter-kit-category');
    const rawCat = catSelect?.value;
    const validCat = rawCat && (rawCat === 'Todas' || (typeof getAllCategories === 'function' && getAllCategories().some(c => c.nome === rawCat)));
    const activeCat = validCat ? rawCat : portfolioCategoryFilter;
    portfolioCategoryFilter = activeCat || 'Todas';
    const catKey = portfolioCategoryFilter !== 'Todas' ? normalizeSearch(portfolioCategoryFilter) : '';

    const showKits = portfolioTypeFilter === 'todos' || portfolioTypeFilter === 'kits';
    const showAvulsos = portfolioTypeFilter === 'todos' || portfolioTypeFilter === 'avulsos';

    const avulsosBase = (appState.itens || []).filter(i => Boolean(i.vendavel_avulso));
    const filteredKits = showKits ? (appState.kits || []).filter(kit => {
        if (search) {
            const matchNome = normalizeSearch(kit.nome).includes(search) || normalizeSearch(kit.categoria || '').includes(search);
            const matchSnap = (kit.itens_snapshot || []).some(s => normalizeSearch(s.nome_snapshot).includes(search));
            if (!matchNome && !matchSnap) return false;
        }
        if (catKey && !_kitMatchesCategory(kit, catKey)) return false;
        if (status !== 'todas' && getSemaphoreClassKey(getSavedKitMetrics(kit).margem) !== status) return false;
        return true;
    }) : [];

    const filteredAvulsos = showAvulsos ? avulsosBase.filter(item => {
        if (search && !normalizeSearch(item.nome).includes(search) && !normalizeSearch(item.marca || '').includes(search) && !normalizeSearch(item.categoria).includes(search)) return false;
        if (catKey && normalizeSearch(item.categoria) !== catKey) return false;
        if (status !== 'todas') {
            const m = typeof getItemSaleMetrics === 'function' ? getItemSaleMetrics(item) : { margem: 0 };
            if (getSemaphoreClassKey(m.margem) !== status) return false;
        }
        return true;
    }) : [];

    if ((appState.kits || []).length === 0 && avulsosBase.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="boxes" class="w-7 h-7"></i></div>
                <h4 class="font-bold text-base">Nenhum produto ou kit comercial cadastrado</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">Cadastre um Produto Avulso ou combine itens do estoque para montar Kits.</p>
                <div class="flex flex-wrap justify-center gap-2">
                    <button type="button" onclick="openNewProdutoAvulsoModal()" class="lotus-btn-secondary">+ Novo Produto Avulso</button>
                    <button type="button" onclick="openKitBuilderModal()" class="lotus-btn-secondary">+ Criar Primeiro Kit</button>
                </div>
            </div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filteredKits.length === 0 && filteredAvulsos.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 space-y-3">
                <i data-lucide="search-x" class="w-10 h-10 mx-auto opacity-50"></i>
                <div><p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Nenhum produto ou kit encontrado</p><p class="text-xs text-slate-500 mt-0.5">Tente limpar a busca, categoria ou alternar entre Todos, Kits e Avulsos.</p></div>
                <button type="button" onclick="resetPortfolioFilters()" class="lotus-btn-secondary">Limpar Filtros</button>
            </div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    const curSig = `${search}|${status}|${portfolioCategoryFilter}|${portfolioTypeFilter}`;
    if (_lastPortfolioFilterSig && _lastPortfolioFilterSig !== curSig) portfolioPage = 1;
    _lastPortfolioFilterSig = curSig;

    const totalShown = filteredKits.length + filteredAvulsos.length;
    const summaryHtml = `
        <div class="lotus-summary-strip mb-3">
            <span>Exibindo <strong>${totalShown}</strong> item(ns):</span>
            <span><strong>${filteredKits.length}</strong> kit(s)</span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span><strong>${filteredAvulsos.length}</strong> avulso(s)</span>
            ${catKey ? `<span class="text-slate-300 dark:text-slate-700">•</span><span>Categoria: <strong>${escapeHtml(portfolioCategoryFilter)}</strong></span>` : ''}
        </div>`;

    let entries = typeof _buildPortfolioEntriesList === 'function'
        ? _buildPortfolioEntriesList(filteredKits, filteredAvulsos)
        : [...filteredKits.map(k => ({ tipo: 'kit', raw: k, nome: k.nome })), ...filteredAvulsos.map(a => ({ tipo: 'avulso', raw: a, nome: a.nome }))];
    if (typeof _sortPortfolioEntries === 'function') entries = _sortPortfolioEntries(entries);

    const totalItems = entries.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / portfolioPageSize));
    if (portfolioPage > totalPages) portfolioPage = totalPages;
    if (portfolioPage < 1) portfolioPage = 1;
    const startIdx = (portfolioPage - 1) * portfolioPageSize;
    const endIdx = Math.min(startIdx + portfolioPageSize, totalItems);
    const pagedEntries = entries.slice(startIdx, endIdx);

    const pagerHtml = typeof buildLotusPager === 'function' ? buildLotusPager({
        currentPage: portfolioPage, totalPages, totalItems, startIdx, endIdx, pageSize: portfolioPageSize,
        pageSizes: [25, 50, 100], itemLabel: 'itens do portfólio',
        onPageChangeExpr: 'setPortfolioPage', onPageSizeChangeExpr: 'setPortfolioPageSize'
    }) : '';

    let bodyHtml = '';
    if (portfolioViewMode === 'list' && typeof renderPortfolioListView === 'function') {
        bodyHtml = renderPortfolioListView(pagedEntries, pagerHtml);
    } else if (portfolioViewMode === 'gallery' && typeof renderPortfolioGalleryView === 'function') {
        bodyHtml = renderPortfolioGalleryView(pagedEntries, pagerHtml);
    } else {
        const cardsHtml = pagedEntries.map(e => e.tipo === 'kit' ? renderKitPortfolioCard(e.raw) : renderSingleProductCard(e.raw)).join('');
        bodyHtml = `<div class="space-y-4"><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">${cardsHtml}</div><div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">${pagerHtml}</div></div>`;
    }
    container.innerHTML = `${summaryHtml}${bodyHtml}`;
    if (window.lucide) window.lucide.createIcons();
}

function toggleKitCardDetails(id) {
    if (expandedKitCards.has(id)) expandedKitCards.delete(id);
    else expandedKitCards.add(id);
    renderKitsCards();
}

function deleteKit(id) {
    const kit = appState.kits.find(k => k.id === id);
    if (!kit) return;

    openCustomModal(
        `Excluir Kit "${kit.nome}"?`,
        'Esta ação removerá permanentemente o kit e sua ficha técnica congelada.',
        () => {
            const removedIdx = appState.kits.findIndex(k => k.id === id);
            const snapshot = JSON.parse(JSON.stringify(kit));
            appState.kits = appState.kits.filter(k => k.id !== id);
            saveState(true);
            renderKitsCards();
            showToast(`Kit "${snapshot.nome}" removido.`, 'info', {
                onUndo: () => {
                    appState.kits.splice(Math.min(removedIdx, appState.kits.length), 0, snapshot);
                    saveState(true);
                    if (typeof refreshAllViews === 'function') refreshAllViews();
                    showToast(`Kit "${snapshot.nome}" restaurado!`);
                }
            });
            return true;
        }
    );
}
