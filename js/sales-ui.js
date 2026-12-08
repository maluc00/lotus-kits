/**
 * ============================================================================
 * Sistema Lótus - Interface de Vendas Multi-Item, Agrupamento & Densidade
 * Arquivo: js/sales-ui.js (< 290 linhas)
 * ============================================================================
 */

var saleStatusFilter = 'todas'; // 'todas' | 'pago' | 'pendente'
var saleMethodFilter = 'todos';
var salesVisibleLimit = 20;
var saleViewDensity = typeof getLotusUiPref === 'function' ? getLotusUiPref('sales_view_density', 'detailed') : 'detailed';

function syncSaleFilterControls() {
    if (typeof document === 'undefined') return;
    if (typeof document.querySelectorAll === 'function') {
        document.querySelectorAll('#sale-status-pills [data-sale-status]').forEach(btn => {
            const st = btn.getAttribute('data-sale-status');
            const act = st === saleStatusFilter;
            btn.className = `btn-press px-3 py-1.5 rounded-lg font-semibold ${act ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`;
        });
    }
    const methodSel = document.getElementById('sale-method-filter');
    if (methodSel) methodSel.value = saleMethodFilter;

    ['detailed', 'compact'].forEach(mode => {
        const b = document.getElementById(`btn-sale-density-${mode}`);
        if (!b) return;
        b.className = `btn-press px-2.5 py-1.5 rounded-lg font-semibold ${saleViewDensity === mode ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`;
    });
}

function setSaleViewDensity(mode) {
    saleViewDensity = mode === 'compact' ? 'compact' : 'detailed';
    if (typeof setLotusUiPref === 'function') setLotusUiPref('sales_view_density', saleViewDensity);
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function loadMoreSales() {
    salesVisibleLimit += 20;
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function setSaleStatusFilter(status) {
    saleStatusFilter = ['pago', 'pendente'].includes(status) ? status : 'todas';
    salesVisibleLimit = 20;
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function setSaleMethodFilter(method) {
    saleMethodFilter = method || 'todos';
    salesVisibleLimit = 20;
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function resetVendasFilters() {
    saleStatusFilter = 'todas';
    saleMethodFilter = 'todos';
    salesVisibleLimit = 20;
    if (typeof historySearchTerm !== 'undefined') historySearchTerm = '';
    if (typeof historyPeriod !== 'undefined') { historyPeriod = 'tudo'; historyDateFrom = ''; historyDateTo = ''; }
    const inp = typeof document !== 'undefined' ? document.getElementById('history-search-input') : null;
    if (inp) inp.value = '';
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function _renderSingleSaleCard(v, isCompact) {
    const pag = v.pagamento || {};
    const isPago = pag.status === 'pago';
    const dtCria = new Date(v.data_criacao || pag.data_criacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dtPag = pag.data_pagamento ? new Date(pag.data_pagamento).toLocaleDateString('pt-BR') : null;
    const badgePag = isPago
        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 whitespace-nowrap shrink-0">Pago</span>`
        : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0">Pendente</span>`;
    const menuHtml = !v.estornado && typeof buildLotusOverflowMenu === 'function'
        ? buildLotusOverflowMenu('sale-menu-' + v.id, [
            { label: 'Alterar Pagamento', icon: 'credit-card', onclick: `openEditarPagamentoModal('${v.id}')` },
            { label: 'Estornar Venda', icon: 'rotate-ccw', onclick: `confirmarEstornoVenda('${v.id}')`, danger: true, dividerBefore: true }
        ], { ariaLabel: 'Ações da venda' })
        : '';

    if (isCompact) {
        const resumoItens = (v.itens || []).map(it => `${formatQty(it.quantidade, it.unidade)}x ${escapeHtml(it.nome)}`).join(', ');
        return `
            <div class="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border ${v.estornado ? 'opacity-60 border-dashed border-slate-300 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800'} shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div class="min-w-0 flex-1 flex items-center gap-2">
                    ${badgePag}
                    <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-500 dark:text-slate-300 shrink-0">${escapeHtml(pag.metodo || 'Pix')}</span>
                    <strong class="truncate text-slate-900 dark:text-white">${escapeHtml(v.cliente_nome || 'Cliente Balcão')}</strong>
                    <span class="text-slate-400 truncate hidden md:inline">• ${resumoItens}</span>
                    ${v.estornado ? `<span class="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500 text-[10px] font-bold uppercase shrink-0">Estornado</span>` : ''}
                </div>
                <div class="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <span class="text-[11px] text-slate-400">${dtCria}</span>
                    <span class="${v.lucro_liquido >= 0 ? 'text-emerald-500' : 'text-rose-500'} font-semibold">+${formatCurrency(v.lucro_liquido)}</span>
                    <strong class="text-sm font-bold text-slate-900 dark:text-white">${formatCurrency(v.valor_total)}</strong>
                    ${!v.estornado && !isPago ? `<button type="button" onclick="quickMarkSalePaid('${v.id}')" class="lotus-btn-secondary px-2 py-1 text-[11px]">Pago</button>` : ''}
                    ${menuHtml}
                </div>
            </div>`;
    }

    const itemsHtml = (v.itens || []).map(it => `
        <div class="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex justify-between items-center gap-2">
            <span class="truncate font-medium">${formatQty(it.quantidade, it.unidade)}x ${escapeHtml(it.nome)} <span class="text-[10px] text-slate-400">(${it.tipo === 'kit' ? 'Kit' : 'Avulso'})</span></span>
            <strong class="shrink-0">${formatCurrency(it.subtotal_venda)}</strong>
        </div>`).join('');

    return `
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${v.estornado ? 'opacity-60 border-dashed border-slate-300 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800'} shadow-sm space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                    ${badgePag}
                    <span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">${escapeHtml(pag.metodo || 'Pix')}</span>
                    <h4 class="font-bold text-sm truncate">${escapeHtml(v.cliente_nome || 'Cliente Balcão')}</h4>
                    ${v.estornado ? `<span class="px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 text-[10px] font-bold uppercase whitespace-nowrap">Estornado</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs shrink-0">
                    <span class="text-slate-400">${dtCria}${dtPag ? ` • Pago: ${dtPag}` : ''}</span>
                    <strong class="text-base font-bold text-slate-900 dark:text-white">${formatCurrency(v.valor_total)}</strong>
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${itemsHtml}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div class="flex flex-wrap items-center gap-3 text-slate-400">
                    <span>CMV: <strong class="text-slate-700 dark:text-slate-200">${formatCurrency(v.cmv_total)}</strong></span>
                    <span>Lucro: <strong class="${v.lucro_liquido >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(v.lucro_liquido)} (${formatPercent(v.margem_real)})</strong></span>
                    <span>Canal: <strong>${escapeHtml(v.canal || 'Balcão')}</strong></span>
                </div>
                ${!v.estornado ? `<div class="flex items-center gap-1.5">${!isPago ? `<button type="button" onclick="quickMarkSalePaid('${v.id}')" class="lotus-btn-secondary">Marcar Pago</button>` : ''}${menuHtml}</div>` : ''}
            </div>
        </div>`;
}

function renderVendasHistory(container) {
    if (!container) return;
    syncSaleFilterControls();
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const termo = typeof historySearchTerm !== 'undefined' ? historySearchTerm : '';
    const allVendas = Array.isArray(appState.vendas) ? appState.vendas : [];

    const vendas = allVendas.filter(v => {
        if (typeof matchesHistoryPeriod === 'function' && !matchesHistoryPeriod(v.data_criacao || v.pagamento?.data_criacao)) return false;
        if (saleStatusFilter !== 'todas' && (v.pagamento?.status || 'pago') !== saleStatusFilter) return false;
        if (saleMethodFilter !== 'todos' && (v.pagamento?.metodo || '') !== saleMethodFilter) return false;
        if (termo) {
            const matchCli = norm(v.cliente_nome || '').includes(termo);
            const matchMet = norm(v.pagamento?.metodo || '').includes(termo);
            const matchObs = norm(v.observacoes || '').includes(termo);
            const matchItem = (v.itens || []).some(i => norm(i.nome || '').includes(termo));
            if (!matchCli && !matchMet && !matchObs && !matchItem) return false;
        }
        return true;
    }).sort((a, b) => new Date(b.data_criacao || b.pagamento?.data_criacao || 0) - new Date(a.data_criacao || a.pagamento?.data_criacao || 0));

    const periodFiltered = typeof historyPeriod !== 'undefined' && historyPeriod !== 'tudo';
    const hasFilters = Boolean(termo || saleStatusFilter !== 'todas' || saleMethodFilter !== 'todos' || periodFiltered);
    const stats = getSalesSummaryStats(vendas);
    const summaryHtml = vendas.length > 0 ? `
        <div class="lotus-summary-strip">
            ${hasFilters ? `<span class="text-[11px] font-bold text-lotus-accent">Filtro (${stats.count}):</span>` : ''}
            <span>Recebido: <strong class="text-emerald-500">${formatCurrency(stats.totalRecebido)}</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>A Receber: <strong class="text-amber-500">${formatCurrency(stats.totalPendente)} (${stats.pendentesCount})</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>Lucro Real: <strong class="text-lotus-accent">${formatCurrency(stats.totalLucro)} (${formatPercent(stats.margemMedia)})</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>Ticket Médio: <strong class="text-slate-900 dark:text-white">${formatCurrency(stats.ticketMedio)}</strong></span>
        </div>` : '';
    if (typeof updateHistorySummarySlot === 'function') updateHistorySummarySlot(summaryHtml);

    if (vendas.length === 0) {
        container.innerHTML = `
            <div class="text-center py-14 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
                <div class="w-12 h-12 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto"><i data-lucide="receipt" class="w-6 h-6 text-lotus-accent"></i></div>
                <h4 class="font-bold text-base">${hasFilters ? 'Nenhuma venda com estes filtros' : 'Nenhuma venda registrada ainda'}</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto">${hasFilters ? 'Ajuste a busca, período, status ou método de pagamento para visualizar seus pedidos.' : 'Use + Nova Venda no topo para registrar pedidos misturando Kits e Produtos Avulsos com lucro congelado.'}</p>
                ${hasFilters ? `<button type="button" onclick="resetVendasFilters()" class="lotus-btn-secondary">Limpar Filtros</button>` : ''}
            </div>`;
        return;
    }

    const visible = vendas.slice(0, salesVisibleLimit);
    const isCompact = saleViewDensity === 'compact';
    const dayGroups = typeof groupRecordsByDay === 'function'
        ? groupRecordsByDay(visible, v => v.data_criacao || v.pagamento?.data_criacao)
        : [{ dayKey: 'all', label: 'Vendas', items: visible }];

    const groupsHtml = dayGroups.map(g => {
        const activeDay = g.items.filter(v => !v.estornado);
        const dayFat = activeDay.reduce((acc, v) => acc + Number(v.valor_total || 0), 0);
        const dayLuc = activeDay.reduce((acc, v) => acc + Number(v.lucro_liquido || 0), 0);
        return `
            <div class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>${escapeHtml(g.label)} (${g.items.length})</span>
                    <span>Faturado: <strong class="text-slate-800 dark:text-slate-200">${formatCurrency(dayFat)}</strong> • Lucro: <strong class="text-emerald-500">+${formatCurrency(dayLuc)}</strong></span>
                </div>
                <div class="${isCompact ? 'space-y-1.5' : 'space-y-3'}">${g.items.map(v => _renderSingleSaleCard(v, isCompact)).join('')}</div>
            </div>`;
    }).join('');

    const rem = vendas.length - visible.length;
    const moreBtn = rem > 0 ? `<div class="pt-2 text-center"><button type="button" onclick="loadMoreSales()" class="lotus-btn-secondary">Carregar mais (+${Math.min(20, rem)} de ${rem})</button></div>` : '';
    container.innerHTML = `<div class="space-y-4">${groupsHtml}${moreBtn}</div>`;
}

function quickMarkSalePaid(vendaId) {
    try { atualizarPagamentoVenda(vendaId, { status: 'pago' }); showToast('Pagamento confirmado com sucesso!'); }
    catch (err) { showToast(err.message, 'error'); }
}

async function openEditarPagamentoModal(vendaId) {
    const venda = (appState.vendas || []).find(v => v.id === vendaId);
    if (!venda) return;
    const pag = venda.pagamento || {};
    const res = await openPromptModal({
        title: `Pagamento • ${venda.cliente_nome || 'Cliente Balcão'}`,
        subtitle: `Total da venda: ${formatCurrency(venda.valor_total)}`,
        icon: 'credit-card',
        confirmText: 'Salvar Pagamento',
        fields: [
            { name: 'status', label: 'Status', type: 'select', defaultValue: pag.status || 'pago', options: [{ value: 'pago', label: 'Pago (Recebido)' }, { value: 'pendente', label: 'Pendente (A receber)' }] },
            { name: 'metodo', label: 'Método de Pagamento', type: 'select', defaultValue: pag.metodo || 'Pix', options: PAYMENT_METHODS.map(m => ({ value: m, label: m })) }
        ]
    });
    if (!res) return;
    try { atualizarPagamentoVenda(vendaId, { status: res.status, metodo: res.metodo }); showToast('Dados de pagamento atualizados!'); }
    catch (err) { showToast(err.message, 'error'); }
}

function confirmarEstornoVenda(vendaId) {
    openCustomModal('Estornar Venda?', 'Os kits prontos e insumos consumidos nesta venda retornarão exatamente ao estoque físico.', () => {
        try {
            const v = estornarVenda(vendaId);
            const missingCount = (v?.itens_nao_restaurados || []).length;
            showToast(missingCount > 0 ? `Venda estornada! Atenção: ${missingCount} item(ns) já excluído(s) do catálogo não puderam retornar ao estoque.` : 'Venda estornada e estoque restaurado!', 'info');
            return true;
        } catch (err) { showToast(err.message, 'error'); return false; }
    });
}
