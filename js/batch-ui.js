/**
 * ============================================================================
 * Sistema Lótus - Aba 4 (UI): Interface MRP de Bancada & Reatividade Cirúrgica
 * Preservação de foco em oninput e alternador Kits vs Insumos Avulsos
 * ============================================================================
 */

var batchSearchTerm = '';
var batchOnlySelected = false;

function setBatchSelectorMode(mode) {
    batchSelectorMode = mode;
    const btnKits = document.getElementById('btn-batch-sel-kits') || document.getElementById('btn-batch-mode-kits');
    const btnItens = document.getElementById('btn-batch-sel-itens') || document.getElementById('btn-batch-mode-avulsos');
    if (mode === 'kits') {
        if (btnKits) btnKits.className = 'px-3 py-1 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
        if (btnItens) btnItens.className = 'px-3 py-1 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400';
    } else {
        if (btnItens) btnItens.className = 'px-3 py-1 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
        if (btnKits) btnKits.className = 'px-3 py-1 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400';
    }
    renderBatchItemsSelector();
}

function setBatchItemsViewMode(mode) {
    return setBatchSelectorMode(mode);
}

function setBatchSearch(val) {
    batchSearchTerm = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : (val || '').toLowerCase();
    renderBatchItemsSelector();
}

function handleBatchSearch(val) {
    return setBatchSearch(val);
}

function toggleBatchOnlySelected(explicitVal) {
    if (typeof explicitVal === 'boolean') {
        batchOnlySelected = explicitVal;
    } else {
        batchOnlySelected = !batchOnlySelected;
    }
    const btn = document.getElementById('btn-batch-only-selected');
    if (btn) {
        btn.className = `px-2.5 py-1 rounded-lg text-xs font-semibold transition ${batchOnlySelected ? 'bg-lotus-accent text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`;
    }
    renderBatchItemsSelector();
}

function onBatchKitQtyInput(kitId, rawVal) {
    const lote = getBatchState();
    const parsed = Math.max(0, parseInt(rawVal, 10) || 0);
    lote.quantidades_kits[kitId] = parsed;
    saveState(false);

    updateSingleKitRowChirurgical(kitId, parsed);
    updateBatchOutputsChirurgical();
}

function stepBatchKitQty(kitId, delta) {
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    const lote = getBatchState();
    const current = parseInt(lote.quantidades_kits[kitId], 10) || 0;
    const next = Math.max(0, current + delta);
    lote.quantidades_kits[kitId] = next;
    saveState(false);

    const inputEl = document.querySelector(`input[data-batch-kit-input="${kitId}"]`);
    if (inputEl) inputEl.value = String(next);

    updateSingleKitRowChirurgical(kitId, next);
    updateBatchOutputsChirurgical();
}

function updateSingleKitRowChirurgical(kitId, qtd) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) return;
    const m = getSavedKitMetrics(kit);

    const rowEl = document.querySelector(`[data-batch-kit-row="${kitId}"]`);
    if (rowEl) {
        rowEl.className = `p-3.5 rounded-xl border ${qtd > 0 ? 'border-lotus-accent bg-lotus-soft/30' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20'} flex items-center justify-between gap-3 transition`;
    }

    const subVal = document.querySelector(`[data-kit-subtotal="${kitId}"]`);
    if (subVal) {
        subVal.textContent = qtd > 0 ? formatCurrency(m.pv * qtd) : 'R$ 0,00';
    }
}

function onBatchItemQtyInput(itemId, rawVal) {
    const lote = getBatchState();
    const parsed = Math.max(0, Number(rawVal) || 0);
    lote.quantidades_itens[itemId] = parsed;
    saveState(false);

    updateSingleItemRowChirurgical(itemId, parsed);
    updateBatchOutputsChirurgical();
}

function stepBatchItemQty(itemId, delta) {
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    const lote = getBatchState();
    const current = Number(lote.quantidades_itens[itemId]) || 0;
    const next = Math.max(0, Number((current + delta).toFixed(2)));
    lote.quantidades_itens[itemId] = next;
    saveState(false);

    const inputEl = document.querySelector(`input[data-batch-item-input="${itemId}"]`);
    if (inputEl) inputEl.value = formatQty(next);

    updateSingleItemRowChirurgical(itemId, next);
    updateBatchOutputsChirurgical();
}

function updateSingleItemRowChirurgical(itemId, qtd) {
    const item = appState.itens.find(i => i.id === itemId);
    if (!item) return;

    const rowEl = document.querySelector(`[data-batch-item-row="${itemId}"]`);
    if (rowEl) {
        rowEl.className = `p-3.5 rounded-xl border ${qtd > 0 ? 'border-lotus-accent bg-lotus-soft/30' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20'} flex items-center justify-between gap-3 transition`;
    }

    const subVal = document.querySelector(`[data-item-subtotal="${itemId}"]`);
    if (subVal) {
        subVal.textContent = qtd > 0 ? formatCurrency((Number(item.custo) || 0) * qtd) : 'R$ 0,00';
    }
}

function clearBatchQuantities() {
    const lote = getBatchState();
    lote.quantidades_kits = {};
    lote.quantidades_itens = {};
    lote.picking_checked = {};
    saveState(false);

    renderBatchPlanner();
    showToast('Lote de produção zerado.', 'info');
}

function setPickingFilter(mode) {
    pickingFilterMode = mode;
    const batch = computeBatchData();
    renderPickingListDom(batch);
}

function togglePickingItemChecked(key) {
    const lote = getBatchState();
    lote.picking_checked = lote.picking_checked || {};
    lote.picking_checked[key] = !lote.picking_checked[key];
    saveState(false);

    const rowEl = document.querySelector(`[data-picking-row="${key}"]`);
    if (rowEl) {
        if (lote.picking_checked[key]) rowEl.classList.add('checked');
        else rowEl.classList.remove('checked');
    }
}

/**
 * Atualização cirúrgica dos KPIs e romaneio de picking sem destruir inputs
 */
function updateBatchOutputsChirurgical() {
    const batch = computeBatchData();

    const kpiPecas = document.getElementById('lote-kpi-pecas');
    const kpiCmv = document.getElementById('lote-kpi-cmv');
    const kpiFat = document.getElementById('lote-kpi-fat');
    const kpiLucro = document.getElementById('lote-kpi-lucro');
    const kpiDeficit = document.getElementById('lote-kpi-deficit');
    const kpiBadge = document.getElementById('lote-kpi-badge');

    if (kpiPecas) kpiPecas.textContent = `${batch.totalPecas} un (${batch.totalKits} kits + ${batch.totalItensAvulsos} avulsos)`;
    if (kpiCmv) kpiCmv.textContent = formatCurrency(batch.cmvTotal);
    if (kpiFat) kpiFat.textContent = formatCurrency(batch.faturamentoProjetado);
    if (kpiLucro) {
        kpiLucro.textContent = formatCurrency(batch.lucroLiquidoTotal);
        kpiLucro.className = `text-xl font-bold ${batch.lucroLiquidoTotal >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    if (kpiDeficit) {
        kpiDeficit.textContent = batch.totalItensFaltantes > 0 ? formatCurrency(batch.totalCustoAComprar) : 'Estoque 100% OK';
        kpiDeficit.className = `text-xl font-bold ${batch.totalItensFaltantes > 0 ? 'text-rose-500' : 'text-emerald-500'}`;
    }
    if (kpiBadge && batch.totalKits > 0) {
        kpiBadge.innerHTML = getSemaphoreBadgeHTML(batch.margemPonderada);
    } else if (kpiBadge) {
        kpiBadge.innerHTML = '';
    }

    const banner = document.getElementById('lote-viability-banner');
    if (banner) {
        if (batch.totalPecas === 0) {
            banner.className = 'hidden';
            banner.innerHTML = '';
        } else if (batch.totalItensFaltantes === 0) {
            banner.className = 'p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in';
            banner.innerHTML = `
                <div class="flex items-center gap-2"><i data-lucide="check-circle-2" class="w-4 h-4 shrink-0 text-emerald-500"></i><span><strong>Lote 100% Viável para Montagem:</strong> Todos os insumos necessários estão disponíveis no estoque físico.</span></div>
                <button type="button" onclick="darBaixaEstoqueLote()" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0 shadow-sm transition">Baixar Lote Agora</button>
            `;
            if (window.lucide) window.lucide.createIcons();
        } else {
            banner.className = 'p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in';
            banner.innerHTML = `
                <div class="flex items-center gap-2"><i data-lucide="alert-circle" class="w-4 h-4 shrink-0 text-rose-500"></i><span><strong>Atenção:</strong> ${batch.totalItensFaltantes} insumo(s) em falta. Reposição estimada: <strong>${formatCurrency(batch.totalCustoAComprar)}</strong>.</span></div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="dispatchBatchWhatsApp()" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WhatsApp</button>
                    <button type="button" onclick="reporEstoqueFaltantesLote()" class="btn-press px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm transition">Repor Faltantes</button>
                </div>
            `;
            if (window.lucide) window.lucide.createIcons();
        }
    }

    renderPickingListDom(batch);
}

function renderBatchPlanner() {
    renderBatchItemsSelector();
    updateBatchOutputsChirurgical();
}

function renderBatchItemsSelector() {
    const container = document.getElementById('lote-items-selector-container') || document.getElementById('batch-selection-container');
    if (!container) return;

    const lote = getBatchState();
    const batchKits = lote.quantidades_kits || {};
    const batchItens = lote.quantidades_itens || {};

    if (batchSelectorMode === 'kits') {
        const kitsList = appState.kits.filter(kit => {
            if (batchSearchTerm && !normalizeSearch(kit.nome).includes(batchSearchTerm)) return false;
            const qtd = parseInt(batchKits[kit.id], 10) || 0;
            if (batchOnlySelected && qtd === 0) return false;
            return true;
        });

        if (kitsList.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-xs text-slate-400">
                    <i data-lucide="boxes" class="w-8 h-8 mx-auto mb-2 opacity-50"></i>
                    ${batchOnlySelected ? 'Nenhum kit selecionado no lote com quantidade > 0.' : 'Nenhum kit encontrado com este filtro.'}
                </div>
            `;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        container.innerHTML = kitsList.map(kit => {
            const qtd = parseInt(batchKits[kit.id], 10) || 0;
            const m = getSavedKitMetrics(kit);
            const cap = getKitProductionCapacity(kit);

            return `
                <div data-batch-kit-row="${kit.id}" class="p-3.5 rounded-xl border ${qtd > 0 ? 'border-lotus-accent bg-lotus-soft/30' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20'} flex items-center justify-between gap-3 transition">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                            <span class="font-bold text-sm truncate">${escapeHtml(kit.nome)}</span>
                            ${getSemaphoreBadgeHTML(m.margem)}
                        </div>
                        <div class="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                            <span>Venda: <strong>${formatCurrency(m.pv)}</strong></span>
                            <span>CMV: ${formatCurrency(m.cmv)}</span>
                            <span>Cap. Estoque: <strong class="${cap.maxKits > 0 ? 'text-emerald-500' : 'text-amber-500'}">${cap.maxKits} un</strong></span>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <div class="text-right pr-2">
                            <span class="text-[10px] text-slate-400 block">Subtotal</span>
                            <span data-kit-subtotal="${kit.id}" class="text-xs font-bold text-lotus-accent">${qtd > 0 ? formatCurrency(m.pv * qtd) : 'R$ 0,00'}</span>
                        </div>
                        <div class="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm">
                            <button type="button" onclick="stepBatchKitQty('${kit.id}', -1)" class="btn-press w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm transition flex items-center justify-center" aria-label="Diminuir quantidade de ${escapeHtml(kit.nome)}">-</button>
                            <input type="number" min="0" step="1" value="${qtd}" data-batch-kit-input="${kit.id}" onfocus="this.select()" oninput="onBatchKitQtyInput('${kit.id}', this.value)" class="w-12 text-center text-xs font-bold bg-transparent focus-lotus" aria-label="Quantidade de ${escapeHtml(kit.nome)}">
                            <button type="button" onclick="stepBatchKitQty('${kit.id}', 1)" class="btn-press w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm transition flex items-center justify-center" aria-label="Aumentar quantidade de ${escapeHtml(kit.nome)}">+</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } else {
        const itensList = appState.itens.filter(item => {
            if (batchSearchTerm && !normalizeSearch(item.nome).includes(batchSearchTerm) && !normalizeSearch(item.categoria).includes(batchSearchTerm)) return false;
            const qtd = Number(batchItens[item.id]) || 0;
            if (batchOnlySelected && qtd === 0) return false;
            return true;
        });

        if (itensList.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-xs text-slate-400">
                    <i data-lucide="package" class="w-8 h-8 mx-auto mb-2 opacity-50"></i>
                    ${batchOnlySelected ? 'Nenhum insumo avulso selecionado com quantidade > 0.' : 'Nenhum insumo encontrado com este filtro.'}
                </div>
            `;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        container.innerHTML = itensList.map(item => {
            const qtd = Number(batchItens[item.id]) || 0;
            const unit = item.unidade || 'un';
            const custo = Number(item.custo) || 0;
            const est = Number(item.estoque_atual) || 0;

            return `
                <div data-batch-item-row="${item.id}" class="p-3.5 rounded-xl border ${qtd > 0 ? 'border-lotus-accent bg-lotus-soft/30' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20'} flex items-center justify-between gap-3 transition">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                            <span class="font-bold text-sm truncate">${escapeHtml(item.nome)}</span>
                            ${getCategoryBadge(item.categoria)}
                        </div>
                        <div class="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                            <span>Custo: <strong>${formatCurrency(custo)}</strong>/${unit}</span>
                            <span>Saldo Físico: <strong class="${est > 0 ? 'text-slate-700 dark:text-slate-200' : 'text-rose-500'}">${formatQty(est, unit)} ${unit}</strong></span>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <div class="text-right pr-2">
                            <span class="text-[10px] text-slate-400 block">Subtotal</span>
                            <span data-item-subtotal="${item.id}" class="text-xs font-bold text-lotus-accent">${qtd > 0 ? formatCurrency(custo * qtd) : 'R$ 0,00'}</span>
                        </div>
                        <div class="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shadow-sm">
                            <button type="button" onclick="stepBatchItemQty('${item.id}', -1)" class="btn-press w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm transition flex items-center justify-center" aria-label="Diminuir quantidade de ${escapeHtml(item.nome)}">-</button>
                            <input type="number" min="0" step="1" value="${qtd > 0 ? formatQty(qtd) : 0}" data-batch-item-input="${item.id}" onfocus="this.select()" oninput="onBatchItemQtyInput('${item.id}', this.value)" class="w-12 text-center text-xs font-bold bg-transparent focus-lotus" aria-label="Quantidade de ${escapeHtml(item.nome)}">
                            <button type="button" onclick="stepBatchItemQty('${item.id}', 1)" class="btn-press w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm transition flex items-center justify-center" aria-label="Aumentar quantidade de ${escapeHtml(item.nome)}">+</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    if (window.lucide) window.lucide.createIcons();
}

function renderPickingListDom(batch) {
    const container = document.getElementById('lote-picking-container') || document.getElementById('batch-picking-table-body')?.parentElement?.parentElement || document.getElementById('batch-picking-table-body');
    if (!container) return;

    const lote = getBatchState();
    const checkedMap = lote.picking_checked || {};

    let list = batch.pickingList || [];
    if (pickingFilterMode === 'faltantes') {
        list = list.filter(i => i.falta > 0);
    }

    if (batch.totalPecas === 0) {
        container.innerHTML = `
            <div class="text-center py-12 text-slate-400">
                <i data-lucide="clipboard-list" class="w-8 h-8 mx-auto mb-2 opacity-40"></i>
                <p class="text-sm font-semibold">Nenhum item selecionado</p>
                <p class="text-xs text-slate-500 mt-0.5">Adicione quantidades de kits ou insumos ao lado para calcular o romaneio.</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (list.length === 0) {
        container.innerHTML = `
            <div class="text-center py-10 text-emerald-500 bg-emerald-500/5 rounded-xl border border-emerald-500/20">
                <i data-lucide="check-circle-2" class="w-8 h-8 mx-auto mb-1"></i>
                <p class="text-sm font-bold">Estoque 100% Abastecido!</p>
                <p class="text-xs text-slate-400 mt-0.5">Todos os insumos necessários para este lote estão disponíveis em bancada.</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    container.innerHTML = `
        <div class="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            ${list.map(p => {
                const isChecked = Boolean(checkedMap[p.key]);
                const hasDeficit = p.falta > 0;

                return `
                    <div data-picking-row="${p.key}" class="picking-item ${isChecked ? 'checked' : ''} p-3 rounded-xl border ${hasDeficit ? 'border-rose-500/30 bg-rose-500/5' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'} flex items-center justify-between gap-3 text-xs transition">
                        <label class="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                            <input type="checkbox" onchange="togglePickingItemChecked('${p.key}')" ${isChecked ? 'checked' : ''} class="w-4 h-4 rounded text-lotus-accent focus:ring-0">
                            <div class="min-w-0">
                                <span class="picking-name font-semibold text-slate-800 dark:text-slate-100 block truncate">${escapeHtml(p.nome)}</span>
                                <span class="text-[11px] text-slate-400">Demanda: <strong>${formatQty(p.quantidade, p.unidade)} ${p.unidade}</strong> • Saldo atual: ${formatQty(p.estoque_atual, p.unidade)}</span>
                            </div>
                        </label>
                        <div class="text-right shrink-0">
                            ${hasDeficit
                                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 font-bold text-[11px] border border-rose-500/30">Faltam ${formatQty(p.falta, p.unidade)} ${p.unidade}</span>`
                                : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[11px]">Sobra ${formatQty(p.sobra, p.unidade)}</span>`
                            }
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();
}

function printProductionOrder() {
    const batch = computeBatchData();
    if (batch.totalPecas === 0) {
        showToast('Selecione kits ou insumos no lote para gerar a Ordem de Produção.', 'error');
        return;
    }
    const dateEl = document.getElementById('print-emission-date');
    if (dateEl) {
        dateEl.textContent = `${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    }
    const cliEl = document.getElementById('print-client-name');
    if (cliEl) {
        cliEl.textContent = 'Ordem Interna de Separação & Bancada';
    }
    switchTab('lotes');
    setTimeout(() => window.print(), 150);
}
