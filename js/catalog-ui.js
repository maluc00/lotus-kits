/**
 * ============================================================================
 * Sistema Lótus - Catálogo de Insumos: Tabela 100% Largura, Paginação & Modais
 * ============================================================================
 */

/**
 * Renderiza a tabela do Catálogo de Insumos em largura total (100%) com paginação
 */
function renderItensList() {
    const container = document.getElementById('itens-list-container');
    if (!container) return;

    const filtered = getFilteredAndSortedItens();
    const pag = getCatalogPagination(filtered);

    const valorTotalInventario = appState.itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * (Number(i.estoque_atual) || 0)), 0);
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
                <div class="flex items-center justify-center gap-3">
                    <button type="button" onclick="openInsumoModal()" class="px-4 py-2.5 rounded-xl bg-lotus-accent text-white text-xs font-semibold shadow-sm inline-flex items-center gap-2">
                        <i data-lucide="plus" class="w-4 h-4"></i> Cadastrar Primeiro Insumo
                    </button>
                    <button type="button" onclick="loadDemoData()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition inline-flex items-center gap-1.5">
                        <i data-lucide="sparkles" class="w-4 h-4 text-lotus-accent"></i> Carregar Exemplo
                    </button>
                </div>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        container.innerHTML = `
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
        const estAtual = Number(item.estoque_atual ?? 0);
        const estMin = Number(item.estoque_minimo ?? 5);
        const isLowStock = estAtual <= estMin;
        const unit = item.unidade || 'un';
        return `
            <div class="p-4 space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0 flex-1">
                        <span class="font-bold text-sm text-slate-900 dark:text-white block truncate">${escapeHtml(item.nome)}</span>
                        <div class="flex items-center gap-2 mt-1">${getCategoryBadge(item.categoria)}<span class="text-[11px] text-slate-400">${usage > 0 ? `${usage} kit(s)` : 'Avulso'}</span></div>
                    </div>
                    <div class="text-right shrink-0">
                        <span class="text-[10px] text-slate-400 block uppercase">Custo</span>
                        <button type="button" onclick="openItemCostHistoryModal('${item.id}')" class="text-sm font-bold text-slate-900 dark:text-white hover:text-lotus-accent transition inline-flex items-center gap-1" title="Ver histórico de custo">${formatCurrency(item.custo)}/${escapeHtml(unit)}${(item.historico_custos || []).length > 0 ? '<i data-lucide="trending-up" class="w-3 h-3 text-lotus-accent"></i>' : ''}</button>
                    </div>
                </div>
                <div class="flex items-center justify-between gap-2 pt-1">
                    <div class="inline-flex items-center gap-1.5">
                        <button type="button" onclick="quickStepItemStock('${item.id}', -1)" class="btn-press w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm flex items-center justify-center" aria-label="Reduzir estoque de ${escapeHtml(item.nome)}">-</button>
                        <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${isLowStock ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${formatQty(estAtual, unit)} ${escapeHtml(unit)}</span>
                        <button type="button" onclick="quickStepItemStock('${item.id}', 1)" class="btn-press w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm flex items-center justify-center" aria-label="Adicionar estoque de ${escapeHtml(item.nome)}">+</button>
                    </div>
                    <div class="inline-flex items-center gap-1">
                        <button type="button" onclick="openBaixaInsumoModal('${item.id}')" class="btn-press p-2 rounded-xl bg-amber-500/10 text-amber-500" aria-label="Baixa de ${escapeHtml(item.nome)}"><i data-lucide="arrow-down-circle" class="w-4 h-4"></i></button>
                        <button type="button" onclick="openInsumoModal('${item.id}')" class="btn-press p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500" aria-label="Editar ${escapeHtml(item.nome)}"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                        <button type="button" onclick="duplicateCatalogItem('${item.id}')" class="btn-press p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500" aria-label="Duplicar ${escapeHtml(item.nome)}"><i data-lucide="copy" class="w-4 h-4"></i></button>
                        <button type="button" onclick="confirmDeleteItem('${item.id}')" class="btn-press p-2 rounded-xl bg-rose-500/10 text-rose-500" aria-label="Excluir ${escapeHtml(item.nome)}"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                    </div>
                </div>
            </div>`;
    }).join('');

    container.innerHTML = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div class="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">${mobileCardsHtml}</div>
            <div class="hidden md:block overflow-x-auto">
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
                            const estAtual = Number(item.estoque_atual ?? 0);
                            const estMin = Number(item.estoque_minimo ?? 5);
                            const isLowStock = estAtual <= estMin;
                            const unit = item.unidade || 'un';

                            return `
                                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                                    <td class="py-3.5 px-4 font-medium">
                                        <div class="flex items-center gap-2">
                                            <span class="font-semibold text-slate-900 dark:text-white">${escapeHtml(item.nome)}</span>
                                            <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 font-normal shrink-0">
                                                ${escapeHtml(unit)}
                                            </span>
                                        </div>
                                    </td>
                                    <td class="py-3.5 px-3">${getCategoryBadge(item.categoria)}</td>
                                    <td class="py-3.5 px-3 text-center">
                                        <div class="inline-flex items-center gap-1.5">
                                            <button type="button" onclick="quickStepItemStock('${item.id}', -1)" class="btn-press w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs transition flex items-center justify-center" title="Reduzir 1" aria-label="Reduzir 1 unidade do estoque de ${escapeHtml(item.nome)}">-</button>
                                            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${isLowStock ? 'bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}" title="Mínimo de Alerta: ${estMin} ${unit}">
                                                ${isLowStock ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>' : ''}
                                                ${formatQty(estAtual, unit)} ${escapeHtml(unit)}
                                            </span>
                                            <button type="button" onclick="quickStepItemStock('${item.id}', 1)" class="btn-press w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs transition flex items-center justify-center" title="Adicionar 1" aria-label="Adicionar 1 unidade ao estoque de ${escapeHtml(item.nome)}">+</button>
                                        </div>
                                    </td>
                                    <td class="py-3.5 px-3 text-center whitespace-nowrap">
                                        ${usage > 0
                                            ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lotus-soft border">${usage} kit(s)</span>`
                                            : `<span class="text-xs text-slate-400">Nenhum</span>`
                                        }
                                    </td>
                                    <td class="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                        <button type="button" onclick="openItemCostHistoryModal('${item.id}')" class="hover:text-lotus-accent transition inline-flex items-center gap-1" title="Ver histórico de evolução de custo">
                                            ${formatCurrency(item.custo)}
                                            ${(item.historico_custos || []).length > 0 ? '<i data-lucide="trending-up" class="w-3.5 h-3.5 text-lotus-accent"></i>' : ''}
                                        </button>
                                    </td>
                                    <td class="py-3.5 px-4 text-right whitespace-nowrap">
                                        <div class="inline-flex items-center gap-1">
                                            <button type="button" onclick="openBaixaInsumoModal('${item.id}')" class="btn-press p-2 rounded-lg hover:bg-amber-500/10 text-amber-500 dark:text-amber-400 transition" title="Registrar Saída / Baixa Avulsa" aria-label="Registrar Saída ou Baixa de ${escapeHtml(item.nome)}">
                                                <i data-lucide="arrow-down-circle" class="w-4 h-4"></i>
                                            </button>
                                            <button type="button" onclick="openInsumoModal('${item.id}')" class="btn-press p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition" title="Editar Insumo" aria-label="Editar ${escapeHtml(item.nome)}">
                                                <i data-lucide="pencil" class="w-4 h-4"></i>
                                            </button>
                                            <button type="button" onclick="duplicateCatalogItem('${item.id}')" class="btn-press p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition" title="Duplicar" aria-label="Duplicar ${escapeHtml(item.nome)}">
                                                <i data-lucide="copy" class="w-4 h-4"></i>
                                            </button>
                                            <button type="button" onclick="confirmDeleteItem('${item.id}')" class="btn-press p-2 rounded-lg hover:bg-rose-500/10 text-rose-500 dark:text-rose-400 transition" title="Excluir" aria-label="Excluir ${escapeHtml(item.nome)}">
                                                <i data-lucide="trash-2" class="w-4 h-4"></i>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>

            <!-- RODAPÉ & BARRA DE PAGINAÇÃO -->
            <div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div class="flex items-center gap-3">
                    <span>Mostrando <strong>${pag.totalItems === 0 ? 0 : pag.startIdx + 1}–${pag.endIdx}</strong> de <strong>${pag.totalItems}</strong> insumos</span>
                    <div class="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
                        <span class="text-[11px]">Por página:</span>
                        <select onchange="setCatalogPageSize(this.value)" class="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none">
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
            <span>Capital Imobilizado em Estoque: <strong class="text-slate-800 dark:text-slate-200">${formatCurrency(valorTotalInventario)}</strong></span>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();
}

/**
 * Abre o modal assíncrono para cadastrar novo insumo ou editar existente
 */
async function openInsumoModal(editId = null) {
    const isEdit = Boolean(editId);
    const existing = isEdit ? appState.itens.find(i => i.id === editId) : null;

    const values = await openPromptModal({
        title: isEdit ? 'Editar Insumo / Matéria-Prima' : 'Novo Insumo / Matéria-Prima',
        subtitle: isEdit ? `Atualize os parâmetros e custos de "${existing?.nome}"` : 'Cadastre produtos acabados, embalagens, fitas ou brindes para compor seus kits.',
        icon: isEdit ? 'edit-3' : 'package-plus',
        confirmText: isEdit ? 'Salvar Alterações' : 'Cadastrar Insumo',
        fields: [
            { name: 'nome', label: 'Nome do Insumo *', type: 'text', defaultValue: existing?.nome || '', placeholder: 'Ex: Sacola Kraft Personalizada M', required: true },
            { name: 'categoria', label: 'Categoria', type: 'select', defaultValue: existing?.categoria || 'Produto', options: [
                { value: 'Produto', label: 'Produto Acabado' },
                { value: 'Embalagem', label: 'Embalagem' },
                { value: 'Brinde', label: 'Brinde' },
                { value: 'Etiqueta', label: 'Etiqueta / Tag' },
                { value: 'Outro', label: 'Outro Insumo' }
            ]},
            { name: 'unidade', label: 'Unidade de Medida', type: 'select', defaultValue: existing?.unidade || 'un', options: [
                { value: 'un', label: 'un (Unidade)' },
                { value: 'm', label: 'm (Metros)' },
                { value: 'cm', label: 'cm (Centímetros)' },
                { value: 'g', label: 'g (Gramas)' },
                { value: 'kg', label: 'kg (Quilogramas)' },
                { value: 'ml', label: 'ml (Mililitros)' }
            ]},
            { name: 'custo', label: 'Custo Unitário (R$) *', type: 'number', defaultValue: existing ? existing.custo : 0, min: 0, step: 0.01, required: true },
            { name: 'estoque_atual', label: 'Estoque Físico Atual', type: 'number', defaultValue: existing ? existing.estoque_atual : 10, min: 0, step: 0.01 },
            { name: 'estoque_minimo', label: 'Estoque Mínimo de Alerta', type: 'number', defaultValue: existing ? existing.estoque_minimo : 5, min: 0, step: 0.01 }
        ]
    });

    if (!values || !values.nome) return;

    const nome = values.nome.trim();
    const categoria = values.categoria || 'Produto';
    const unidade = values.unidade || 'un';
    const custo = Math.max(0, Number(values.custo) || 0);
    const estoque_atual = Math.max(0, Number(values.estoque_atual) || 0);
    const estoque_minimo = Math.max(0, Number(values.estoque_minimo) || 0);

    if (isEdit && existing) {
        const sensitivityReport = typeof analyzeItemCostSensitivity === 'function'
            ? analyzeItemCostSensitivity(editId, custo, nome, unidade)
            : null;

        if (typeof recordItemCostHistory === 'function' && Math.abs(custo - Number(existing.custo)) > 0.001) {
            recordItemCostHistory(existing, custo, 'Edição Manual');
        }
        existing.nome = nome;
        existing.categoria = categoria;
        existing.unidade = unidade;
        existing.custo = custo;
        existing.estoque_atual = estoque_atual;
        existing.estoque_minimo = estoque_minimo;

        saveState(true);
        renderItensList();
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderKitsCards === 'function') renderKitsCards();

        if (sensitivityReport && typeof openSensitivityModal === 'function') {
            const decision = await openSensitivityModal(sensitivityReport);
            if (decision && decision.action === 'update_snapshots') {
                const count = applyMassSnapshotUpdate(sensitivityReport, decision.selectedIds, false);
                showToast(`Insumo salvo e custos congelados atualizados em ${count} kit(s)!`);
            } else if (decision && decision.action === 'update_both') {
                const count = applyMassSnapshotUpdate(sensitivityReport, decision.selectedIds, true);
                showToast(`Custos e preços sugeridos aplicados em ${count} kit(s)!`);
            } else {
                showToast('Insumo atualizado no catálogo (snapshots mantidos congelados).', 'info');
            }
        } else {
            showToast('Insumo atualizado com sucesso!');
        }
    } else {
        const newItem = {
            id: generateId('item'),
            nome,
            categoria,
            unidade,
            custo,
            estoque_atual,
            estoque_minimo
        };
        appState.itens.unshift(newItem);
        saveState(true);
        renderItensList();
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        showToast('Novo insumo cadastrado com sucesso!');
    }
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

