/**
 * ============================================================================
 * Sistema Lótus - Modais de Catálogo, Ajuste Auditável de Saldo & Ações em Lote
 * Arquivo: js/catalog-modals.js (< 330 linhas)
 * ============================================================================
 */

async function openInsumoModal(editId = null, opts = {}) {
    const isEdit = Boolean(editId);
    const existing = isEdit ? appState.itens.find(i => i.id === editId) : null;
    const defaultAvulso = existing ? (existing.vendavel_avulso ? 'sim' : 'nao') : (opts.defaultVendavel ? 'sim' : 'nao');

    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    const catOptions = typeof getCategorySelectOptions === 'function'
        ? getCategorySelectOptions(false)
        : [{ value: 'Géis & Lubrificantes', label: 'Géis & Lubrificantes' }, { value: 'Embalagem', label: 'Embalagem' }, { value: 'Outro', label: 'Outro' }];

    const fields = [
        { name: 'nome', label: 'Nome do Item *', type: 'text', defaultValue: existing?.nome || '', placeholder: 'Ex: Gel Beijável Morango 60g', required: true, fullWidth: true },
        { name: 'categoria', label: 'Categoria', type: 'select', defaultValue: existing?.categoria || 'Géis & Lubrificantes', options: catOptions, allowCustomNew: true },
        { name: 'marca', label: 'Marca / Fornecedor', type: 'text', defaultValue: existing?.marca || '', placeholder: 'Ex: INTT, Hot Flowers, Sexy Fantasy', list: 'lotus-suppliers-datalist' },
        { name: 'unidade', label: 'Unidade de Medida', type: 'select', defaultValue: existing?.unidade || 'un', options: [
            { value: 'un', label: 'un (Unidade)' }, { value: 'm', label: 'm (Metros)' },
            { value: 'cm', label: 'cm (Centímetros)' }, { value: 'g', label: 'g (Gramas)' },
            { value: 'kg', label: 'kg (Quilogramas)' }, { value: 'ml', label: 'ml (Mililitros)' }
        ]},
        { name: 'custo', label: 'Custo Unitário (R$) *', type: 'number', defaultValue: existing ? existing.custo : 0, min: 0, step: 0.01, required: true }
    ];
    if (!isEdit) {
        fields.push({ name: 'estoque_atual', label: 'Estoque Físico Inicial', type: 'number', defaultValue: 10, min: 0, step: 0.01 });
    }
    fields.push(
        { name: 'estoque_minimo', label: 'Estoque Mínimo de Alerta', type: 'number', defaultValue: existing ? existing.estoque_minimo : 5, min: 0, step: 0.01 },
        { name: 'vendavel_avulso', label: 'Também vendável avulso?', type: 'select', defaultValue: defaultAvulso, options: [{ value: 'nao', label: 'Não (Apenas insumo interno)' }, { value: 'sim', label: 'Sim (Vender unidade avulsa)' }] },
        { name: 'preco_venda', label: 'Preço Venda Avulsa (R$)', type: 'number', defaultValue: existing ? (existing.preco_venda || 0) : 0, min: 0, step: 0.01 },
        { name: 'tipo_comissao', label: 'Tipo Comissão Avulsa', type: 'select', defaultValue: existing?.tipo_comissao || 'percentual', options: [{ value: 'percentual', label: 'Percentual (%)' }, { value: 'fixo', label: 'Valor Fixo (R$)' }] },
        { name: 'valor_comissao', label: 'Comissão Avulsa (% ou R$)', type: 'number', defaultValue: existing ? (existing.valor_comissao || 0) : 5, min: 0, step: 0.1 }
    );

    const values = await openPromptModal({
        title: isEdit ? 'Editar Insumo / Produto' : (opts.defaultVendavel ? 'Novo Produto Avulso' : 'Novo Insumo / Produto'),
        subtitle: isEdit ? `Saldo físico atual: ${formatQty(existing?.estoque_atual || 0, existing?.unidade)} ${existing?.unidade || 'un'} (use "Ajustar Saldo" para alterar com auditoria)` : 'Cadastre matérias-primas ou habilite venda avulsa sobre o mesmo estoque.',
        icon: isEdit ? 'edit-3' : 'package-plus',
        confirmText: isEdit ? 'Salvar Alterações' : 'Cadastrar Item',
        size: 'xl',
        twoColumns: true,
        showSideCalcToggle: true,
        fields,
        validate: (v) => (v.vendavel_avulso === 'sim' && !(Number(v.preco_venda) > 0)) ? 'Informe um Preço de Venda Avulsa maior que R$ 0,00.' : null
    });

    if (!values || !values.nome) return;
    const nome = values.nome.trim();
    const categoria = values.categoria || 'Géis & Lubrificantes';
    const marca = String(values.marca || '').trim();
    const unidade = values.unidade || 'un';
    const custo = Math.max(0, Number(values.custo) || 0);
    const estoque_minimo = Math.max(0, Number(values.estoque_minimo) || 0);
    const vendavel_avulso = values.vendavel_avulso === 'sim';
    const preco_venda = Math.max(0, Number(values.preco_venda) || 0);
    if (vendavel_avulso && preco_venda <= 0) { showToast('Informe um Preço de Venda Avulsa maior que R$ 0,00.', 'error'); return; }
    const tipo_comissao = values.tipo_comissao === 'fixo' ? 'fixo' : 'percentual';
    const valor_comissao = Math.max(0, Number(values.valor_comissao) || 0);

    if (isEdit && existing) {
        const sensitivityReport = typeof analyzeItemCostSensitivity === 'function' ? analyzeItemCostSensitivity(editId, custo, nome, unidade) : null;
        if (typeof recordItemCostHistory === 'function' && Math.abs(custo - Number(existing.custo)) > 0.001) recordItemCostHistory(existing, custo, 'Edição Manual');
        existing.nome = nome; existing.categoria = categoria; existing.marca = marca; existing.unidade = unidade;
        existing.custo = custo; existing.estoque_minimo = estoque_minimo;
        existing.vendavel_avulso = vendavel_avulso; existing.preco_venda = preco_venda;
        existing.tipo_comissao = tipo_comissao; existing.valor_comissao = valor_comissao;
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
        const estoque_atual = Math.max(0, Number(values.estoque_atual) || 0);
        const newItem = { id: generateId('item'), nome, categoria, marca, unidade, custo, estoque_atual, estoque_minimo, vendavel_avulso, preco_venda, tipo_comissao, valor_comissao };
        appState.itens.unshift(newItem);
        saveState(true);
        renderItensList();
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderKitsCards === 'function') renderKitsCards();
        showToast(vendavel_avulso ? 'Produto avulso cadastrado com sucesso!' : 'Novo insumo cadastrado com sucesso!');
    }
}

function openNewProdutoAvulsoModal() { return openInsumoModal(null, { defaultVendavel: true }); }
function openNewInsumoModal(id = null) { return openInsumoModal(id); }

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
        return `<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"><span class="font-semibold truncate">${escapeHtml(ch.nome)}</span><span class="shrink-0 whitespace-nowrap">${formatQty(ch.atual, ch.unidade)} &rarr; <strong>${formatQty(ch.novo, ch.unidade)} ${escapeHtml(ch.unidade)}</strong> <span class="font-bold ${cls}">(${sign}${formatQty(ch.delta, ch.unidade)})</span></span></div>`;
    }).join('');
    container.classList.remove('max-w-md', 'max-w-xl', 'max-w-2xl');
    container.classList.add('max-w-lg');
    container.innerHTML = `<div class="space-y-4"><div><h4 class="font-bold text-base">Deseja alterar esses dados?</h4><p class="text-xs text-slate-400 mt-0.5">Revise os ${changes.length} item(ns) ajustado(s) antes de gravar definitivamente no estoque.</p></div><div class="max-h-64 overflow-y-auto space-y-2 pr-1">${rowsHtml}</div><div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800"><button type="button" onclick="closePromptModal(null)" class="lotus-btn-ghost">Continuar Editando</button><button type="button" onclick="executeDiscardPendingStockAdjustments()" class="lotus-btn-secondary text-rose-500">Descartar Tudo</button><button type="button" onclick="executeConfirmPendingStockAdjustments()" class="lotus-btn-primary">Confirmar Alterações</button></div></div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
    return true;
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
    if (typeof saveOrShareTextFile === 'function') saveOrShareTextFile({ filename, content: csvContent, mimeType: 'text/csv;charset=utf-8;', title: 'Catálogo de Insumos Lótus' });
    showToast('Planilha de insumos exportada (.CSV)!', 'success');
}

function exportCatalogCSV() { return exportItensCSV(); }

async function openAdjustItemStockModal(itemId) {
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) return null;
    const unit = item.unidade || 'un';
    const values = await openPromptModal({
        title: `Ajustar Saldo • ${item.nome}`,
        subtitle: `Saldo atual: ${formatQty(item.estoque_atual, unit)} ${unit}. Toda alteração gera registro auditável no Kardex.`,
        icon: 'sliders-horizontal',
        confirmText: 'Registrar Ajuste',
        fields: [
            { name: 'novo_saldo', label: `Novo Saldo Físico (${unit}) *`, type: 'number', defaultValue: Number(item.estoque_atual || 0), min: 0, step: 0.01, required: true },
            { name: 'motivo', label: 'Motivo do Ajuste *', type: 'text', defaultValue: '', placeholder: 'Ex: Contagem de inventário, acerto de perda', required: true }
        ],
        validate: (v) => !String(v.motivo || '').trim() ? 'Informe o motivo do ajuste de saldo.' : null
    });
    if (!values) return null;
    try {
        const reg = recordManualStockAdjustment(itemId, values.novo_saldo, values.motivo);
        if (!reg) { showToast('Saldo mantido sem alterações.', 'info'); return null; }
        showToast(`Saldo de "${item.nome}" ajustado para ${formatQty(reg.saldo_novo, unit)} ${unit}!`);
        if (typeof isLotusDrawerOpen === 'function' && isLotusDrawerOpen() && typeof itemDrawerActiveId !== 'undefined' && itemDrawerActiveId === itemId && typeof openItemProfileDrawer === 'function') {
            openItemProfileDrawer(itemId, { keepTab: true });
        }
        return reg;
    } catch (err) {
        showToast(err.message, 'error');
        return null;
    }
}

async function openBatchChangeCatalogCategoryModal() {
    if (typeof selectedCatalogIds === 'undefined' || selectedCatalogIds.size === 0) return;
    const catOptions = typeof getCategorySelectOptions === 'function' ? getCategorySelectOptions(false) : [{ value: 'Produto', label: 'Produto' }];
    const values = await openPromptModal({
        title: `Alterar Categoria (${selectedCatalogIds.size} item(ns))`,
        subtitle: 'Aplica a categoria escolhida a todos os insumos selecionados.',
        icon: 'tags',
        confirmText: 'Aplicar Categoria',
        fields: [{ name: 'categoria', label: 'Nova Categoria', type: 'select', defaultValue: catOptions[0]?.value || 'Produto', options: catOptions }]
    });
    if (!values || !values.categoria) return;
    const count = applyBatchCategoryToSelected(values.categoria);
    showToast(`Categoria aplicada em ${count} item(ns)!`);
}

function exportSelectedCatalogCSV() {
    if (typeof selectedCatalogIds === 'undefined' || selectedCatalogIds.size === 0) return;
    const items = (appState.itens || []).filter(i => selectedCatalogIds.has(i.id));
    if (items.length === 0) return;
    const headers = ['ID', 'Nome', 'Categoria', 'Fornecedor', 'Unidade', 'Custo Unitário (R$)', 'Estoque Atual', 'Estoque Mínimo', 'Valor Total Estoque (R$)'];
    const rows = items.map(i => [
        `"${i.id}"`, `"${(i.nome || '').replace(/"/g, '""')}"`, `"${i.categoria || 'Outro'}"`, `"${(i.marca || '').replace(/"/g, '""')}"`,
        `"${i.unidade || 'un'}"`, Number(i.custo || 0).toFixed(2).replace('.', ','), Number(i.estoque_atual || 0),
        Number(i.estoque_minimo ?? 5), (Number(i.custo || 0) * Number(i.estoque_atual || 0)).toFixed(2).replace('.', ',')
    ].join(';'));
    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const filename = `lotus_insumos_selecao_${new Date().toISOString().slice(0, 10)}.csv`;
    if (typeof saveOrShareTextFile === 'function') saveOrShareTextFile({ filename, content: csvContent, mimeType: 'text/csv;charset=utf-8;', title: 'Seleção de Insumos Lótus' });
    showToast(`${items.length} insumo(s) exportado(s) em CSV!`);
}

function openShoppingListForSelectedItems() {
    if (typeof selectedCatalogIds === 'undefined' || selectedCatalogIds.size === 0) return openShoppingListModal();
    const selItems = (appState.itens || []).filter(i => selectedCatalogIds.has(i.id)).map(i => {
        const estAtual = Math.max(0, Number(i.estoque_atual) || 0);
        const estMin = Math.max(0, Number(i.estoque_minimo ?? 5));
        const falta = Math.max(1, Number(((estMin * 2) - estAtual).toFixed(2)));
        const custo = Math.max(0, Number(i.custo) || 0);
        return { item_id: i.id, nome: i.nome, categoria: i.categoria || 'Outro', unidade: i.unidade || 'un', estoque_atual: estAtual, estoque_minimo: estMin, falta, custo_unit: custo, custo_estimado: Number((falta * custo).toFixed(2)) };
    });
    const totalCusto = Number(selItems.reduce((acc, it) => acc + it.custo_estimado, 0).toFixed(2));
    return openShoppingListModal({ items: selItems, totalCusto, title: 'Lista de Compras (Seleção)' });
}

function openNovaCompraFromShoppingList() {
    const { items } = getCriticalShoppingList();
    if (typeof closePromptModal === 'function') closePromptModal(null);
    if (items.length === 0) { showToast('Nenhum insumo em alerta crítico para repor.', 'info'); return; }
    if (typeof openNovaCompraModal === 'function') openNovaCompraModal(items.map(i => ({ item_id: i.item_id, quantidade: i.falta, custo_unitario: i.custo_unit })));
}

function openShoppingListModal(customData = null) {
    const { items, totalCusto } = customData || getCriticalShoppingList();
    const titleTxt = customData?.title || 'Lista de Compras (Faltantes)';
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const listHtml = items.length === 0
        ? `<div class="py-8 text-center space-y-2"><i data-lucide="check-circle-2" class="w-10 h-10 text-emerald-500 mx-auto"></i><p class="text-sm font-bold text-emerald-500">Estoque 100% saudável!</p><p class="text-xs text-slate-400">Nenhum insumo está abaixo ou no limite do estoque mínimo.</p></div>`
        : items.map(it => `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"><div class="min-w-0 flex-1"><span class="font-bold text-slate-800 dark:text-slate-100 block truncate">${escapeHtml(it.nome)}</span><span class="text-[11px] text-slate-400">Atual: <strong class="text-amber-500">${formatQty(it.estoque_atual, it.unidade)}</strong> • Mín: ${formatQty(it.estoque_minimo, it.unidade)} ${escapeHtml(it.unidade)}</span></div><div class="text-right shrink-0"><span class="block font-bold text-lotus-accent">Repor ${formatQty(it.falta, it.unidade)} ${escapeHtml(it.unidade)}</span><span class="text-[11px] text-slate-400">${formatCurrency(it.custo_estimado)}</span></div></div>`).join('');

    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-2xl');
    container.classList.add('max-w-xl');
    container.innerHTML = `<div class="space-y-4"><div class="flex items-start justify-between gap-3"><div><h4 class="font-bold text-base flex items-center gap-2"><i data-lucide="shopping-cart" class="w-5 h-5 text-lotus-accent"></i> ${escapeHtml(titleTxt)}</h4><p class="text-xs text-slate-400 mt-0.5">${items.length} insumo(s) • Investimento est.: <strong class="text-slate-800 dark:text-white">${formatCurrency(totalCusto)}</strong></p></div><button type="button" onclick="closePromptModal(null)" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="max-h-72 overflow-y-auto space-y-2 pr-1">${listHtml}</div><div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"><button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Fechar</button>${items.length > 0 ? `<button type="button" onclick="dispatchShoppingListWhatsApp()" class="lotus-btn-secondary text-emerald-500"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WhatsApp</button><button type="button" onclick="openNovaCompraFromShoppingList()" class="lotus-btn-primary"><i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i> Lançar Compra</button>` : ''}</div></div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function confirmDeleteItem(id) {
    const item = appState.itens.find(i => i.id === id);
    if (!item) return;
    const usage = getItemUsageCount(id);
    const warning = usage > 0
        ? `Atenção: Este insumo é utilizado na ficha técnica de ${usage} kit(s). Os snapshots dos kits continuarão salvos, mas ele deixará de estar disponível para novas composições.`
        : 'Tem certeza que deseja remover este insumo do catálogo?';

    openCustomModal(`Excluir "${item.nome}"?`, warning, () => {
        const removedIdx = appState.itens.findIndex(i => i.id === id);
        const snapshot = JSON.parse(JSON.stringify(item));
        appState.itens = appState.itens.filter(i => i.id !== id);
        if (typeof clearPendingStockForItem === 'function') clearPendingStockForItem(id);
        if (typeof selectedCatalogIds !== 'undefined') selectedCatalogIds.delete(id);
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
    });
}
