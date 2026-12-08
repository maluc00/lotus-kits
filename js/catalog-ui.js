/**
 * ============================================================================
 * Sistema Lótus - Catálogo de Insumos: Tabela Densa, Seleção em Lote & Paginação
 * Arquivo: js/catalog-ui.js (< 290 linhas)
 * ============================================================================
 */

function buildCatalogItemMenu(item, prefix) {
    if (typeof buildLotusOverflowMenu !== 'function') return '';
    return buildLotusOverflowMenu(`item-menu-${prefix}-${item.id}`, [
        { label: 'Ficha & Kardex', icon: 'file-text', onclick: `openItemProfileDrawer('${item.id}')` },
        { label: 'Ajustar Saldo', icon: 'sliders-horizontal', onclick: `openAdjustItemStockModal('${item.id}')` },
        { label: 'Foto de Referência', icon: 'camera', onclick: `pickPhotoForEntity('item', '${item.id}')` },
        { label: 'Baixa Manual (Perda/Amostra)', icon: 'arrow-down-circle', onclick: `openBaixaInsumoModal('${item.id}')` },
        { label: 'Histórico de Custo', icon: 'trending-up', onclick: `openItemProfileDrawer('${item.id}', { initialTab: 'custos' })` },
        { label: 'Duplicar', icon: 'copy', onclick: `duplicateCatalogItem('${item.id}')` },
        { label: 'Excluir', icon: 'trash-2', onclick: `confirmDeleteItem('${item.id}')`, danger: true, dividerBefore: true }
    ], { ariaLabel: `Ações de ${item.nome}` });
}

function _buildCatalogStockStepperHtml(item, isMobile = false) {
    const estAtual = Math.max(0, Number(item.estoque_atual ?? 0));
    const estMin = Number(item.estoque_minimo ?? 5);
    const unit = item.unidade || 'un';
    const delta = typeof getPendingStockDelta === 'function' ? getPendingStockDelta(item.id) : 0;
    const previewQty = Math.max(0, Number((estAtual + delta).toFixed(2)));
    const isPending = Math.abs(delta) >= 0.001;
    const isLow = typeof isLowStock === 'function' ? isLowStock(item, previewQty) : (estMin > 0 && previewQty <= estMin);
    const btnSize = isMobile ? 'w-9 h-9 rounded-xl text-sm' : 'w-7 h-7 rounded-lg text-xs';
    const padBadge = isMobile ? 'px-2.5 py-1.5' : 'px-2 py-0.5';
    const sign = delta > 0 ? '+' : '';
    const deltaCls = delta > 0 ? 'text-emerald-500' : 'text-rose-500';
    const badgeCls = isPending
        ? 'bg-pink-500/15 text-lotus-accent border border-lotus-accent/40'
        : (isLow ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300');
    const badgeTxt = isPending
        ? `${formatQty(estAtual, unit)} &rarr; <strong>${formatQty(previewQty, unit)}</strong> <span class="${deltaCls} font-bold">(${sign}${formatQty(delta, unit)})</span>`
        : `${!isMobile && isLow ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>' : ''}${formatQty(estAtual, unit)} ${escapeHtml(unit)}`;

    return `
        <div class="inline-flex items-center gap-1">
            <button type="button" onclick="quickStepItemStock('${item.id}', -1)" ${previewQty <= 0 ? 'disabled' : ''} class="btn-press ${btnSize} bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center ${previewQty <= 0 ? 'opacity-40 cursor-not-allowed' : ''}" title="Ajustar -1 (pendente de confirmação)" aria-label="Reduzir estoque de ${escapeHtml(item.nome)}">-</button>
            <span class="inline-flex items-center gap-1 ${padBadge} rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${badgeCls}" title="Mínimo de Alerta: ${estMin} ${escapeHtml(unit)}">${badgeTxt}</span>
            <button type="button" onclick="quickStepItemStock('${item.id}', 1)" class="btn-press ${btnSize} bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center" title="Ajustar +1 (pendente de confirmação)" aria-label="Adicionar estoque de ${escapeHtml(item.nome)}">+</button>
        </div>`;
}

function renderItensList() {
    const container = document.getElementById('itens-list-container');
    if (!container) return;

    const supSelect = document.getElementById('catalog-supplier-filter');
    if (supSelect) {
        const marcas = Array.from(new Set((appState.itens || []).map(i => String(i?.marca || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const curSup = catalogFilterState.supplier || 'Todos';
        supSelect.innerHTML = [`<option value="Todos">Todos Fornecedores</option>`, ...marcas.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)].join('');
        supSelect.value = marcas.includes(curSup) ? curSup : 'Todos';
    }

    const filtered = getFilteredAndSortedItens();
    if (typeof catalogLastFilteredIds !== 'undefined') catalogLastFilteredIds = filtered.map(i => i.id);
    const pag = getCatalogPagination(filtered);
    const pendingChanges = typeof getPendingStockChangesList === 'function' ? getPendingStockChangesList() : [];
    const pendingIds = new Set(pendingChanges.map(c => c.id));

    const pendingBarHtml = pendingChanges.length > 0 ? `
        <div id="catalog-pending-bar" class="mb-4 p-3.5 rounded-2xl bg-lotus-soft border border-lotus-accent/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div class="min-w-0">
                <p class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="alert-circle" class="w-4 h-4 text-lotus-accent shrink-0"></i><span>${pendingChanges.length} item(ns) com ajuste de estoque pendente (não salvo)</span></p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">${pendingChanges.map(c => `${escapeHtml(c.nome)}: ${c.delta > 0 ? '+' : ''}${formatQty(c.delta, c.unidade)}`).join(' • ')}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <button type="button" onclick="discardPendingStockAdjustments()" class="lotus-btn-secondary">Descartar</button>
                <button type="button" onclick="confirmPendingStockAdjustmentsModal()" class="lotus-btn-primary">Confirmar Alterações (${pendingChanges.length})</button>
            </div>
        </div>` : '';

    const selCount = typeof selectedCatalogIds !== 'undefined' ? selectedCatalogIds.size : 0;
    const batchBarHtml = selCount > 0 ? `
        <div id="catalog-batch-bar" class="mb-4 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-lotus-accent/40 flex flex-wrap items-center justify-between gap-2.5 shadow-sm text-xs">
            <strong class="text-lotus-accent">${selCount} item(ns) selecionado(s)</strong>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="openBatchChangeCatalogCategoryModal()" class="lotus-btn-secondary">Alterar Categoria</button>
                <button type="button" onclick="openShoppingListForSelectedItems()" class="lotus-btn-secondary">Lista de Compras</button>
                <button type="button" onclick="exportSelectedCatalogCSV()" class="lotus-btn-secondary">Exportar CSV</button>
                <button type="button" onclick="clearCatalogSelection()" class="lotus-btn-ghost">Limpar</button>
            </div>
        </div>` : '';

    const capBreakdown = typeof computeInventoryCapitalBreakdown === 'function'
        ? computeInventoryCapitalBreakdown()
        : { insumos: appState.itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * (Number(i.estoque_atual) || 0)), 0), kitsProntos: 0, total: 0 };
    const lowStockTotal = appState.itens.filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5))).length;

    const countDisplay = document.getElementById('catalog-total-counter');
    if (countDisplay) countDisplay.textContent = `${appState.itens.length} insumo(s)`;
    if (typeof syncCriticalStockButtonUI === 'function') syncCriticalStockButtonUI();

    if (appState.itens.length === 0) {
        container.innerHTML = `<div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"><div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="package-open" class="w-7 h-7"></i></div><h4 class="font-bold text-base">Nenhum insumo cadastrado</h4><p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">Cadastre matérias-primas, produtos, embalagens e brindes para compor seus kits e planejar lotes.</p><div class="flex flex-wrap items-center justify-center gap-3"><button type="button" onclick="openInsumoModal()" class="lotus-btn-secondary"><i data-lucide="plus" class="w-4 h-4 text-lotus-accent"></i> Cadastrar Primeiro Insumo</button><button type="button" onclick="loadDemoData()" class="lotus-btn-secondary"><i data-lucide="sparkles" class="w-4 h-4 text-lotus-accent"></i> Carregar Exemplo</button></div></div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        container.innerHTML = `${pendingBarHtml}${batchBarHtml}<div class="text-center py-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400"><i data-lucide="search-x" class="w-10 h-10 mx-auto mb-2 opacity-50"></i><p class="text-sm font-semibold">Nenhum insumo encontrado</p><p class="text-xs text-slate-500 mt-1">Tente ajustar o termo de busca, categoria ou fornecedor.</p></div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    const pageIds = pag.pagedItems.map(i => i.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedCatalogIds.has(id));
    const pageIdsJson = escapeHtml(JSON.stringify(pageIds));

    const th = (lbl, field, align = 'left') => typeof buildLotusSortHeader === 'function'
        ? buildLotusSortHeader({ label: lbl, field, activeField: catalogFilterState.sortField, activeDir: catalogFilterState.sortDir, onSortExpr: 'toggleCatalogSort', align })
        : `<th class="py-3 px-3 text-${align}">${escapeHtml(lbl)}</th>`;

    const mobileCardsHtml = pag.pagedItems.map(item => {
        const usage = getItemUsageCount(item.id);
        const unit = item.unidade || 'un';
        const valEst = (Number(item.custo) || 0) * Math.max(0, Number(item.estoque_atual) || 0);
        const avulsoBadge = item.vendavel_avulso ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Avulso • ${formatCurrency(item.preco_venda || 0)}</span>` : '';
        return `
            <div class="p-4 space-y-3 ${pendingIds.has(item.id) ? 'bg-pink-500/5 dark:bg-pink-500/10' : ''}">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                        <input type="checkbox" ${selectedCatalogIds.has(item.id) ? 'checked' : ''} onchange="toggleCatalogItemSelection('${item.id}')" class="mt-1 rounded border-slate-300 text-lotus-accent" aria-label="Selecionar ${escapeHtml(item.nome)}">
                        ${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('item', item, 'w-10 h-10 rounded-xl') : ''}
                        <div class="min-w-0 flex-1">
                            <button type="button" onclick="openItemProfileDrawer('${item.id}')" class="font-bold text-sm text-slate-900 dark:text-white hover:text-lotus-accent text-left block truncate w-full">${escapeHtml(item.nome)}</button>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1">${getCategoryBadge(item.categoria)}${avulsoBadge}${item.marca ? `<span class="text-[11px] text-slate-400 truncate">${escapeHtml(item.marca)}</span>` : ''}<span class="text-[11px] text-slate-400">${usage > 0 ? `${usage} kit(s)` : 'Sem kit'}</span></div>
                        </div>
                    </div>
                    <div class="text-right shrink-0">
                        <span class="text-[10px] text-slate-400 block uppercase">Custo / Estoque</span>
                        <span class="text-sm font-bold text-slate-900 dark:text-white block">${formatCurrency(item.custo)}/${escapeHtml(unit)}</span>
                        <span class="text-[10px] text-slate-400">${formatCurrency(valEst)}</span>
                    </div>
                </div>
                <div class="flex items-center justify-between gap-2 pt-1">
                    ${_buildCatalogStockStepperHtml(item, true)}
                    <div class="inline-flex items-center gap-1.5">
                        <button type="button" onclick="openInsumoModal('${item.id}')" class="lotus-btn-secondary px-3 py-1.5" aria-label="Editar ${escapeHtml(item.nome)}"><i data-lucide="pencil" class="w-3.5 h-3.5"></i> Editar</button>
                        ${buildCatalogItemMenu(item, 'mob')}
                    </div>
                </div>
            </div>`;
    }).join('');

    const pagerHtml = typeof buildLotusPager === 'function' ? buildLotusPager({
        currentPage: pag.currentPage, totalPages: pag.totalPages, totalItems: pag.totalItems,
        startIdx: pag.startIdx, endIdx: pag.endIdx, pageSize: pag.pageSize,
        pageSizes: [25, 50, 100], itemLabel: 'insumos',
        onPageChangeExpr: 'setCatalogPage', onPageSizeChangeExpr: 'setCatalogPageSize'
    }) : '';

    container.innerHTML = `${pendingBarHtml}${batchBarHtml}
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div class="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">${mobileCardsHtml}</div>
            <div class="hidden md:block overflow-x-auto rounded-t-2xl max-h-[70vh]">
                <table class="w-full text-left border-collapse min-w-[920px]">
                    <thead class="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
                        <tr class="whitespace-nowrap">
                            <th class="py-2.5 pl-4 pr-2 w-8"><input type="checkbox" ${allPageSelected ? 'checked' : ''} onchange="toggleCatalogPageSelection(${pageIdsJson}, this.checked)" class="rounded border-slate-300 text-lotus-accent" aria-label="Selecionar página atual"></th>
                            ${th('Insumo / Item', 'nome', 'left')}${th('Categoria', 'categoria', 'left')}${th('Fornecedor', 'marca', 'left')}${th('Saldo', 'estoque', 'center')}${th('Mín.', 'minimo', 'center')}<th class="py-3 px-2 text-center text-[11px] uppercase tracking-wider text-slate-400">Kits</th>${th('Custo Unit.', 'custo', 'right')}${th('Valor Est.', 'valor', 'right')}<th class="py-3 px-3 text-right text-[11px] uppercase tracking-wider text-slate-400">Ações</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                        ${pag.pagedItems.map(item => {
                            const usage = getItemUsageCount(item.id);
                            const unit = item.unidade || 'un';
                            const estMin = Number(item.estoque_minimo ?? 5);
                            const valEst = (Number(item.custo) || 0) * Math.max(0, Number(item.estoque_atual) || 0);
                            const avulsoBadgeDesk = item.vendavel_avulso ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Avulso</span>` : '';
                            return `
                                <tr class="${pendingIds.has(item.id) ? 'bg-pink-500/5 dark:bg-pink-500/10' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'} transition">
                                    <td class="py-2.5 pl-4 pr-2"><input type="checkbox" ${selectedCatalogIds.has(item.id) ? 'checked' : ''} onchange="toggleCatalogItemSelection('${item.id}')" class="rounded border-slate-300 text-lotus-accent" aria-label="Selecionar ${escapeHtml(item.nome)}"></td>
                                    <td class="py-2.5 px-3 font-medium"><div class="flex items-center gap-2 flex-wrap">${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('item', item, 'w-7 h-7 rounded-lg') : ''}<button type="button" onclick="openItemProfileDrawer('${item.id}')" class="font-semibold text-slate-900 dark:text-white hover:text-lotus-accent text-left transition">${escapeHtml(item.nome)}</button><span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">${escapeHtml(unit)}</span>${avulsoBadgeDesk}</div></td>
                                    <td class="py-2.5 px-3">${getCategoryBadge(item.categoria)}</td>
                                    <td class="py-2.5 px-3 text-slate-500 dark:text-slate-300 truncate max-w-[130px]">${escapeHtml(item.marca || '—')}</td>
                                    <td class="py-2.5 px-2 text-center">${_buildCatalogStockStepperHtml(item, false)}</td>
                                    <td class="py-2.5 px-2 text-center text-slate-400 whitespace-nowrap">${formatQty(estMin, unit)}</td>
                                    <td class="py-2.5 px-2 text-center whitespace-nowrap">${usage > 0 ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-lotus-soft border">${usage}</span>` : `<span class="text-slate-400">0</span>`}</td>
                                    <td class="py-2.5 px-3 text-right font-semibold whitespace-nowrap">${formatCurrency(item.custo)}</td>
                                    <td class="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">${formatCurrency(valEst)}</td>
                                    <td class="py-2.5 px-3 text-right whitespace-nowrap"><div class="inline-flex items-center gap-1"><button type="button" onclick="openInsumoModal('${item.id}')" class="lotus-btn-secondary px-2 py-1" title="Editar Insumo" aria-label="Editar ${escapeHtml(item.nome)}"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>${buildCatalogItemMenu(item, 'desk')}</div></td>
                                </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
            ${pagerHtml}
        </div>
        <div class="text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 px-1">
            <span>${lowStockTotal > 0 ? `<strong class="text-amber-500 font-bold">${lowStockTotal} insumo(s) em alerta de estoque baixo</strong>` : 'Todos os insumos com estoque saudável'}</span>
            <span>Capital em Insumos: <strong class="text-slate-800 dark:text-slate-200">${formatCurrency(capBreakdown.insumos)}</strong>${capBreakdown.kitsProntos > 0 ? ` • Prontos: <strong>${formatCurrency(capBreakdown.kitsProntos)}</strong>` : ''}</span>
        </div>`;

    if (window.lucide) window.lucide.createIcons();
}
