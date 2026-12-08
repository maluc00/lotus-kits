/**
 * ============================================================================
 * Sistema Lótus - Interface de Vendas Multi-Item & Pagamento Simples
 * Arquivo: js/sales-ui.js (< 220 linhas)
 * ============================================================================
 */

var saleStatusFilter = 'todas'; // 'todas' | 'pago' | 'pendente'
var saleMethodFilter = 'todos';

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
}

function setSaleStatusFilter(status) {
    saleStatusFilter = ['pago', 'pendente'].includes(status) ? status : 'todas';
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function setSaleMethodFilter(method) {
    saleMethodFilter = method || 'todos';
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function resetVendasFilters() {
    saleStatusFilter = 'todas';
    saleMethodFilter = 'todos';
    if (typeof historySearchTerm !== 'undefined') historySearchTerm = '';
    const inp = typeof document !== 'undefined' ? document.getElementById('history-search-input') : null;
    if (inp) inp.value = '';
    syncSaleFilterControls();
    if (typeof renderHistoryView === 'function') renderHistoryView();
}

function renderVendasHistory(container) {
    if (!container) return;
    syncSaleFilterControls();
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const termo = typeof historySearchTerm !== 'undefined' ? historySearchTerm : '';
    const allVendas = Array.isArray(appState.vendas) ? appState.vendas : [];

    let vendas = allVendas.filter(v => {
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
    });

    const hasFilters = Boolean(termo || saleStatusFilter !== 'todas' || saleMethodFilter !== 'todos');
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
                <p class="text-xs text-slate-400 max-w-sm mx-auto">${hasFilters ? 'Ajuste a busca, status ou método de pagamento para visualizar seus pedidos.' : 'Use + Nova Venda no topo para registrar pedidos misturando Kits e Produtos Avulsos com lucro congelado.'}</p>
                ${hasFilters ? `<button type="button" onclick="resetVendasFilters()" class="lotus-btn-secondary">Limpar Filtros</button>` : ''}
            </div>`;
        return;
    }

    container.innerHTML = `<div class="space-y-3">` + vendas.map(v => {
        const pag = v.pagamento || {};
        const isPago = pag.status === 'pago';
        const dtCria = new Date(v.data_criacao || pag.data_criacao).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const dtPag = pag.data_pagamento ? new Date(pag.data_pagamento).toLocaleDateString('pt-BR') : null;
        const badgePag = isPago
            ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 whitespace-nowrap shrink-0">Pago</span>`
            : `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0">Pendente</span>`;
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
                        <span class="text-slate-400">Criada: ${dtCria}${dtPag ? ` • Pago: ${dtPag}` : ''}</span>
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
                    ${!v.estornado ? `
                        <div class="flex items-center gap-1.5">
                            ${!isPago ? `<button type="button" onclick="quickMarkSalePaid('${v.id}')" class="lotus-btn-secondary">Marcar Pago</button>` : ''}
                            ${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('sale-menu-' + v.id, [
                                { label: 'Alterar Pagamento', icon: 'credit-card', onclick: `openEditarPagamentoModal('${v.id}')` },
                                { label: 'Estornar Venda', icon: 'rotate-ccw', onclick: `confirmarEstornoVenda('${v.id}')`, danger: true, dividerBefore: true }
                            ], { ariaLabel: 'Ações da venda' }) : ''}
                        </div>` : ''}
                </div>
            </div>`;
    }).join('') + `</div>`;
}

function quickMarkSalePaid(vendaId) {
    try {
        atualizarPagamentoVenda(vendaId, { status: 'pago' });
        showToast('Pagamento confirmado com sucesso!');
    } catch (err) {
        showToast(err.message, 'error');
    }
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
            { name: 'status', label: 'Status', type: 'select', defaultValue: pag.status || 'pago', options: [
                { value: 'pago', label: 'Pago (Recebido)' }, { value: 'pendente', label: 'Pendente (A receber)' }
            ]},
            { name: 'metodo', label: 'Método de Pagamento', type: 'select', defaultValue: pag.metodo || 'Pix', options: PAYMENT_METHODS.map(m => ({ value: m, label: m })) }
        ]
    });
    if (!res) return;
    try {
        atualizarPagamentoVenda(vendaId, { status: res.status, metodo: res.metodo });
        showToast('Dados de pagamento atualizados!');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function confirmarEstornoVenda(vendaId) {
    openCustomModal(
        'Estornar Venda?',
        'Os kits prontos e insumos consumidos nesta venda retornarão exatamente ao estoque físico.',
        () => {
            try {
                const v = estornarVenda(vendaId);
                const missingCount = (v?.itens_nao_restaurados || []).length;
                if (missingCount > 0) {
                    showToast(`Venda estornada! Atenção: ${missingCount} item(ns) já excluído(s) do catálogo não puderam retornar ao estoque.`, 'info');
                } else {
                    showToast('Venda estornada e estoque restaurado!', 'info');
                }
                return true;
            } catch (err) {
                showToast(err.message, 'error');
                return false;
            }
        }
    );
}
