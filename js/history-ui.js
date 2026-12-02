/**
 * ============================================================================
 * Sistema Lótus - Histórico de Movimentações (Listagens, Busca & Estornos)
 * Arquivo: js/history-ui.js (< 220 linhas)
 * ============================================================================
 */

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
            ? 'btn-press px-4 py-2 rounded-xl text-xs font-bold transition bg-lotus-accent text-white shadow-sm'
            : 'btn-press px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition';
    }
    if (btnSaidas) {
        btnSaidas.className = !isEntrada
            ? 'btn-press px-4 py-2 rounded-xl text-xs font-bold transition bg-lotus-accent text-white shadow-sm'
            : 'btn-press px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition';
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
        const isEstornado = Boolean(c.estornado);
        const itemsHtml = (c.itens || []).map(i => `
            <div class="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex justify-between items-center">
                <div class="min-w-0 pr-2"><span class="font-medium block truncate">${escapeHtml(i.nome)}</span><span class="text-[10px] text-slate-400">${formatCurrency(i.custo_unitario)} / ${i.unidade || 'un'}</span></div>
                <span class="font-bold shrink-0 text-slate-700 dark:text-slate-300">${formatQty(i.quantidade, i.unidade)}</span>
            </div>`).join('');

        return `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isEstornado ? 'opacity-60 border-dashed border-slate-300 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800'} shadow-sm space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 text-[11px] font-bold whitespace-nowrap shrink-0">📥 ENTRADA</span>
                        <h4 class="font-bold text-sm">${escapeHtml(c.fornecedor)}</h4>
                        ${isEstornado ? `<span class="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] text-slate-500 font-bold uppercase whitespace-nowrap">Estornado</span>` : ''}
                    </div>
                    <div class="flex items-center gap-3 text-xs">
                        <span class="text-slate-400">${dateStr}</span>
                        <span class="text-base font-bold text-slate-900 dark:text-white">${formatCurrency(c.valor_total)}</span>
                        ${!isEstornado ? `
                            <button type="button" onclick="confirmarEstornoCompra('${c.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 hover:text-rose-500 text-xs font-semibold transition flex items-center gap-1">
                                <i data-lucide="rotate-ccw" class="w-3 h-3"></i> Estornar
                            </button>` : ''}
                    </div>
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
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${badgeClass}">${b.motivo || 'Saída'}</span>
                        <h4 class="font-bold text-sm">${escapeHtml(b.descricao)}</h4>
                        ${isEstornado ? `<span class="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] text-slate-500 font-bold uppercase whitespace-nowrap">Estornado</span>` : ''}
                    </div>
                    <div class="flex items-center gap-3 text-xs">
                        <span class="text-slate-400">${dateStr}</span>
                        ${!isEstornado ? `
                            <button type="button" onclick="confirmarEstornoBaixa('${b.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 hover:text-rose-500 text-xs font-semibold transition flex items-center gap-1">
                                <i data-lucide="rotate-ccw" class="w-3 h-3"></i> Estornar
                            </button>` : ''}
                    </div>
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400">Itens movimentados: ${itensStr}</div>
            </div>`;
    }).join('') + `</div>`;
}

function confirmarEstornoCompra(compraId) {
    openCustomModal(
        'Estornar Compra / Entrada?',
        'Esta ação removerá do estoque físico do catálogo as quantidades lançadas nesta compra.',
        () => {
            try {
                estornarCompra(compraId);
                showToast('Compra estornada e estoque ajustado com sucesso!', 'info');
                return true;
            } catch (err) {
                showToast(err.message, 'error');
                return false;
            }
        }
    );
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
