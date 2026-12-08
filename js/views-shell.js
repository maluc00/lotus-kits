/**
 * ============================================================================
 * Sistema Lótus - Dashboard Acionável Desafogado (UX v3)
 * KPIs com Δ%, Radar Agrupado, Desempenho, Atividade Recente (10) & Análises
 * Arquivo: js/views-shell.js (< 420 linhas)
 * ============================================================================
 */

var dashboardPeriod = typeof getLotusUiPref === 'function' ? getLotusUiPref('dashboard_period', '30d') : '30d';

function setDashboardPeriod(period) {
    dashboardPeriod = ['7d', '30d', 'mes', 'tudo'].includes(period) ? period : '30d';
    if (typeof setLotusUiPref === 'function') setLotusUiPref('dashboard_period', dashboardPeriod);
    renderDashboardShell();
}

function setDashboardAnalyticsOpen(isOpen) {
    if (typeof setLotusUiPref === 'function') setLotusUiPref('dashboard_analytics_open', Boolean(isOpen));
}

function _computePeriodDelta(cur, prev) {
    if (prev === null || prev === undefined) return null;
    const c = Number(cur || 0);
    const p = Number(prev || 0);
    if (p === 0) return c > 0 ? { pct: 100, isNew: true } : { pct: 0, isNew: false };
    return { pct: Number((((c - p) / Math.abs(p)) * 100).toFixed(1)), isNew: false };
}

function _renderDeltaBadge(delta) {
    if (!delta) return '';
    if (delta.isNew) return '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">Novo</span>';
    if (delta.pct > 0) return `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">+${delta.pct.toFixed(1).replace('.', ',')}%</span>`;
    if (delta.pct < 0) return `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-500 whitespace-nowrap shrink-0">${delta.pct.toFixed(1).replace('.', ',')}%</span>`;
    return '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-400 whitespace-nowrap shrink-0">0%</span>';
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

    let vendasAnterior = null;
    let periodCompareLabel = 'histórico completo';
    let periodShortLabel = 'Tudo';
    if (period === '7d') {
        periodCompareLabel = '7 dias anteriores';
        periodShortLabel = 'Últimos 7d';
        vendasAnterior = activeSales.filter(v => {
            const dt = new Date(v.data_criacao);
            if (Number.isNaN(dt.getTime())) return false;
            const diffMs = now.getTime() - dt.getTime();
            return diffMs > (7 * 86400000) && diffMs <= (14 * 86400000);
        });
    } else if (period === '30d') {
        periodCompareLabel = '30 dias anteriores';
        periodShortLabel = 'Últimos 30d';
        vendasAnterior = activeSales.filter(v => {
            const dt = new Date(v.data_criacao);
            if (Number.isNaN(dt.getTime())) return false;
            const diffMs = now.getTime() - dt.getTime();
            return diffMs > (30 * 86400000) && diffMs <= (60 * 86400000);
        });
    } else if (period === 'mes') {
        periodCompareLabel = 'mês anterior';
        periodShortLabel = 'Este mês';
        const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
        const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
        vendasAnterior = activeSales.filter(v => {
            const dt = new Date(v.data_criacao);
            return !Number.isNaN(dt.getTime()) && dt.getMonth() === prevMonth && dt.getFullYear() === prevYear;
        });
    }

    const emptyStats = { count: 0, totalFaturado: 0, totalRecebido: 0, totalPendente: 0, pendentesCount: 0, totalLucro: 0, margemMedia: 0, ticketMedio: 0, porMetodo: {} };
    const salesStats = typeof getSalesSummaryStats === 'function' ? getSalesSummaryStats(vendasPeriodo) : emptyStats;
    const prevSalesStats = vendasAnterior && typeof getSalesSummaryStats === 'function' ? getSalesSummaryStats(vendasAnterior) : null;

    const deltas = prevSalesStats ? {
        faturado: _computePeriodDelta(salesStats.totalFaturado, prevSalesStats.totalFaturado),
        lucro: _computePeriodDelta(salesStats.totalLucro, prevSalesStats.totalLucro),
        ticket: _computePeriodDelta(salesStats.ticketMedio, prevSalesStats.ticketMedio)
    } : { faturado: null, lucro: null, ticket: null };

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
    const lowStock = itens.filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5)));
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
        periodShortLabel,
        periodCompareLabel,
        hasSales: activeSales.length > 0,
        vendasPeriodo,
        clientsCount: Array.isArray(appState.clientes) ? appState.clientes.length : 0,
        salesStats,
        prevSalesStats,
        deltas,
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
    if (typeof setHistoryPeriod === 'function') setHistoryPeriod(dashboardPeriod);
    if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
    if (typeof setSaleStatusFilter === 'function') setSaleStatusFilter('todas');
}

function openDashboardPendingSales() {
    if (typeof switchTab === 'function') switchTab('historico');
    if (typeof setHistoryPeriod === 'function') setHistoryPeriod('tudo');
    if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
    if (typeof setSaleStatusFilter === 'function') setSaleStatusFilter('pendente');
}

function openDashboardAbcView() {
    if (typeof switchTab === 'function') switchTab('clientes');
    if (typeof setClientsSubTab === 'function') setClientsSubTab('abc');
}

function openDashboardReativacaoView() {
    if (typeof switchTab === 'function') switchTab('clientes');
    if (typeof setClientsSubTab === 'function') setClientsSubTab('reativacao');
}

function openDashboardLowStockView() {
    if (typeof switchTab === 'function') switchTab('itens');
    if (typeof setCatalogCategory === 'function') setCatalogCategory('ESTOQUE_BAIXO');
}

function openDashboardOutdatedKitsView() {
    if (typeof switchTab === 'function') switchTab('kits');
    if (typeof setPortfolioTypeFilter === 'function') setPortfolioTypeFilter('kits');
}

function openDashboardHistorySubTab(subTab = 'vendas') {
    if (typeof switchTab === 'function') switchTab('historico');
    if (typeof setHistoryPeriod === 'function') setHistoryPeriod(dashboardPeriod);
    if (typeof setHistoryTab === 'function') setHistoryTab(['vendas', 'entradas', 'saidas'].includes(subTab) ? subTab : 'vendas');
}

function _buildDashboardRadarCard(d) {
    const groups = [];
    if (d.pendingSales.length > 0) {
        const rows = d.pendingSales.slice(0, 3).map(v => `
            <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <div class="min-w-0 flex-1"><span class="font-bold block truncate text-slate-800 dark:text-slate-100">${escapeHtml(v.cliente_nome || 'Cliente Balcão')}</span><span class="text-[11px] text-slate-400">${escapeHtml(v.pagamento?.metodo || 'Pix')} • ${new Date(v.data_criacao).toLocaleDateString('pt-BR')}</span></div>
                <div class="flex items-center gap-2 shrink-0"><strong class="text-amber-600 dark:text-amber-400">${formatCurrency(v.valor_total)}</strong><button type="button" onclick="quickMarkSalePaid('${v.id}')" class="lotus-btn-secondary">Marcar Pago</button></div>
            </div>`).join('');
        groups.push(`<div class="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-2"><div class="flex items-center justify-between gap-2 text-xs"><strong class="text-amber-500">Cobranças (${d.pendingSales.length})</strong><button type="button" onclick="openDashboardPendingSales()" class="font-bold text-lotus-accent hover:underline">Ver todos (${d.pendingSales.length}) &rarr;</button></div>${rows}</div>`);
    }
    if (d.inactiveClients.length > 0) {
        const rows = d.inactiveClients.slice(0, 3).map(r => {
            const wa = typeof buildClientWhatsAppUrl === 'function' ? buildClientWhatsAppUrl(r.client) : null;
            return `<div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-xs">
                <div class="min-w-0 flex-1 flex items-center gap-2">${typeof getAbcBadgeHTML === 'function' ? getAbcBadgeHTML(r.classe) : ''}<div class="min-w-0"><span class="font-bold block truncate">${escapeHtml(r.client.nome)}</span><span class="text-[11px] text-slate-400">Há ${r.metrics.diasSemComprar}d sem comprar</span></div></div>
                ${wa ? `<a href="${wa}" target="_blank" onclick="recordClientContact('${r.client.id}', 'WhatsApp'); renderDashboardShell();" class="lotus-btn-secondary text-emerald-500">WhatsApp</a>` : ''}
            </div>`;
        }).join('');
        groups.push(`<div class="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-2"><div class="flex items-center justify-between gap-2 text-xs"><strong class="text-lotus-accent">Reativar (${d.inactiveClients.length})</strong><button type="button" onclick="openDashboardReativacaoView()" class="font-bold text-lotus-accent hover:underline">Ver todos (${d.inactiveClients.length}) &rarr;</button></div>${rows}</div>`);
    }
    if (d.lowStock.length > 0) {
        const rows = d.lowStock.slice(0, 3).map(i => `
            <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs">
                <span class="font-semibold truncate">${escapeHtml(i.nome)}</span>
                <span class="shrink-0 font-bold text-rose-500 whitespace-nowrap">${formatQty(i.estoque_atual, i.unidade)} / mín ${formatQty(i.estoque_minimo, i.unidade)}</span>
            </div>`).join('');
        groups.push(`<div class="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-2"><div class="flex flex-wrap items-center justify-between gap-2 text-xs"><strong class="text-rose-500">Estoque baixo (${d.lowStock.length})</strong><div class="flex items-center gap-2.5"><button type="button" onclick="openShoppingListModal()" class="font-semibold text-slate-500 dark:text-slate-300 hover:text-lotus-accent">Lista de Compras</button><button type="button" onclick="openDashboardLowStockView()" class="font-bold text-lotus-accent hover:underline">Ver todos (${d.lowStock.length}) &rarr;</button></div></div>${rows}<p class="text-[11px] text-slate-400">Capital em estoque: <strong class="text-slate-600 dark:text-slate-300">${formatCurrency(d.capitalEstoque)}</strong></p></div>`);
    }
    if (d.outdatedKits.length > 0) {
        const rows = d.outdatedKits.slice(0, 3).map(k => `
            <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <span class="font-semibold truncate">${escapeHtml(k.nome)}</span>
                <button type="button" onclick="syncSavedKitWithCatalog('${k.id}')" class="lotus-btn-secondary text-amber-500">Sincronizar</button>
            </div>`).join('');
        groups.push(`<div class="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-2"><div class="flex items-center justify-between gap-2 text-xs"><strong class="text-amber-500">Kits defasados (${d.outdatedKits.length})</strong><button type="button" onclick="openDashboardOutdatedKitsView()" class="font-bold text-lotus-accent hover:underline">Ver todos (${d.outdatedKits.length}) &rarr;</button></div>${rows}</div>`);
    }

    const body = d.totalPendencias === 0
        ? `<div class="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"><span class="text-emerald-500 font-bold">Operação 100% em dia! Nenhuma pendência no radar.</span><span class="text-slate-400">Capital em estoque: <strong class="text-slate-700 dark:text-slate-200">${formatCurrency(d.capitalEstoque)}</strong></span></div>`
        : `<div class="grid grid-cols-1 ${groups.length > 1 ? 'md:grid-cols-2' : ''} gap-3">${groups.join('')}</div>`;

    return `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="bell-ring" class="w-4 h-4 text-amber-500"></i> Precisa de você &bull; Radar de Pendências (${d.totalPendencias})</h3>
                <span class="text-[11px] text-slate-400">Total atual &bull; Ações de 1 clique</span>
            </div>
            ${body}
        </div>`;
}

function renderDashboardShell() {
    const root = document.getElementById('dashboard-root');
    if (!root) return;
    const d = getDashboardData(dashboardPeriod);
    const s = d.salesStats;
    const analyticsOpen = typeof getLotusUiPref === 'function' ? Boolean(getLotusUiPref('dashboard_analytics_open', false)) : false;

    const periodPill = (key, label) => `<button type="button" onclick="setDashboardPeriod('${key}')" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${d.period === key ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}">${label}</button>`;
    const scopeTag = (txt) => `<span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-400 whitespace-nowrap shrink-0">${escapeHtml(txt)}</span>`;

    const radarCardHtml = _buildDashboardRadarCard(d);

    const mixHtml = d.paymentMix.length === 0
        ? `<p class="text-xs text-slate-400 py-6 text-center">Nenhuma venda neste período.</p>`
        : d.paymentMix.map(m => `
            <div class="space-y-1 text-xs">
                <div class="flex justify-between gap-2"><span><strong>${escapeHtml(m.metodo)}</strong> (${m.count})</span><strong class="shrink-0">${formatCurrency(m.total)} <span class="text-[11px] text-slate-400">(${m.sharePct}%)</span></strong></div>
                <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full bg-lotus-accent rounded-full" style="width:${Math.max(5, Math.round(m.sharePct))}%"></div></div>
            </div>`).join('');

    const recentLogs = [
        ...(appState.vendas || []).filter(v => v && !v.estornado).map(v => ({
            data: v.data_criacao, subTab: 'vendas', tipo: 'Venda',
            badgeCls: (v.pagamento?.status || 'pago') === 'pago' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500',
            desc: `${v.cliente_nome || 'Balcão'} • ${v.pagamento?.metodo || 'Pix'}`, val: Number(v.valor_total || 0)
        })),
        ...(appState.historico_compras || []).filter(c => c && !c.estornado).map(c => ({
            data: c.data, subTab: 'entradas', tipo: 'Compra',
            badgeCls: 'bg-sky-500/15 text-sky-500',
            desc: c.fornecedor || 'Entrada de estoque', val: Number(c.valor_total || 0)
        })),
        ...(appState.historico_baixas || []).filter(b => b && !b.estornado).map(b => ({
            data: b.data, subTab: 'saidas', tipo: b.tipo === 'montagem_kit' ? 'Montagem' : 'Baixa',
            badgeCls: 'bg-slate-500/15 text-slate-400',
            desc: b.descricao || b.motivo || 'Movimentação', val: null
        }))
    ].sort((a, b) => new Date(b.data) - new Date(a.data)).slice(0, 10);

    const recentHtml = recentLogs.length === 0
        ? `<p class="text-xs text-slate-400 py-4 text-center">Nenhuma movimentação recente.</p>`
        : recentLogs.map(r => {
            const dtShort = new Date(r.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            return `<button type="button" onclick="openDashboardHistorySubTab('${r.subTab}')" class="w-full flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 hover:border-lotus-accent/50 border border-transparent text-xs text-left transition">
                <div class="min-w-0 flex-1 flex items-center gap-2"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap shrink-0 ${r.badgeCls}">${escapeHtml(r.tipo)}</span><span class="font-medium truncate text-slate-800 dark:text-slate-100">${escapeHtml(r.desc)}</span></div>
                <div class="flex items-center gap-2.5 shrink-0">${r.val !== null ? `<strong class="text-slate-900 dark:text-white">${formatCurrency(r.val)}</strong>` : ''}<span class="text-[10px] text-slate-400 whitespace-nowrap">${dtShort}</span></div>
            </button>`;
        }).join('');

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
    const bodySectionsHtml = !d.hasSales
        ? `<div class="grid grid-cols-1 ${hasOpsPendencies ? 'lg:grid-cols-2' : ''} gap-5 items-start">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div>
                        <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="sparkles" class="w-4 h-4 text-lotus-accent"></i> Primeiros Passos no Lótus</h3>
                        <p class="text-xs text-slate-400 mt-0.5">Complete o básico para liberar Mix de Pagamentos, Radar completo e Curva ABC.</p>
                    </div>
                    <div class="space-y-2">
                        ${onboardingStep(1, '1. Conferir Produtos & Kits', hasPortfolio ? `${d.kitsCount} kit(s) e ${d.avulsosCount} avulso(s) cadastrados` : 'Monte seu primeiro kit ou habilite venda avulsa', hasPortfolio, "switchTab('kits')")}
                        ${onboardingStep(2, '2. Cadastrar 1º Cliente', hasClients ? `${d.clientsCount} cliente(s) na carteira` : 'Opcional: vincule pedidos para calcular LTV e reativação', hasClients, 'openClientModal()')}
                        ${onboardingStep(3, '3. Registrar 1ª Venda', 'Lance um pedido para acompanhar lucro líquido real e pagamentos', false, 'openNovaVendaModal()')}
                    </div>
                </div>
                ${hasOpsPendencies ? radarCardHtml : ''}
           </div>`
        : `${radarCardHtml}
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm flex items-center gap-2 min-w-0 truncate"><i data-lucide="trending-up" class="w-4 h-4 text-emerald-500 shrink-0"></i> Top Produtos &amp; Kits</h3><button type="button" onclick="switchTab('kits')" class="text-xs font-bold text-lotus-accent hover:underline shrink-0">Ver Portfólio</button></div>
                    <div class="space-y-2">${topProdHtml}</div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm flex items-center gap-2 min-w-0 truncate"><i data-lucide="award" class="w-4 h-4 text-lotus-accent shrink-0"></i> Top Clientes (Lucro Real)</h3><button type="button" onclick="openDashboardAbcView()" class="text-xs font-bold text-lotus-accent hover:underline shrink-0">Ver ABC completa</button></div>
                    <div class="space-y-2">${topCliHtml}</div>
                </div>
            </div>
            <div class="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="font-bold text-sm flex items-center gap-2 min-w-0"><i data-lucide="history" class="w-4 h-4 text-lotus-accent shrink-0"></i> Atividade Recente <span class="text-[11px] font-normal text-slate-400">(últimas ${recentLogs.length})</span></h3>
                    <div class="flex items-center gap-3 text-xs font-bold">
                        <button type="button" onclick="openDashboardHistorySubTab('vendas')" class="text-lotus-accent hover:underline">Vendas</button>
                        <button type="button" onclick="openDashboardHistorySubTab('entradas')" class="text-slate-400 hover:text-lotus-accent">Compras</button>
                        <button type="button" onclick="openDashboardHistorySubTab('saidas')" class="text-slate-400 hover:text-lotus-accent">Baixas</button>
                    </div>
                </div>
                <div class="space-y-1 max-h-[250px] overflow-y-auto pr-1">${recentHtml}</div>
            </div>
            <details id="dashboard-analytics-details"${analyticsOpen ? ' open' : ''} ontoggle="setDashboardAnalyticsOpen(this.open)" class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <summary class="cursor-pointer list-none px-5 py-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition select-none">
                    <div class="min-w-0">
                        <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="bar-chart-2" class="w-4 h-4 text-lotus-accent shrink-0"></i> Análises do Período</h3>
                        <p class="text-[11px] text-slate-400 truncate">Categorias Mais Compradas • Avulsos vs. Kits • Mix por Método de Pagamento</p>
                    </div>
                    <i data-lucide="chevron-down" class="w-4 h-4 text-slate-400 shrink-0"></i>
                </summary>
                <div class="p-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-5">
                    ${typeof renderDashboardAnalyticsSection === 'function' ? renderDashboardAnalyticsSection(d.vendasPeriodo) : ''}
                    <div class="bg-slate-50/70 dark:bg-slate-800/30 rounded-2xl p-5 border border-slate-200/70 dark:border-slate-800 space-y-3">
                        <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="credit-card" class="w-4 h-4 text-lotus-accent"></i> Mix por Método de Pagamento</h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${mixHtml}</div>
                    </div>
                </div>
            </details>`;

    root.innerHTML = `
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="min-w-0">
                <h2 class="text-2xl font-bold tracking-tight">Dashboard Lótus</h2>
                <p class="text-sm text-slate-500 dark:text-slate-400">Visão financeira • comparado a: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(d.periodCompareLabel)}</strong></p>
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

        <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <button type="button" onclick="openDashboardSalesAll()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <div class="flex items-center justify-between gap-1.5"><span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Faturado</span>${scopeTag(d.periodShortLabel)}</div>
                <div class="flex items-baseline gap-2 mt-1 flex-wrap"><strong class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">${formatCurrency(s.totalFaturado)}</strong>${_renderDeltaBadge(d.deltas.faturado)}</div>
                <span class="text-xs text-slate-400 mt-1 block truncate">Recebido: <strong class="text-emerald-500">${formatCurrency(s.totalRecebido)}</strong> • ${s.count} venda(s)</span>
            </button>
            <button type="button" onclick="openDashboardSalesAll()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <div class="flex items-center justify-between gap-1.5"><span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Lucro Líquido Real</span>${scopeTag(d.periodShortLabel)}</div>
                <div class="flex items-baseline gap-2 mt-1 flex-wrap"><strong class="text-xl sm:text-2xl font-bold text-lotus-accent">${formatCurrency(s.totalLucro)}</strong>${_renderDeltaBadge(d.deltas.lucro)}</div>
                <span class="text-xs text-slate-400 mt-1 block truncate">Margem real: ${formatPercent(s.margemMedia)}</span>
            </button>
            <button type="button" onclick="openDashboardSalesAll()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 shadow-sm transition">
                <div class="flex items-center justify-between gap-1.5"><span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Ticket Médio</span>${scopeTag(d.periodShortLabel)}</div>
                <div class="flex items-baseline gap-2 mt-1 flex-wrap"><strong class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">${formatCurrency(s.ticketMedio)}</strong>${_renderDeltaBadge(d.deltas.ticket)}</div>
                <span class="text-xs text-slate-400 mt-1 block truncate">${s.count} pedido(s) no período</span>
            </button>
            <button type="button" onclick="openDashboardPendingSales()" class="btn-press text-left bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 shadow-sm transition">
                <div class="flex items-center justify-between gap-1.5"><span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">A Receber</span>${scopeTag('Total em aberto')}</div>
                <strong class="text-xl sm:text-2xl font-bold ${d.totalPendingAll > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-500'} block mt-1">${formatCurrency(d.totalPendingAll)}</strong>
                <span class="text-xs text-slate-400 mt-1 block truncate">${d.pendingSales.length} pagamento(s) em aberto</span>
            </button>
        </div>

        ${bodySectionsHtml}`;

    if (window.lucide) window.lucide.createIcons();
}
