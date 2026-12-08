/**
 * ============================================================================
 * Sistema Lótus - Modais de Movimentação (Nova Compra, Baixas & Montagem)
 * Arquivo: js/history-modals.js (< 320 linhas)
 * ============================================================================
 */

var draftCompraItens = []; // [{ item_id, quantidade, custo_unitario }]

function openNovaCompraModal(prefillItens = null) {
    draftCompraItens = [];
    if (Array.isArray(prefillItens) && prefillItens.length > 0) {
        draftCompraItens = prefillItens.map(item => ({
            item_id: item.item_id,
            quantidade: Math.max(0.01, Number(item.quantidade) || 1),
            custo_unitario: Number(item.custo_unitario || 0)
        }));
    }

    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    const fornInput = document.getElementById('compra-fornecedor');
    if (fornInput) fornInput.value = '';
    const searchInput = document.getElementById('compra-search-insumo');
    if (searchInput) searchInput.value = '';
    const modoEl = document.getElementById('compra-modo-custo');
    if (modoEl) modoEl.value = 'ultimo';

    renderDraftCompraItems();
    populateCompraInsumosSelect('');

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

function populateCompraInsumosSelect(searchTerm = '') {
    const select = document.getElementById('compra-select-insumo');
    if (!select) return;

    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const term = norm(searchTerm);
    const items = term
        ? appState.itens.filter(i => norm(i.nome).includes(term) || norm(i.categoria).includes(term))
        : appState.itens;

    if (items.length === 0) {
        select.innerHTML = `<option value="">${term ? 'Nenhum insumo encontrado na busca...' : 'Nenhum insumo cadastrado...'}</option>`;
        return;
    }

    const optionsHtml = items.map(i =>
        `<option value="${i.id}">${escapeHtml(i.nome)} (${formatCurrency(i.custo)}/${i.unidade || 'un'})</option>`
    ).join('');

    if (term) {
        select.innerHTML = optionsHtml;
        select.value = items[0].id;
    } else {
        select.innerHTML = `<option value="">Selecione um insumo para adicionar à compra...</option>` + optionsHtml;
    }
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
    const searchInput = document.getElementById('compra-search-insumo');
    if (searchInput && searchInput.value) {
        searchInput.value = '';
        populateCompraInsumosSelect('');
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
            <div class="flex flex-wrap sm:flex-nowrap items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs gap-2">
                <span class="font-semibold flex-1 min-w-[140px] truncate">${escapeHtml(item?.nome || 'Insumo')}</span>
                <div class="flex items-center gap-2 shrink-0">
                    <input type="number" step="any" min="0.01" value="${entry.quantidade}" onchange="updateDraftCompraItem(${idx}, 'qtd', this.value)" class="w-16 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center font-bold focus-lotus" title="Quantidade">
                    <span class="text-slate-400 text-[11px]">${item?.unidade || 'un'}</span>
                    <input type="number" step="0.01" min="0" value="${entry.custo_unitario.toFixed(2)}" onchange="updateDraftCompraItem(${idx}, 'custo', this.value)" class="w-20 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-bold focus-lotus" title="Custo Unitário">
                    <span class="w-16 text-right font-bold">${formatCurrency(subtotal)}</span>
                    <button type="button" onclick="removeDraftCompraItem(${idx})" class="text-slate-400 hover:text-rose-500 p-1"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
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

    const modoCusto = document.getElementById('compra-modo-custo')?.value || 'ultimo';
    try {
        registrarEntradaCompra({ fornecedor, itens: draftCompraItens, modo_custo: modoCusto });
        showToast('Compra registrada e estoque atualizado com sucesso!');
        closeNovaCompraModal();
        renderHistoryView();
        const pending = (typeof window !== 'undefined' && Array.isArray(window.__pendingSensitivityReports)) ? window.__pendingSensitivityReports : [];
        if (typeof window !== 'undefined') window.__pendingSensitivityReports = [];
        if (pending.length > 0 && typeof runSensitivityQueue === 'function') runSensitivityQueue(pending);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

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
        if (typeof renderItensList === 'function') renderItensList();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function getKitAssemblyDeficits(kitId, qty) {
    const kit = appState.kits.find(k => k.id === kitId);
    const qtd = Math.max(1, Math.floor(Number(qty) || 1));
    if (!kit) return { kit: null, qty: qtd, deficits: [], totalCustoFalta: 0 };

    const deficits = [];
    let totalCustoFalta = 0;

    (kit.itens_snapshot || []).forEach(snap => {
        const catItem = appState.itens.find(i => i.id === snap.item_id) ||
            appState.itens.find(i => i.nome === snap.nome_snapshot);
        const nec = Number((Number(snap.quantidade || 0) * qtd).toFixed(2));
        const disp = Math.max(0, Number(catItem?.estoque_atual || 0));
        if (disp < nec) {
            const falta = Number((nec - disp).toFixed(2));
            const custoUnit = Number(catItem?.custo ?? snap.custo_unitario_snapshot) || 0;
            const custoFalta = Number((falta * custoUnit).toFixed(2));
            totalCustoFalta += custoFalta;
            deficits.push({
                item_id: catItem?.id || snap.item_id,
                nome: catItem?.nome || snap.nome_snapshot,
                unidade: catItem?.unidade || snap.unidade || 'un',
                necessario: nec,
                disponivel: disp,
                falta,
                custo_unit: custoUnit,
                custo_falta: custoFalta
            });
        }
    });

    return { kit, qty: qtd, deficits, totalCustoFalta: Number(totalCustoFalta.toFixed(2)) };
}

function updateMontarKitDeficitPreview() {
    const kitId = document.getElementById('montar-kit-id')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('montar-kit-qty')?.value) || 1));
    const box = document.getElementById('montar-kit-deficit-box');
    const confirmBtn = document.getElementById('btn-confirmar-montagem-kit');
    if (!kitId) return;

    const info = getKitAssemblyDeficits(kitId, qty);
    if (box) {
        if (info.deficits.length === 0) {
            box.className = 'hidden';
            box.innerHTML = '';
        } else {
            box.className = 'p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-2';
            const linesHtml = info.deficits.map(d =>
                `<div class="flex justify-between gap-2 text-[11px]"><span class="truncate">${escapeHtml(d.nome)}</span><strong class="text-rose-500 shrink-0">Faltam ${formatQty(d.falta, d.unidade)} ${escapeHtml(d.unidade)}</strong></div>`
            ).join('');
            box.innerHTML = `
                <div class="font-bold text-rose-500 flex items-center justify-between gap-2">
                    <span>Falta de insumos para ${info.qty} un:</span>
                    <span>Est.: ${formatCurrency(info.totalCustoFalta)}</span>
                </div>
                <div class="space-y-1 max-h-28 overflow-y-auto">${linesHtml}</div>
                <div class="flex items-center justify-end gap-2 pt-1.5 border-t border-rose-500/20">
                    <button type="button" onclick="dispatchMontarKitDeficitsWhatsApp()" class="btn-press px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1"><i data-lucide="message-circle" class="w-3 h-3"></i> WhatsApp</button>
                    <button type="button" onclick="reporMontarKitDeficits()" class="btn-press px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-bold">Repor Compra</button>
                </div>`;
            if (window.lucide) window.lucide.createIcons();
        }
    }
    if (confirmBtn) {
        confirmBtn.disabled = info.deficits.length > 0;
        confirmBtn.classList.toggle('opacity-40', info.deficits.length > 0);
        confirmBtn.classList.toggle('cursor-not-allowed', info.deficits.length > 0);
    }
}

function dispatchMontarKitDeficitsWhatsApp() {
    const kitId = document.getElementById('montar-kit-id')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('montar-kit-qty')?.value) || 1));
    const info = getKitAssemblyDeficits(kitId, qty);
    if (!info.kit || info.deficits.length === 0) return;
    if (typeof dispatchShoppingListWhatsApp === 'function') {
        dispatchShoppingListWhatsApp(info.deficits, `FALTANTES PARA MONTAR ${info.qty}x ${info.kit.nome}`);
    }
}

function reporMontarKitDeficits() {
    const kitId = document.getElementById('montar-kit-id')?.value;
    const qty = Math.max(1, Math.floor(Number(document.getElementById('montar-kit-qty')?.value) || 1));
    const info = getKitAssemblyDeficits(kitId, qty);
    if (!info.kit || info.deficits.length === 0) return;
    closeMontarKitModal();
    openNovaCompraModal(info.deficits.map(d => ({ item_id: d.item_id, quantidade: d.falta, custo_unitario: d.custo_unit })));
}

function openMontarKitModal(kitId) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) return;
    const cap = typeof getKitProductionCapacity === 'function' ? getKitProductionCapacity(kit) : { maxKits: 0 };

    const backdrop = document.getElementById('montar-kit-modal-backdrop');
    const titleEl = document.getElementById('montar-kit-modal-title');
    const maxEl = document.getElementById('montar-kit-modal-max');
    const kitIdInput = document.getElementById('montar-kit-id');
    const qtyInput = document.getElementById('montar-kit-qty');

    if (titleEl) titleEl.textContent = `Montar Kit: ${kit.nome}`;
    if (maxEl) {
        maxEl.textContent = `${cap.maxKits} un disponíveis no catálogo`;
        maxEl.className = `font-bold ${cap.maxKits > 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    if (kitIdInput) kitIdInput.value = kit.id;
    if (qtyInput) {
        qtyInput.value = '1';
        qtyInput.removeAttribute('max');
    }

    updateMontarKitDeficitPreview();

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
        showToast('Não há kits prontos montados em prateleira para este modelo.', 'error');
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
