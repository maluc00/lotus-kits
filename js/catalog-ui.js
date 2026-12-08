/**
 * ============================================================================
 * Sistema Lótus - Catálogo de Insumos: Tabela 100% Largura, Paginação & Modais
 * ============================================================================
 */

/**
 * Gera menu ⋯ reutilizável para ações ocasionais do insumo
 */
function buildCatalogItemMenu(item, prefix) {
    if (typeof buildLotusOverflowMenu !== 'function') return '';
    return buildLotusOverflowMenu(`item-menu-${prefix}-${item.id}`, [
        { label: 'Foto de Referência', icon: 'camera', onclick: `pickPhotoForEntity('item', '${item.id}')` },
        { label: 'Baixa Manual (Perda/Amostra)', icon: 'arrow-down-circle', onclick: `openBaixaInsumoModal('${item.id}')` },
        { label: 'Histórico de Custo', icon: 'trending-up', onclick: `openItemCostHistoryModal('${item.id}')` },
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
    const isLow = previewQty <= estMin;
    const btnSize = isMobile ? 'w-9 h-9 rounded-xl text-sm' : 'w-7 h-7 rounded-lg text-xs';
    const padBadge = isMobile ? 'px-2.5 py-1.5' : 'px-2.5 py-1';
    const sign = delta > 0 ? '+' : '';
    const deltaCls = delta > 0 ? 'text-emerald-500' : 'text-rose-500';
    const badgeCls = isPending
        ? 'bg-pink-500/15 text-lotus-accent border border-lotus-accent/40'
        : (isLow ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300');
    const badgeTxt = isPending
        ? `${formatQty(estAtual, unit)} &rarr; <strong>${formatQty(previewQty, unit)}</strong> <span class="${deltaCls} font-bold">(${sign}${formatQty(delta, unit)})</span>`
        : `${!isMobile && isLow ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>' : ''}${formatQty(estAtual, unit)} ${escapeHtml(unit)}`;

    return `
        <div class="inline-flex items-center gap-1.5">
            <button type="button" onclick="quickStepItemStock('${item.id}', -1)" ${previewQty <= 0 ? 'disabled' : ''} class="btn-press ${btnSize} bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center ${previewQty <= 0 ? 'opacity-40 cursor-not-allowed' : ''}" title="Ajustar -1 (pendente de confirmação)" aria-label="Reduzir estoque de ${escapeHtml(item.nome)}">-</button>
            <span class="inline-flex items-center gap-1 ${padBadge} rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${badgeCls}" title="Mínimo de Alerta: ${estMin} ${escapeHtml(unit)}">${badgeTxt}</span>
            <button type="button" onclick="quickStepItemStock('${item.id}', 1)" class="btn-press ${btnSize} bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center" title="Ajustar +1 (pendente de confirmação)" aria-label="Adicionar estoque de ${escapeHtml(item.nome)}">+</button>
        </div>`;
}

function renderItensList() {
    const container = document.getElementById('itens-list-container');
    if (!container) return;

    const filtered = getFilteredAndSortedItens();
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

    const capBreakdown = typeof computeInventoryCapitalBreakdown === 'function'
        ? computeInventoryCapitalBreakdown()
        : { insumos: appState.itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * (Number(i.estoque_atual) || 0)), 0), kitsProntos: 0, total: 0 };
    const lowStockTotal = appState.itens.filter(i => Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5)).length;

    // Sincroniza indicador rápido de contagem no topo
    const countDisplay = document.getElementById('catalog-total-counter');
    if (countDisplay) {
        countDisplay.textContent = `${appState.itens.length} insumo(s)`;
    }
    if (typeof syncCriticalStockButtonUI === 'function') {
        syncCriticalStockButtonUI();
    }

    if (appState.itens.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3">
                    <i data-lucide="package-open" class="w-7 h-7"></i>
                </div>
                <h4 class="font-bold text-base">Nenhum insumo cadastrado</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">Cadastre matérias-primas, produtos, embalagens e brindes para compor seus kits e planejar lotes.</p>
                <div class="flex flex-wrap items-center justify-center gap-3">
                    <button type="button" onclick="openInsumoModal()" class="lotus-btn-secondary">
                        <i data-lucide="plus" class="w-4 h-4 text-lotus-accent"></i> Cadastrar Primeiro Insumo
                    </button>
                    <button type="button" onclick="loadDemoData()" class="lotus-btn-secondary">
                        <i data-lucide="sparkles" class="w-4 h-4 text-lotus-accent"></i> Carregar Exemplo
                    </button>
                </div>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        container.innerHTML = `${pendingBarHtml}
            <div class="text-center py-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400">
                <i data-lucide="search-x" class="w-10 h-10 mx-auto mb-2 opacity-50"></i>
                <p class="text-sm font-semibold">Nenhum insumo encontrado</p>
                <p class="text-xs text-slate-500 mt-1">Tente ajustar o termo de busca ou selecione outra categoria.</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    const mobileCardsHtml = pag.pagedItems.map(item => {
        const usage = getItemUsageCount(item.id);
        const unit = item.unidade || 'un';
        const avulsoBadge = item.vendavel_avulso
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Avulso • ${formatCurrency(item.preco_venda || 0)}</span>`
            : '';
        return `
            <div class="p-4 space-y-3 ${pendingIds.has(item.id) ? 'bg-pink-500/5 dark:bg-pink-500/10' : ''}">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                        ${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('item', item, 'w-10 h-10 rounded-xl') : ''}
                        <div class="min-w-0 flex-1">
                            <span class="font-bold text-sm text-slate-900 dark:text-white block truncate">${escapeHtml(item.nome)}</span>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1">${getCategoryBadge(item.categoria)}${avulsoBadge}${item.marca ? `<span class="text-[11px] text-slate-400 truncate">${escapeHtml(item.marca)}</span>` : ''}<span class="text-[11px] text-slate-400">${usage > 0 ? `${usage} kit(s)` : 'Sem kit'}</span></div>
                        </div>
                    </div>
                    <div class="text-right shrink-0">
                        <span class="text-[10px] text-slate-400 block uppercase">Custo</span>
                        <span class="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1">${formatCurrency(item.custo)}/${escapeHtml(unit)}${(item.historico_custos || []).length > 0 ? '<i data-lucide="trending-up" class="w-3 h-3 text-lotus-accent"></i>' : ''}</span>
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

    container.innerHTML = `${pendingBarHtml}
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div class="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">${mobileCardsHtml}</div>
            <div class="hidden md:block overflow-x-auto rounded-t-2xl">
                <table class="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                        <tr class="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 whitespace-nowrap">
                            <th class="py-3 px-4">Insumo / Item</th>
                            <th class="py-3 px-3">Categoria</th>
                            <th class="py-3 px-3 text-center">Saldo em Estoque</th>
                            <th class="py-3 px-3 text-center">Uso em Kits</th>
                            <th class="py-3 px-4 text-right">Custo Unitário</th>
                            <th class="py-3 px-4 text-right">Ações</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                        ${pag.pagedItems.map(item => {
                            const usage = getItemUsageCount(item.id);
                            const unit = item.unidade || 'un';
                            const avulsoBadgeDesk = item.vendavel_avulso
                                ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Avulso • ${formatCurrency(item.preco_venda || 0)}</span>`
                                : '';

                            return `
                                <tr class="${pendingIds.has(item.id) ? 'bg-pink-500/5 dark:bg-pink-500/10' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'} transition">
                                    <td class="py-3.5 px-4 font-medium">
                                        <div class="flex items-center gap-2.5 flex-wrap">
                                            ${typeof _buildPortfolioThumbSlot === 'function' ? _buildPortfolioThumbSlot('item', item, 'w-8 h-8 rounded-lg') : ''}
                                            <span class="font-semibold text-slate-900 dark:text-white">${escapeHtml(item.nome)}</span>
                                            <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 font-normal shrink-0">
                                                ${escapeHtml(unit)}
                                            </span>
                                            ${item.marca ? `<span class="text-[11px] text-slate-400">${escapeHtml(item.marca)}</span>` : ''}
                                            ${avulsoBadgeDesk}
                                        </div>
                                    </td>
                                    <td class="py-3.5 px-3">${getCategoryBadge(item.categoria)}</td>
                                    <td class="py-3.5 px-3 text-center">${_buildCatalogStockStepperHtml(item, false)}</td>
                                    <td class="py-3.5 px-3 text-center whitespace-nowrap">
                                        ${usage > 0
                                            ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lotus-soft border">${usage} kit(s)</span>`
                                            : `<span class="text-xs text-slate-400">Nenhum</span>`
                                        }
                                    </td>
                                    <td class="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                        <span class="inline-flex items-center gap-1" title="Custo unitário no catálogo">
                                            ${formatCurrency(item.custo)}
                                            ${(item.historico_custos || []).length > 0 ? '<i data-lucide="trending-up" class="w-3.5 h-3.5 text-lotus-accent"></i>' : ''}
                                        </span>
                                    </td>
                                    <td class="py-3.5 px-4 text-right whitespace-nowrap">
                                        <div class="inline-flex items-center gap-1.5">
                                            <button type="button" onclick="openInsumoModal('${item.id}')" class="lotus-btn-secondary px-2.5 py-1.5" title="Editar Insumo" aria-label="Editar ${escapeHtml(item.nome)}">
                                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Editar
                                            </button>
                                            ${buildCatalogItemMenu(item, 'desk')}
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>

            <!-- RODAPÉ & BARRA DE PAGINAÇÃO -->
            <div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 rounded-b-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div class="flex items-center gap-3">
                    <span>Mostrando <strong>${pag.totalItems === 0 ? 0 : pag.startIdx + 1}–${pag.endIdx}</strong> de <strong>${pag.totalItems}</strong> insumos</span>
                    <div class="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
                        <span class="text-[11px]">Por página:</span>
                        <select onchange="setCatalogPageSize(this.value)" class="lotus-select">
                            <option value="10" ${pag.pageSize === 10 ? 'selected' : ''}>10</option>
                            <option value="25" ${pag.pageSize === 25 ? 'selected' : ''}>25</option>
                            <option value="50" ${pag.pageSize === 50 ? 'selected' : ''}>50</option>
                        </select>
                    </div>
                </div>

                <div class="flex items-center gap-2">
                    <button type="button" onclick="setCatalogPage(${pag.currentPage - 1})" ${pag.currentPage <= 1 ? 'disabled class="opacity-40 cursor-not-allowed px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"' : 'class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"'}>
                        Anterior
                    </button>
                    <span class="px-2 font-semibold text-slate-700 dark:text-slate-300">Página ${pag.currentPage} de ${pag.totalPages}</span>
                    <button type="button" onclick="setCatalogPage(${pag.currentPage + 1})" ${pag.currentPage >= pag.totalPages ? 'disabled class="opacity-40 cursor-not-allowed px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"' : 'class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"'}>
                        Próxima
                    </button>
                </div>
            </div>
        </div>

        <div class="text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 px-1">
            <span>${lowStockTotal > 0 ? `<strong class="text-amber-500 font-bold">${lowStockTotal} insumo(s) em alerta de estoque baixo</strong>` : 'Todos os insumos com estoque saudável'}</span>
            <span>Capital em Insumos: <strong class="text-slate-800 dark:text-slate-200">${formatCurrency(capBreakdown.insumos)}</strong>${capBreakdown.kitsProntos > 0 ? ` • Prontos: <strong>${formatCurrency(capBreakdown.kitsProntos)}</strong>` : ''}</span>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();
}

/**
 * Abre o modal assíncrono para cadastrar novo insumo ou editar existente
 */
async function openInsumoModal(editId = null, opts = {}) {
    const isEdit = Boolean(editId);
    const existing = isEdit ? appState.itens.find(i => i.id === editId) : null;
    const defaultAvulso = existing ? (existing.vendavel_avulso ? 'sim' : 'nao') : (opts.defaultVendavel ? 'sim' : 'nao');

    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    const catOptions = typeof getCategorySelectOptions === 'function'
        ? getCategorySelectOptions(false)
        : [
            { value: 'Géis & Lubrificantes', label: 'Géis & Lubrificantes' },
            { value: 'Embalagem', label: 'Embalagem' },
            { value: 'Outro', label: 'Outro' }
        ];

    const values = await openPromptModal({
        title: isEdit ? 'Editar Insumo / Produto' : (opts.defaultVendavel ? 'Novo Produto Avulso' : 'Novo Insumo / Produto'),
        subtitle: isEdit ? `Atualize estoque, custo e venda avulsa de "${existing?.nome}"` : 'Cadastre matérias-primas ou habilite venda avulsa sobre o mesmo estoque.',
        icon: isEdit ? 'edit-3' : 'package-plus',
        confirmText: isEdit ? 'Salvar Alterações' : 'Cadastrar Item',
        size: 'xl',
        twoColumns: true,
        fields: [
            { name: 'nome', label: 'Nome do Item *', type: 'text', defaultValue: existing?.nome || '', placeholder: 'Ex: Gel Beijável Morango 60g', required: true, fullWidth: true },
            { name: 'categoria', label: 'Categoria', type: 'select', defaultValue: existing?.categoria || 'Géis & Lubrificantes', options: catOptions, allowCustomNew: true },
            { name: 'marca', label: 'Marca / Fornecedor', type: 'text', defaultValue: existing?.marca || '', placeholder: 'Ex: INTT, Hot Flowers, Sexy Fantasy', list: 'lotus-suppliers-datalist' },
            { name: 'unidade', label: 'Unidade de Medida', type: 'select', defaultValue: existing?.unidade || 'un', options: [
                { value: 'un', label: 'un (Unidade)' }, { value: 'm', label: 'm (Metros)' },
                { value: 'cm', label: 'cm (Centímetros)' }, { value: 'g', label: 'g (Gramas)' },
                { value: 'kg', label: 'kg (Quilogramas)' }, { value: 'ml', label: 'ml (Mililitros)' }
            ]},
            { name: 'custo', label: 'Custo Unitário (R$) *', type: 'number', defaultValue: existing ? existing.custo : 0, min: 0, step: 0.01, required: true },
            { name: 'estoque_atual', label: 'Estoque Físico Atual', type: 'number', defaultValue: existing ? existing.estoque_atual : 10, min: 0, step: 0.01 },
            { name: 'estoque_minimo', label: 'Estoque Mínimo de Alerta', type: 'number', defaultValue: existing ? existing.estoque_minimo : 5, min: 0, step: 0.01 },
            { name: 'vendavel_avulso', label: 'Também vendável avulso?', type: 'select', defaultValue: defaultAvulso, options: [
                { value: 'nao', label: 'Não (Apenas insumo interno)' },
                { value: 'sim', label: 'Sim (Vender unidade avulsa)' }
            ]},
            { name: 'preco_venda', label: 'Preço Venda Avulsa (R$)', type: 'number', defaultValue: existing ? (existing.preco_venda || 0) : 0, min: 0, step: 0.01 },
            { name: 'tipo_comissao', label: 'Tipo Comissão Avulsa', type: 'select', defaultValue: existing?.tipo_comissao || 'percentual', options: [
                { value: 'percentual', label: 'Percentual (%)' },
                { value: 'fixo', label: 'Valor Fixo (R$)' }
            ]},
            { name: 'valor_comissao', label: 'Comissão Avulsa (% ou R$)', type: 'number', defaultValue: existing ? (existing.valor_comissao || 0) : 5, min: 0, step: 0.1 }
        ],
        validate: (v) => {
            if (v.vendavel_avulso === 'sim' && !(Number(v.preco_venda) > 0)) {
                return 'Informe um Preço de Venda Avulsa maior que R$ 0,00.';
            }
            return null;
        }
    });

    if (!values || !values.nome) return;

    const nome = values.nome.trim();
    const categoria = values.categoria || 'Géis & Lubrificantes';
    const marca = String(values.marca || '').trim();
    const unidade = values.unidade || 'un';
    const custo = Math.max(0, Number(values.custo) || 0);
    const estoque_atual = Math.max(0, Number(values.estoque_atual) || 0);
    const estoque_minimo = Math.max(0, Number(values.estoque_minimo) || 0);
    const vendavel_avulso = values.vendavel_avulso === 'sim';
    const preco_venda = Math.max(0, Number(values.preco_venda) || 0);
    if (vendavel_avulso && preco_venda <= 0) {
        showToast('Informe um Preço de Venda Avulsa maior que R$ 0,00.', 'error');
        return;
    }
    const tipo_comissao = values.tipo_comissao === 'fixo' ? 'fixo' : 'percentual';
    const valor_comissao = Math.max(0, Number(values.valor_comissao) || 0);

    if (isEdit && existing) {
        const sensitivityReport = typeof analyzeItemCostSensitivity === 'function'
            ? analyzeItemCostSensitivity(editId, custo, nome, unidade)
            : null;

        if (typeof recordItemCostHistory === 'function' && Math.abs(custo - Number(existing.custo)) > 0.001) {
            recordItemCostHistory(existing, custo, 'Edição Manual');
        }
        existing.nome = nome;
        existing.categoria = categoria;
        existing.marca = marca;
        existing.unidade = unidade;
        existing.custo = custo;
        existing.estoque_atual = estoque_atual;
        existing.estoque_minimo = estoque_minimo;
        existing.vendavel_avulso = vendavel_avulso;
        existing.preco_venda = preco_venda;
        existing.tipo_comissao = tipo_comissao;
        existing.valor_comissao = valor_comissao;
        if (typeof clearPendingStockForItem === 'function') clearPendingStockForItem(editId);

        saveState(true);
        renderItensList();
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderKitsCards === 'function') renderKitsCards();

        if (sensitivityReport && typeof openSensitivityModal === 'function') {
            const decision = await openSensitivityModal(sensitivityReport);
            if (decision && decision.action === 'update_snapshots') {
                const count = applyMassSnapshotUpdate(sensitivityReport, decision.selectedIds, false);
                showToast(`Item salvo e custos congelados atualizados em ${count} kit(s)!`);
            } else if (decision && decision.action === 'update_both') {
                const count = applyMassSnapshotUpdate(sensitivityReport, decision.selectedIds, true);
                showToast(`Custos e preços sugeridos aplicados em ${count} kit(s)!`);
            } else {
                showToast('Item atualizado no catálogo (snapshots mantidos congelados).', 'info');
            }
        } else {
            showToast('Item atualizado com sucesso!');
        }
    } else {
        const newItem = {
            id: generateId('item'),
            nome,
            categoria,
            marca,
            unidade,
            custo,
            estoque_atual,
            estoque_minimo,
            vendavel_avulso,
            preco_venda,
            tipo_comissao,
            valor_comissao
        };
        appState.itens.unshift(newItem);
        saveState(true);
        renderItensList();
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderKitsCards === 'function') renderKitsCards();
        showToast(vendavel_avulso ? 'Produto avulso cadastrado com sucesso!' : 'Novo insumo cadastrado com sucesso!');
    }
}

function openNewProdutoAvulsoModal() {
    return openInsumoModal(null, { defaultVendavel: true });
}

/**
 * Confirmação assíncrona para exclusão de item
 */
function confirmDeleteItem(id) {
    const item = appState.itens.find(i => i.id === id);
    if (!item) return;

    const usage = getItemUsageCount(id);
    const warning = usage > 0
        ? `Atenção: Este insumo é utilizado na ficha técnica de ${usage} kit(s). Os snapshots dos kits continuarão salvos, mas ele deixará de estar disponível para novas composições.`
        : 'Tem certeza que deseja remover este insumo do catálogo?';

    openCustomModal(
        `Excluir "${item.nome}"?`,
        warning,
        () => {
            const removedIdx = appState.itens.findIndex(i => i.id === id);
            const snapshot = JSON.parse(JSON.stringify(item));
            appState.itens = appState.itens.filter(i => i.id !== id);
            if (typeof clearPendingStockForItem === 'function') clearPendingStockForItem(id);
            saveState(true);
            renderItensList();
            if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
            if (typeof renderKitsCards === 'function') renderKitsCards();
            showToast(`Insumo "${snapshot.nome}" removido.`, 'info', {
                onUndo: () => {
                    appState.itens.splice(Math.min(removedIdx, appState.itens.length), 0, snapshot);
                    saveState(true);
                    if (typeof refreshAllViews === 'function') refreshAllViews();
                    showToast(`"${snapshot.nome}" restaurado!`);
                }
            });
            return true;
        }
    );
}

function openNewInsumoModal(id = null) {
    return openInsumoModal(id);
}

