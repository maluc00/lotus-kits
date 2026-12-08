/**
 * ============================================================================
 * Sistema Lótus - Dashboard Acionável Completo
 * KPIs por Período, Mix de Pagamentos, Radar de Pendências & Mini Curva ABC
 * Arquivo: js/views-shell.js (< 250 linhas)
 * ============================================================================
 */

var dashboardPeriod = '30d'; // '7d' | '30d' | 'mes' | 'tudo'

function setDashboardPeriod(period) {
    dashboardPeriod = ['7d', '30d', 'mes', 'tudo'].includes(period) ? period : '30d';
    renderDashboardShell();
}

function getDashboardData(period = dashboardPeriod) {
    const now = new Date();
    const activeSales = (appState.vendas || []).filter(v => v && !v.estornado);
    const vendasPeriodo = activeSales.filter(v => {
        const dt = new Date(v.data_criacao);
        if (Number.isNaN(dt.getTime()) || period === 'tudo') return true;
        if (period === 'mes') return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
        const days = period === '7d' ? 7 : 30;
        const diffMs = now.getTime() - dt.getTime();
        return diffMs >= 0 && diffMs <= (days * 86400000);
    });

    const salesStats = typeof getSalesSummaryStats === 'function'
        ? getSalesSummaryStats(vendasPeriodo)
        : { count: 0, totalFaturado: 0, totalRecebido: 0, totalPendente: 0, pendentesCount: 0, totalLucro: 0, margemMedia: 0, ticketMedio: 0, porMetodo: {} };

    const totalMixBase = Object.values(salesStats.porMetodo || {}).reduce((acc, row) => acc + Number(row.total || 0), 0);
    const paymentMix = Object.entries(salesStats.porMetodo || {})
        .map(([metodo, row]) => ({
            metodo,
            count: row.count || 0,
            total: Number((row.total || 0).toFixed(2)),
            recebido: Number((row.recebido || 0).toFixed(2)),
            sharePct: totalMixBase > 0 ? Number((((row.total || 0) / totalMixBase) * 100).toFixed(1)) : 0
        }))
        .sort((a, b) => b.total - a.total);

    const pendingSales = activeSales
        .filter(v => (v.pagamento?.status || 'pago') === 'pendente')
        .sort((a, b) => new Date(a.data_criacao) - new Date(b.data_criacao));
    const totalPendingAll = Number(pendingSales.reduce((acc, v) => acc + Number(v.valor_total || 0), 0).toFixed(2));

    const itens = Array.isArray(appState.itens) ? appState.itens : [];
    const kits = Array.isArray(appState.kits) ? appState.kits : [];
    const avulsos = itens.filter(i => Boolean(i.vendavel_avulso));
    const lowStock = itens.filter(i => Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5));
    const outdatedKits = kits.filter(k => typeof checkKitSnapshotDivergence === 'function' && checkKitSnapshotDivergence(k).isOutdated);

    const clientsAbcFull = typeof computeClientsABC === 'function' ? computeClientsABC('lucro') : [];
    const clientsAbcPeriodo = typeof computeClientsABC === 'function' ? computeClientsABC('lucro', vendasPeriodo) : [];
    const productsAbcPeriodo = typeof computeProductsABC === 'function' ? computeProductsABC('lucro', vendasPeriodo) : [];
    const inactiveClients = clientsAbcFull.filter(r => r.metrics?.precisaReativar);

    const capitalEstoque = typeof computeInventoryCapitalBreakdown === 'function'
        ? computeInventoryCapitalBreakdown().total
        : Number(itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * Math.max(0, Number(i.estoque_atual) || 0)), 0).toFixed(2));
    const prateleiraTotal = kits.reduce((acc, k) => acc + Math.max(0, Number(k.estoque_pronto || 0)), 0);

    return {
        period,
        hasSales: activeSales.length > 0,
        vendasPeriodo,
        clientsCount: Array.isArray(appState.clientes) ? appState.clientes.length : 0,
        salesStats,
        paymentMix,
        pendingSales,
        totalPendingAll,
        lowStock,
        outdatedKits,
        inactiveClients,
        topClients: clientsAbcPeriodo.filter(r => (r.metrics?.pedidosCount || 0) > 0).slice(0, 5),
        topProducts: productsAbcPeriodo.slice(0, 5),
        capitalEstoque,
        prateleiraTotal,
        kitsCount: kits.length,
        avulsosCount: avulsos.length,
        totalPendencias: pendingSales.length + lowStock.length + outdatedKits.length + inactiveClients.length
    };
}

function openDashboardSalesAll() {
    if (typeof switchTab === 'function') switchTab('historico');
    if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
    if (typeof setSaleStatusFilter === 'function') setSaleStatusFilter('todas');
}

function openDashboardPendingSales() {
    if (typeof switchTab === 'function') switchTab('historico');
    if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
    if (typeof setSaleStatusFilter === 'function') setSaleStatusFilter('pendente');
}

function openDashboardAbcView() {
    if (typeof switchTab === 'function') switchTab('clientes');
    if (typeof setClientsSubTab === 'function') setClientsSubTab('abc');
}

function renderDashboardShell() {
    const root = document.getElementById('dashboard-root');
    if (!root) return;
    const d = getDashboardData(dashboardPeriod);
    const s = d.salesStats;

    const periodPill = (key, label) => `<button type="button" onclick="setDashboardPeriod('${key}')" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${d.period === key ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}">${label}</button>`;

    const radarPendingHtml = d.pendingSales.slice(0, 3).map(v => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
            <div class="min-w-0 flex-1"><span class="font-bold block truncate text-slate-800 dark:text-slate-100">${escapeHtml(v.cliente_nome || 'Cliente Balcão')}</span><span class="text-[11px] text-slate-400">${escapeHtml(v.pagamento?.metodo || 'Pix')} • ${new Date(v.data_criacao).toLocaleDateString('pt-BR')}</span></div>
            <div class="flex items-center gap-2 shrink-0"><strong class="text-amber-600 dark:text-amber-400">${formatCurrency(v.valor_total)}</strong><button type="button" onclick="quickMarkSalePaid('${v.id}')" class="lotus-btn-secondary">Marcar Pago</button></div>
        </div>`).join('');

    const radarInactiveHtml = d.inactiveClients.slice(0, 3).map(r => {
        const wa = typeof buildClientWhatsAppUrl === 'function' ? buildClientWhatsAppUrl(r.client) : null;
        return `<div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
            <div class="min-w-0 flex-1 flex items-center gap-2">${typeof getAbcBadgeHTML === 'function' ? getAbcBadgeHTML(r.classe) : ''}<div class="min-w-0"><span class="font-bold block truncate">${escapeHtml(r.client.nome)}</span><span class="text-[11px] text-slate-400">Há ${r.metrics.diasSemComprar}d sem comprar</span></div></div>
            ${wa ? `<a href="${wa}" target="_blank" class="lotus-btn-secondary text-emerald-500">WhatsApp</a>` : ''}
        </div>`;
    }).join('');

    const radarStockHtml = d.lowStock.slice(0, 4).map(i => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs">
            <span class="font-semibold truncate">${escapeHtml(i.nome)}</span>
            <span class="shrink-0 font-bold text-rose-500 whitespace-nowrap">${formatQty(i.estoque_atual, i.unidade)} / mín ${formatQty(i.estoque_minimo, i.unidade)}</span>
        </div>`).join('');

    const radarOutdatedHtml = d.outdatedKits.slice(0, 3).map(k => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
            <span class="font-semibold truncate">Kit defasado: ${escapeHtml(k.nome)}</span>
            <button type="button" onclick="syncSavedKitWithCatalog('${k.id}')" class="lotus-btn-secondary text-amber-500">Sincronizar</button>
        </div>`).join('');

    const radarBodyHtml = d.totalPendencias === 0
        ? `<div class="py-6 text-center text-xs text-emerald-500 font-bold">Operação 100% em dia! Nenhuma pendência no radar.</div>`
        : `<div class="space-y-2">
            ${radarPendingHtml}
            ${radarInactiveHtml}
            ${radarStockHtml}
            ${radarOutdatedHtml}
            ${d.lowStock.length > 0 ? `<div class="pt-1 flex justify-end"><button type="button" onclick="openShoppingListModal()" class="text-xs font-bold text-lotus-accent hover:underline">Abrir Lista de Compras (${d.lowStock.length}) &rarr;</button></div>` : ''}
        </div>`;

    const mixHtml = d.paymentMix.length === 0
        ? `<p class="text-xs text-slate-400 py-6 text-center">Nenhuma venda neste período.</p>`
        : d.paymentMix.map(m => `
            <div class="space-y-1 text-xs">
                <div class="flex justify-between gap-2"><span><strong>${escapeHtml(m.metodo)}</strong> (${m.count})</span><strong class="shrink-0">${formatCurrency(m.total)} <span class="text-[11px] text-slate-400">(${m.sharePct}%)</span></strong></div>
                <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full bg-lotus-accent rounded-full" style="width:${Math.max(5, Math.round(m.sharePct))}%"></div></div>
            </div>`).join('');

    const recentLogs = [
        ...(appState.vendas || []).filter(v => !v.estornado).map(v => ({ data: v.data_criacao, tipo: `Venda (${v.pagamento?.status === 'pago' ? 'Pago' : 'Pendente'})`, desc: `${v.cliente_nome || 'Balcão'} • ${v.pagamento?.metodo || 'Pix'}`, val: v.valor_total || 0 })),
        ...(appState.historico_compras || []).filter(c => !c.estornado).map(c => ({ data: c.data, tipo: 'Compra', desc: c.fornecedor || 'Entrada', val: c.valor_total || 0 })),
        ...(appState.historico_baixas || []).filter(b => !b.estornado).map(b => ({ data: b.data, tipo: b.tipo === 'montagem_kit' ? 'Montagem' : 'Saída', desc: b.descricao || b.motivo || 'Movimentação', val: null }))
    ].sort((a, b) => new Date(b.data) - new Date(a.data)).slice(0, 4);

    const recentHtml = recentLogs.length === 0
        ? `<p class="text-xs text-slate-400 py-5 text-center">Nenhuma movimentação recente.</p>`
        : recentLogs.map(r => `<div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"><div class="min-w-0 flex-1"><span class="font-semibold block truncate">${escapeHtml(r.desc)}</span><span class="text-[10px] text-slate-400">${escapeHtml(r.tipo)} • ${new Date(r.data).toLocaleDateString('pt-BR')}</span></div>${r.val !== null ? `<strong class="shrink-0">${formatCurrency(r.val)}</strong>` : ''}</div>`).join('');

    const topCliHtml = d.topClients.length === 0
        ? `<p class="text-xs text-slate-400 py-5 text-center">Cadastre clientes e registre vendas para gerar o ranking.</p>`
        : d.topClients.map((r, i) => `
            <button type="button" onclick="openClientProfileModal('${r.client.id}')" class="btn-press w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:border-lotus-accent/50 border border-transparent text-xs transition text-left">
                <div class="min-w-0 flex-1 flex items-center gap-2">${typeof getAbcBadgeHTML === 'function' ? getAbcBadgeHTML(r.classe) : ''}<span class="font-bold truncate">${i + 1}. ${escapeHtml(r.client.nome)}</span></div>
                <strong class="shrink-0 text-emerald-500">${formatCurrency(r.metrics.ltvLucro)} <span class="text-[10px] text-slate-400">(${r.sharePct}%)</span></strong>
            </button>`).join('');

    const topProdHtml = d.topProducts.length === 0
        ? `<p class="text-xs text-slate-400 py-5 text-center">Registre vendas para visualizar os produtos mais lucrativos.</p>`
        : d.topProducts.map((r, i) => `
            <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                <div class="min-w-0 flex-1 flex items-center gap-2">${typeof getAbcBadgeHTML === 'function' ? getAbcBadgeHTML(r.classe) : ''}<div class="min-w-0"><span class="font-bold block truncate">${i + 1}. ${escapeHtml(r.nome)}</span><span class="text-[10px] text-slate-400">${formatQty(r.quantidade)} un • ${r.tipo === 'kit' ? 'Kit' : 'Avulso'}</span></div></div>
                <strong class="shrink-0 text-emerald-500">${formatCurrency(r.lucro)} <span class="text-[10px] text-slate-400">(${r.sharePct}%)</span></strong>
            </div>`).join('');

    const hasPortfolio = (d.kitsCount + d.avulsosCount) > 0;
    const hasClients = d.clientsCount > 0;
    const onboardingStep = (num, title, desc, done, onclick) => `
        <button type="button" onclick="${onclick}" class="btn-press w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 hover:border-lotus-accent/60 text-left transition">
            <div class="flex items-center gap-3 min-w-0">
                <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${done ? 'bg-emerald-500/15 text-emerald-500' : 'bg-lotus-soft text-lotus-accent'}">${done ? '&#10003;' : num}</span>
                <div class="min-w-0"><strong class="text-xs font-bold block truncate ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}">${title}</strong><span class="text-[11px] text-slate-400 block truncate">${desc}</span></div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 shrink-0"></i>
        </button>`;

    const hasOpsPendencies = d.lowStock.length > 0 || d.outdatedKits.length > 0;
    const radarCardHtml = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div class="flex items-center justify-between"><h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="bell-ring" class="w-4 h-4 text-amber-500"></i> Radar de Pendências (${d.totalPendencias})</h3><span class="text-[11px] text-slate-400">Ações de 1 clique</span></div>
            ${radarBodyHtml}
        </div>`;

    const bodySectionsHtml = !d.hasSales
        ? `<div class="grid grid-cols-1 ${hasOpsPendencies ? 'lg:grid-cols-2' : ''} gap-5 items-start">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <div>
                            <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="sparkles" class="w-4 h-4 text-lotus-accent"></i> Primeiros Passos no Lótus</h3>
                            <p class="text-xs text-slate-400 mt-0.5">Complete o básico para liberar Mix de Pagamentos, Radar completo e Curva ABC.</p>
                        </div>
                    </div>
                    <div class="space-y-2">
                        ${onboardingStep(1, '1. Conferir Produtos & Kits', hasPortfolio ? `${d.kitsCount} kit(s) e ${d.avulsosCount} avulso(s) cadastrados` : 'Monte seu primeiro kit ou habilite venda avulsa', hasPortfolio, "switchTab('kits')")}
                        ${onboardingStep(2, '2. Cadastrar 1º Cliente', hasClients ? `${d.clientsCount} cliente(s) na carteira` : 'Opcional: vincule pedidos para calcular LTV e reativação', hasClients, 'openClientModal()')}
                        ${onboardingStep(3, '3. Registrar 1ª Venda', 'Lance um pedido para acompanhar lucro líquido real e pagamentos', false, 'openNovaVendaModal()')}
                    </div>
                </div>
                ${hasOpsPendencies ? radarCardHtml : ''}
           </div>`
        : `${typeof renderDashboardAnalyticsSection === 'function' ? renderDashboardAnalyticsSection(d.vendasPeriodo) : ''}
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                ${radarCardHtml}
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="credit-card" class="w-4 h-4 text-lotus-accent"></i> Mix por Método de Pagamento</h3>
                    <div class="space-y-2.5">${mixHtml}</div>
                </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm flex items-center gap-2 min-w-0 truncate"><i data-lucide="award" class="w-4 h-4 text-lotus-accent shrink-0"></i> Top Clientes (Lucro Real)</h3><button type="button" onclick="openDashboardAbcView()" class="text-xs font-bold text-lotus-accent hover:underline shrink-0">Ver ABC completa</button></div>
                    <div class="space-y-2">${topCliHtml}</div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm flex items-center gap-2 min-w-0 truncate"><i data-lucide="trending-up" class="w-4 h-4 text-emerald-500 shrink-0"></i> Top Produtos &amp; Kits</h3><button type="button" onclick="switchTab('kits')" class="text-xs font-bold text-lotus-accent hover:underline shrink-0">Ver Portfólio</button></div>
                    <div class="space-y-2">${topProdHtml}</div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm flex items-center gap-2 min-w-0 truncate"><i data-lucide="history" class="w-4 h-4 text-lotus-accent shrink-0"></i> Movimentações Recentes</h3><button type="button" onclick="openDashboardSalesAll()" class="text-xs font-bold text-lotus-accent hover:underline shrink-0">Ver tudo</button></div>
                    <div class="space-y-2">${recentHtml}</div>
                </div>
            </div>`;

    root.innerHTML = `
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="min-w-0">
                <h2 class="text-2xl font-bold tracking-tight">Dashboard Lótus</h2>
                <p class="text-sm text-slate-500 dark:text-slate-400">Visão financeira real, pendências e Curva ABC.</p>
            </div>
            <div class="flex flex-wrap items-center gap-3">
                <div class="inline-flex p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">${periodPill('7d', '7 dias')}${periodPill('30d', '30 dias')}${periodPill('mes', 'Este mês')}${periodPill('tudo', 'Tudo')}</div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="openClientModal()" class="lotus-btn-secondary"><i data-lucide="user-plus" class="w-3.5 h-3.5 text-lotus-accent"></i> + Cliente</button>
                    <button type="button" onclick="openNovaCompraModal()" class="lotus-btn-secondary"><i data-lucide="shopping-bag" class="w-3.5 h-3.5"></i> + Compra</button>
                    <button type="button" onclick="openNovaVendaModal()" class="lotus-btn-primary"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Nova Venda</button>
                </div>
            </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <button type="button" onclick="openDashboardSalesAll()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Recebido (Pago)</span>
                <strong class="text-2xl font-bold text-emerald-500 block mt-1">${formatCurrency(s.totalRecebido)}</strong>
                <span class="text-xs text-slate-400 mt-1 block truncate">Faturado: ${formatCurrency(s.totalFaturado)} (${s.count} venda(s))</span>
            </button>
            <button type="button" onclick="openDashboardSalesAll()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Lucro Líquido Real</span>
                <strong class="text-2xl font-bold text-lotus-accent block mt-1">${formatCurrency(s.totalLucro)}</strong>
                <span class="text-xs text-slate-400 mt-1 block truncate">Margem: ${formatPercent(s.margemMedia)} • Ticket: ${formatCurrency(s.ticketMedio)}</span>
            </button>
            <button type="button" onclick="openDashboardPendingSales()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 shadow-sm transition">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">A Receber (Pendentes)</span>
                <strong class="text-2xl font-bold ${d.totalPendingAll > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-500'} block mt-1">${formatCurrency(d.totalPendingAll)}</strong>
                <span class="text-xs text-slate-400 mt-1 block truncate">${d.pendingSales.length} pagamento(s) em aberto</span>
            </button>
            <button type="button" onclick="switchTab('itens')" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">Estoque &amp; Portfólio</span>
                <strong class="text-2xl font-bold text-slate-900 dark:text-white block mt-1">${formatCurrency(d.capitalEstoque)}</strong>
                <span class="text-xs text-slate-400 mt-1 block truncate">${d.kitsCount} kits • ${d.avulsosCount} avulsos • ${d.prateleiraTotal} prontos</span>
            </button>
        </div>

        ${bodySectionsHtml}`;

    if (window.lucide) window.lucide.createIcons();
}
