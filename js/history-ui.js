/**
 * ============================================================================
 * Sistema Lótus - Histórico de Movimentações (Interface & Modais)
 * Arquivo: js/history-ui.js (< 350 linhas)
 * ============================================================================
 */

var draftCompraItens = []; // [{ item_id, quantidade, custo_unitario }]
var historySearchTerm = '';

function handleHistorySearch(val) {
    historySearchTerm = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : (val || '').toLowerCase().trim();
    renderHistoryView();
}

function setHistoryTab(tab) {
    historyActiveTab = tab;
    const btnEntradas = document.getElementById('btn-history-tab-entradas');
    const btnSaidas = document.getElementById('btn-history-tab-saidas');
    const isEntrada = tab === 'entradas';

    if (btnEntradas) {
        btnEntradas.className = isEntrada
            ? 'px-4 py-2 rounded-xl text-xs font-bold transition bg-lotus-accent text-white shadow-sm'
            : 'px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition';
    }
    if (btnSaidas) {
        btnSaidas.className = !isEntrada
            ? 'px-4 py-2 rounded-xl text-xs font-bold transition bg-lotus-accent text-white shadow-sm'
            : 'px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition';
    }
    renderHistoryView();
}

function renderHistoryView() {
    const container = document.getElementById('history-content-container');
    if (!container) return;
    if (historyActiveTab === 'entradas') renderComprasHistory(container);
    else renderBaixasHistory(container);
    if (window.lucide) window.lucide.createIcons();
}

function renderComprasHistory(container) {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => (s || '').toLowerCase().trim());
    let compras = appState.historico_compras || [];
    if (historySearchTerm) {
        compras = compras.filter(c => {
            if (norm(c.fornecedor || '').includes(historySearchTerm)) return true;
            return (c.itens || []).some(i => norm(i.nome || '').includes(historySearchTerm));
        });
    }

    if (compras.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="shopping-bag" class="w-7 h-7"></i></div>
                <h4 class="font-bold text-base">${historySearchTerm ? 'Nenhuma compra encontrada' : 'Nenhuma compra registrada'}</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">${historySearchTerm ? 'Tente buscar por outro termo ou limpe o campo de busca.' : 'Lance compras de insumos para alimentar o estoque físico e registrar os custos pagos.'}</p>
                ${!historySearchTerm ? `
                    <button type="button" onclick="openNovaCompraModal()" class="btn-press px-5 py-2.5 rounded-xl bg-lotus-accent text-white text-xs font-semibold shadow-sm inline-flex items-center gap-2">
                        <i data-lucide="plus" class="w-4 h-4"></i> Registrar Primeira Compra
                    </button>
                ` : ''}
            </div>`;
        return;
    }

    const totalInvestido = compras.filter(c => !c.estornado).reduce((acc, c) => acc + (Number(c.valor_total) || 0), 0);
    const summaryHtml = `<div class="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex justify-between items-center mb-3"><span class="text-slate-500 dark:text-slate-400 font-medium">Investimento em Compras Ativas:</span><strong class="text-emerald-500 text-sm font-bold">${formatCurrency(totalInvestido)}</strong></div>`;

    container.innerHTML = summaryHtml + `<div class="space-y-3">` + compras.map(c => {
        const dateStr = new Date(c.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const itemsHtml = (c.itens || []).map(i => `
            <div class="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex justify-between items-center">
                <div class="min-w-0 pr-2"><span class="font-medium block truncate">${escapeHtml(i.nome)}</span><span class="text-[10px] text-slate-400">${formatCurrency(i.custo_unitario)} / ${i.unidade || 'un'}</span></div>
                <span class="font-bold shrink-0 text-slate-700 dark:text-slate-300">${formatQty(i.quantidade, i.unidade)}</span>
            </div>`).join('');

        return `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div class="flex items-center gap-2"><span class="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 text-[11px] font-bold">📥 ENTRADA</span><h4 class="font-bold text-sm">${escapeHtml(c.fornecedor)}</h4></div>
                    <div class="flex items-center gap-3 text-xs"><span class="text-slate-400">${dateStr}</span><span class="text-base font-bold text-slate-900 dark:text-white">${formatCurrency(c.valor_total)}</span></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">${itemsHtml}</div>
            </div>`;
    }).join('') + `</div>`;
}

function renderBaixasHistory(container) {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => (s || '').toLowerCase().trim());
    let baixas = appState.historico_baixas || [];
    if (historySearchTerm) {
        baixas = baixas.filter(b => {
            if (norm(b.descricao || '').includes(historySearchTerm)) return true;
            if (norm(b.motivo || '').includes(historySearchTerm)) return true;
            return (b.itens || []).some(i => norm(i.nome || '').includes(historySearchTerm));
        });
    }

    if (baixas.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="arrow-down-circle" class="w-7 h-7"></i></div>
                <h4 class="font-bold text-base">${historySearchTerm ? 'Nenhuma movimentação encontrada' : 'Nenhuma saída ou baixa registrada'}</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1">${historySearchTerm ? 'Tente buscar por outro termo ou limpe o campo de busca.' : 'Baixas avulsas de matérias-primas, vendas de kits prontos e lotes produzidos aparecerão aqui.'}</p>
            </div>`;
        return;
    }

    const ativas = baixas.filter(b => !b.estornado).length;
    const summaryHtml = `<div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs flex justify-between items-center mb-3"><span class="text-slate-500 dark:text-slate-400 font-medium">Saídas e Montagens Ativas:</span><strong class="text-lotus-accent text-sm font-bold">${ativas} registro(s)</strong></div>`;

    container.innerHTML = summaryHtml + `<div class="space-y-3">` + baixas.map(b => {
        const dateStr = new Date(b.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const isEstornado = Boolean(b.estornado);
        let badgeClass = 'bg-rose-500/10 text-rose-500';
        if (b.tipo === 'montagem_kit') badgeClass = 'bg-blue-500/10 text-blue-500';
        else if (b.tipo === 'venda_kit') badgeClass = 'bg-lotus-soft text-lotus-accent';

        const itensStr = (b.itens || []).map(i => `<strong>${formatQty(i.quantidade, i.unidade)}</strong> de ${escapeHtml(i.nome)}`).join(', ');

        return `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isEstornado ? 'opacity-60 border-dashed border-slate-300 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800'} shadow-sm space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div class="flex items-center gap-2">
                        <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${badgeClass}">${b.motivo || 'Saída'}</span>
                        <h4 class="font-bold text-sm">${escapeHtml(b.descricao)}</h4>
                        ${isEstornado ? `<span class="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] text-slate-500 font-bold uppercase">Estornado</span>` : ''}
                    </div>
                    <div class="flex items-center gap-3 text-xs">
                        <span class="text-slate-400">${dateStr}</span>
                        ${!isEstornado ? `
                            <button type="button" onclick="confirmarEstornoBaixa('${b.id}')" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 hover:text-rose-500 text-xs font-semibold transition flex items-center gap-1">
                                <i data-lucide="rotate-ccw" class="w-3 h-3"></i> Estornar
                            </button>` : ''}
                    </div>
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400">Itens movimentados: ${itensStr}</div>
            </div>`;
    }).join('') + `</div>`;
}

function confirmarEstornoBaixa(baixaId) {
    openCustomModal(
        'Estornar Movimentação?',
        'Esta ação devolverá com segurança as matérias-primas e kits ao estoque físico.',
        () => {
            try {
                estornarBaixa(baixaId);
                showToast('Movimentação estornada com sucesso!', 'info');
                return true;
            } catch (err) {
                showToast(err.message, 'error');
                return false;
            }
        }
    );
}

function openNovaCompraModal(prefillItens = null) {
    draftCompraItens = [];
    if (Array.isArray(prefillItens) && prefillItens.length > 0) {
        draftCompraItens = prefillItens.map(item => ({
            item_id: item.item_id,
            quantidade: Math.max(0.1, Number(item.quantidade) || 1),
            custo_unitario: Number(item.custo_unitario || 0)
        }));
    }

    const fornInput = document.getElementById('compra-fornecedor');
    if (fornInput) fornInput.value = '';
    renderDraftCompraItems();
    populateCompraInsumosSelect();

    const backdrop = document.getElementById('nova-compra-modal-backdrop');
    if (backdrop) {
        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
    }
    if (window.lucide) window.lucide.createIcons();
}

function closeNovaCompraModal() {
    const backdrop = document.getElementById('nova-compra-modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
    draftCompraItens = [];
}

function populateCompraInsumosSelect() {
    const select = document.getElementById('compra-select-insumo');
    if (!select) return;
    select.innerHTML = `<option value="">Selecione um insumo para adicionar à compra...</option>` +
        appState.itens.map(i => `<option value="${i.id}">${escapeHtml(i.nome)} (${formatCurrency(i.custo)}/${i.unidade || 'un'})</option>`).join('');
}

function addInsumoToDraftCompra() {
    const select = document.getElementById('compra-select-insumo');
    const itemId = select?.value;
    if (!itemId) return;

    const catItem = appState.itens.find(i => i.id === itemId);
    if (!catItem) return;

    const existing = draftCompraItens.find(d => d.item_id === itemId);
    if (existing) {
        existing.quantidade += 1;
    } else {
        draftCompraItens.push({ item_id: catItem.id, quantidade: 1, custo_unitario: Number(catItem.custo) });
    }
    if (select) select.value = '';
    renderDraftCompraItems();
}

function renderDraftCompraItems() {
    const container = document.getElementById('compra-modal-items-container');
    const totalEl = document.getElementById('compra-total-preview');
    if (!container) return;

    let total = 0;
    draftCompraItens.forEach(d => { total += (d.quantidade * d.custo_unitario); });
    if (totalEl) totalEl.textContent = formatCurrency(total);

    if (draftCompraItens.length === 0) {
        container.innerHTML = `<p class="text-xs text-slate-400 py-4 text-center">Nenhum item adicionado à compra ainda.</p>`;
        return;
    }

    container.innerHTML = draftCompraItens.map((entry, idx) => {
        const item = appState.itens.find(i => i.id === entry.item_id);
        const subtotal = entry.quantidade * entry.custo_unitario;
        return `
            <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs gap-2">
                <span class="font-semibold flex-1 truncate">${escapeHtml(item?.nome || 'Insumo')}</span>
                <div class="flex items-center gap-2 shrink-0">
                    <input type="number" step="0.1" min="0.01" value="${entry.quantidade}" onchange="updateDraftCompraItem(${idx}, 'qtd', this.value)" class="w-16 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center font-bold" title="Quantidade">
                    <span class="text-slate-400 text-[11px]">${item?.unidade || 'un'}</span>
                    <input type="number" step="0.01" min="0" value="${entry.custo_unitario.toFixed(2)}" onchange="updateDraftCompraItem(${idx}, 'custo', this.value)" class="w-20 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-bold" title="Custo Unitário">
                    <span class="w-16 text-right font-bold">${formatCurrency(subtotal)}</span>
                    <button type="button" onclick="removeDraftCompraItem(${idx})" class="text-slate-400 hover:text-rose-500"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
                </div>
            </div>`;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
}

function updateDraftCompraItem(idx, field, val) {
    if (!draftCompraItens[idx]) return;
    if (field === 'qtd') draftCompraItens[idx].quantidade = Math.max(0.01, Number(val) || 1);
    if (field === 'custo') draftCompraItens[idx].custo_unitario = Math.max(0, Number(val) || 0);
    renderDraftCompraItems();
}

function removeDraftCompraItem(idx) {
    draftCompraItens.splice(idx, 1);
    renderDraftCompraItems();
}

function salvarNovaCompra() {
    const fornecedor = document.getElementById('compra-fornecedor')?.value.trim();
    if (!fornecedor) return showToast('Informe o nome do fornecedor.', 'error');
    if (draftCompraItens.length === 0) return showToast('Adicione ao menos um insumo à compra.', 'error');

    try {
        registrarEntradaCompra({ fornecedor, itens: draftCompraItens });
        showToast('Compra registrada e estoque atualizado com sucesso!');
        closeNovaCompraModal();
        renderHistoryView();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

/**
 * Modais de Ação Rápida de Estoque
 */
function openBaixaInsumoModal(itemId) {
    const item = appState.itens.find(i => i.id === itemId);
    if (!item) return;

    const modalBackdrop = document.getElementById('baixa-insumo-modal-backdrop');
    const titleEl = document.getElementById('baixa-insumo-modal-title');
    const estoqueEl = document.getElementById('baixa-insumo-saldo-disp');
    const idInput = document.getElementById('baixa-insumo-id');
    const qtyInput = document.getElementById('baixa-insumo-qty');
    const descInput = document.getElementById('baixa-insumo-desc');

    if (titleEl) titleEl.textContent = `Registrar Saída: ${item.nome}`;
    if (estoqueEl) estoqueEl.textContent = `${formatQty(item.estoque_atual, item.unidade)}`;
    if (idInput) idInput.value = item.id;
    if (qtyInput) {
        qtyInput.value = '1';
        qtyInput.max = String(item.estoque_atual);
    }
    if (descInput) descInput.value = '';

    if (modalBackdrop) {
        modalBackdrop.classList.remove('hidden');
        modalBackdrop.classList.add('flex');
    }
}

function closeBaixaInsumoModal() {
    const modalBackdrop = document.getElementById('baixa-insumo-modal-backdrop');
    if (modalBackdrop) {
        modalBackdrop.classList.add('hidden');
        modalBackdrop.classList.remove('flex');
    }
}

function confirmarBaixaInsumo() {
    const itemId = document.getElementById('baixa-insumo-id')?.value;
    const qty = Math.max(0.01, Number(document.getElementById('baixa-insumo-qty')?.value) || 0);
    const motivo = document.getElementById('baixa-insumo-motivo')?.value || 'Consumo Interno';
    const desc = document.getElementById('baixa-insumo-desc')?.value.trim();

    try {
        registrarBaixaInsumo({ item_id: itemId, quantidade: qty, motivo, descricao: desc });
        showToast('Baixa de insumo registrada com sucesso!');
        closeBaixaInsumoModal();
        if (typeof renderCatalogTable === 'function') renderCatalogTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openMontarKitModal(kitId) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) return;
    const cap = typeof getKitProductionCapacity === 'function' ? getKitProductionCapacity(kit) : { maxKits: 0 };

    if (cap.maxKits <= 0) {
        showToast(`Não há saldo suficiente de insumos para montar este kit agora.`, 'error');
        return;
    }

    const backdrop = document.getElementById('montar-kit-modal-backdrop');
    const titleEl = document.getElementById('montar-kit-modal-title');
    const maxEl = document.getElementById('montar-kit-modal-max');
    const kitIdInput = document.getElementById('montar-kit-id');
    const qtyInput = document.getElementById('montar-kit-qty');

    if (titleEl) titleEl.textContent = `Montar Kit: ${kit.nome}`;
    if (maxEl) maxEl.textContent = `${cap.maxKits} un disponíveis no catálogo`;
    if (kitIdInput) kitIdInput.value = kit.id;
    if (qtyInput) {
        qtyInput.value = '1';
        qtyInput.max = String(cap.maxKits);
    }

    if (backdrop) {
        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
    }
}

function closeMontarKitModal() {
    const backdrop = document.getElementById('montar-kit-modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
}

function confirmarMontagemKit() {
    const kitId = document.getElementById('montar-kit-id')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('montar-kit-qty')?.value) || 1));

    try {
        montarKitsProntos(kitId, qty);
        showToast(`${qty} kit(s) montado(s) e adicionado(s) à prateleira!`);
        closeMontarKitModal();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openBaixarKitProntoModal(kitId) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) return;
    const saldo = Number(kit.estoque_pronto || 0);

    if (saldo <= 0) {
        showToast(`Não há kits prontos montados em prateleira para este modelo.`, 'error');
        return;
    }

    const backdrop = document.getElementById('baixar-kit-modal-backdrop');
    const titleEl = document.getElementById('baixar-kit-modal-title');
    const saldoEl = document.getElementById('baixar-kit-modal-saldo');
    const kitIdInput = document.getElementById('baixar-kit-id');
    const qtyInput = document.getElementById('baixar-kit-qty');

    if (titleEl) titleEl.textContent = `Baixa de Kits Prontos: ${kit.nome}`;
    if (saldoEl) saldoEl.textContent = `${saldo} un montadas em prateleira`;
    if (kitIdInput) kitIdInput.value = kit.id;
    if (qtyInput) {
        qtyInput.value = '1';
        qtyInput.max = String(saldo);
    }

    if (backdrop) {
        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
    }
}

function closeBaixarKitProntoModal() {
    const backdrop = document.getElementById('baixar-kit-modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
}

function confirmarBaixaKitPronto() {
    const kitId = document.getElementById('baixar-kit-id')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('baixar-kit-qty')?.value) || 1));
    const motivo = document.getElementById('baixar-kit-motivo')?.value || 'Venda Direta';

    try {
        baixarKitsProntos(kitId, qty, motivo);
        showToast(`Saída de ${qty} kit(s) registrada com sucesso!`);
        closeBaixarKitProntoModal();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    } catch (err) {
        showToast(err.message, 'error');
    }
}
