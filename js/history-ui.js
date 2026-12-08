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

function syncHistoryHeaderAndToolbar() {
    ['vendas', 'entradas', 'saidas'].forEach(key => {
        const btn = document.getElementById(`btn-history-tab-${key}`);
        if (!btn) return;
        const active = key === historyActiveTab;
        btn.className = `lotus-tab-underline${active ? ' is-active' : ''}`;
        if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const primaryBtn = document.getElementById('history-primary-cta');
    const secondaryBtn = document.getElementById('history-secondary-cta');
    if (primaryBtn) {
        if (historyActiveTab === 'vendas') {
            primaryBtn.className = 'lotus-btn-primary';
            primaryBtn.innerHTML = '<i data-lucide="plus" class="w-3.5 h-3.5"></i> Nova Venda';
            primaryBtn.onclick = () => openNovaVendaModal();
        } else if (historyActiveTab === 'entradas') {
            primaryBtn.className = 'lotus-btn-primary';
            primaryBtn.innerHTML = '<i data-lucide="plus" class="w-3.5 h-3.5"></i> Nova Compra';
            primaryBtn.onclick = () => openNovaCompraModal();
        } else {
            primaryBtn.className = 'hidden';
        }
    }
    if (secondaryBtn) {
        if (historyActiveTab === 'vendas') {
            secondaryBtn.className = 'lotus-btn-secondary';
            secondaryBtn.innerHTML = '<i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i> + Compra';
            secondaryBtn.onclick = () => openNovaCompraModal();
        } else if (historyActiveTab === 'saidas') {
            secondaryBtn.className = 'lotus-btn-secondary';
            secondaryBtn.innerHTML = '<i data-lucide="arrow-down-circle" class="w-3.5 h-3.5"></i> + Baixa Manual';
            secondaryBtn.onclick = () => openQuickBaixaManualPicker();
        } else {
            secondaryBtn.className = 'hidden';
        }
    }

    const vendasFilters = document.getElementById('history-vendas-filters');
    if (vendasFilters) vendasFilters.classList.toggle('hidden', historyActiveTab !== 'vendas');

    const searchInput = document.getElementById('history-search-input');
    if (searchInput) {
        const placeholders = {
            vendas: 'Buscar vendas por cliente, item ou método...',
            entradas: 'Buscar compras por fornecedor ou insumo...',
            saidas: 'Buscar baixas e montagens por descrição ou item...'
        };
        searchInput.placeholder = placeholders[historyActiveTab] || 'Buscar no histórico...';
    }
}

async function openQuickBaixaManualPicker() {
    const itens = Array.isArray(appState.itens) ? appState.itens : [];
    if (itens.length === 0) {
        showToast('Cadastre ao menos um insumo antes de lançar baixa manual.', 'info');
        return;
    }
    const res = await openPromptModal({
        title: 'Selecionar Insumo para Baixa Manual',
        subtitle: 'Escolha o item do estoque para registrar consumo, perda ou amostra.',
        icon: 'arrow-down-circle',
        confirmText: 'Continuar',
        fields: [{
            name: 'item_id',
            label: 'Insumo / Produto',
            type: 'select',
            defaultValue: itens[0].id,
            options: itens.map(i => ({
                value: i.id,
                label: `${i.nome} (Saldo: ${formatQty(i.estoque_atual, i.unidade)} ${i.unidade || 'un'})`
            }))
        }]
    });
    if (res && res.item_id && typeof openBaixaInsumoModal === 'function') {
        openBaixaInsumoModal(res.item_id);
    }
}

function setHistoryTab(tab) {
    historyActiveTab = ['vendas', 'entradas', 'saidas'].includes(tab) ? tab : 'vendas';
    syncHistoryHeaderAndToolbar();
    renderHistoryView();
}

function renderHistoryView() {
    syncHistoryHeaderAndToolbar();
    const container = document.getElementById('history-content-container');
    if (!container) return;
    if (historyActiveTab === 'vendas' && typeof renderVendasHistory === 'function') renderVendasHistory(container);
    else if (historyActiveTab === 'entradas') renderComprasHistory(container);
    else renderBaixasHistory(container);
    if (window.lucide) window.lucide.createIcons();
}

function updateHistorySummarySlot(html) {
    const slot = document.getElementById('history-summary-slot');
    if (!slot) return;
    if (!html) {
        slot.classList.add('hidden');
        slot.innerHTML = '';
    } else {
        slot.classList.remove('hidden');
        slot.innerHTML = html;
    }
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
        updateHistorySummarySlot('');
    } else {
        const ativas = compras.filter(c => !c.estornado);
        const totalInvestido = ativas.reduce((acc, c) => acc + (Number(c.valor_total) || 0), 0);
        updateHistorySummarySlot(`
            <div class="lotus-summary-strip">
                ${historySearchTerm ? `<span class="text-[11px] font-bold text-lotus-accent">Filtro:</span>` : ''}
                <span>Investimento em Compras Ativas: <strong class="text-emerald-500">${formatCurrency(totalInvestido)}</strong></span>
                <span class="text-slate-300 dark:text-slate-700">•</span>
                <span>Entradas ativas: <strong class="text-slate-900 dark:text-white">${ativas.length}</strong></span>
            </div>`);
    }

    if (compras.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="shopping-bag" class="w-7 h-7"></i></div>
                <h4 class="font-bold text-base">${historySearchTerm ? 'Nenhuma compra encontrada' : 'Nenhuma compra registrada'}</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">${historySearchTerm ? 'Tente buscar por outro termo ou limpe o campo de busca.' : 'Lance compras de insumos para alimentar o estoque físico e registrar os custos pagos.'}</p>
                ${!historySearchTerm ? `
                    <button type="button" onclick="openNovaCompraModal()" class="lotus-btn-secondary">
                        <i data-lucide="plus" class="w-4 h-4"></i> Registrar Primeira Compra
                    </button>
                ` : ''}
            </div>`;
        return;
    }

    container.innerHTML = `<div class="space-y-3">` + compras.map(c => {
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
                            <button type="button" onclick="confirmarEstornoCompra('${c.id}')" class="lotus-btn-ghost hover:text-rose-500">
                                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> Estornar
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
        updateHistorySummarySlot('');
    } else {
        const ativasCount = baixas.filter(b => !b.estornado).length;
        updateHistorySummarySlot(`
            <div class="lotus-summary-strip">
                ${historySearchTerm ? `<span class="text-[11px] font-bold text-lotus-accent">Filtro:</span>` : ''}
                <span>Saídas e Montagens Ativas: <strong class="text-lotus-accent">${ativasCount} registro(s)</strong></span>
            </div>`);
    }

    if (baixas.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3"><i data-lucide="arrow-down-circle" class="w-7 h-7"></i></div>
                <h4 class="font-bold text-base">${historySearchTerm ? 'Nenhuma movimentação encontrada' : 'Nenhuma saída ou baixa registrada'}</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1">${historySearchTerm ? 'Tente buscar por outro termo ou limpe o campo de busca.' : 'Baixas manuais de matérias-primas, vendas de kits prontos e montagens aparecerão aqui.'}</p>
            </div>`;
        return;
    }

    container.innerHTML = `<div class="space-y-3">` + baixas.map(b => {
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
                            <button type="button" onclick="confirmarEstornoBaixa('${b.id}')" class="lotus-btn-ghost hover:text-rose-500">
                                <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i> Estornar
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
