/**
 * ============================================================================
 * Sistema Lótus - Interface CRM de Clientes em Escala (Lista/Cards & Paginação)
 * Arquivo: js/clients-ui.js (< 420 linhas)
 * ============================================================================
 */

var clientsActiveSubTab = 'carteira'; // 'carteira' | 'abc' | 'reativacao'
var clientsAbcCriterio = 'lucro'; // Padrão global unificado (Achado #4)
var clientsSearchTerm = '';
var clientsAbcFilter = 'todos'; // 'todos' | 'A' | 'B' | 'C' | 'pendente' | 'reativar'
var clientsHealthFilter = 'todos'; // 'todos' | 'ativo' | 'atencao' | 'reativar' | 'sem_compras'
var clientsOriginFilter = 'todas';
var clientsTagFilter = 'todas';
var clientsCityFilter = 'todas';

var clientsViewMode = typeof getLotusUiPref === 'function' ? getLotusUiPref('clients_view_mode', 'auto') : 'auto';
var clientsSortField = typeof getLotusUiPref === 'function' ? getLotusUiPref('clients_sort_field', 'ltvLucro') : 'ltvLucro';
var clientsSortDir = typeof getLotusUiPref === 'function' ? getLotusUiPref('clients_sort_dir', 'desc') : 'desc';
var clientsPage = 1;
var clientsPageSize = typeof getLotusUiPref === 'function' ? (Number(getLotusUiPref('clients_page_size', 25)) || 25) : 25;
var clientsLastFilteredIds = [];

function getAbcBadgeHTML(classe) {
    const styles = {
        A: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
        B: 'bg-sky-500/15 text-sky-500 border-sky-500/30',
        C: 'bg-slate-500/15 text-slate-400 border-slate-500/30'
    };
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap shrink-0 ${styles[classe] || styles.C}">Classe ${classe || 'C'}</span>`;
}

function setClientsSubTab(tab) {
    clientsActiveSubTab = ['carteira', 'abc', 'reativacao'].includes(tab) ? tab : 'carteira';
    renderClientesView();
}

function setClientsViewMode(mode) {
    clientsViewMode = ['list', 'cards'].includes(mode) ? mode : 'auto';
    if (typeof setLotusUiPref === 'function') setLotusUiPref('clients_view_mode', clientsViewMode);
    renderCarteiraSubView(typeof document !== 'undefined' ? document.getElementById('clients-subview-container') : null);
}

function toggleClientsSort(field) {
    if (!field) return;
    if (clientsSortField === field) {
        clientsSortDir = clientsSortDir === 'asc' ? 'desc' : 'asc';
    } else {
        clientsSortField = field;
        clientsSortDir = (field === 'nome' || field === 'classe') ? 'asc' : 'desc';
    }
    clientsPage = 1;
    if (typeof setLotusUiPref === 'function') {
        setLotusUiPref('clients_sort_field', clientsSortField);
        setLotusUiPref('clients_sort_dir', clientsSortDir);
    }
    renderClientsListBody();
}

function setClientsPage(page) {
    clientsPage = Math.max(1, Number(page) || 1);
    renderClientsListBody();
}

function setClientsPageSize(size) {
    clientsPageSize = [25, 50, 100].includes(Number(size)) ? Number(size) : 25;
    clientsPage = 1;
    if (typeof setLotusUiPref === 'function') setLotusUiPref('clients_page_size', clientsPageSize);
    renderClientsListBody();
}

function setClientsAbcFilter(filter) {
    clientsAbcFilter = ['A', 'B', 'C', 'pendente', 'reativar'].includes(filter) ? filter : 'todos';
    clientsPage = 1;
    _syncClientFilterPills();
    renderClientsListBody();
}

function setClientsHealthFilter(health) {
    clientsHealthFilter = ['ativo', 'atencao', 'reativar', 'sem_compras'].includes(health) ? health : 'todos';
    clientsPage = 1;
    _syncClientFilterPills();
    renderClientsListBody();
}

function setClientsExtraFilter(kind, val) {
    if (kind === 'origin') clientsOriginFilter = val || 'todas';
    else if (kind === 'tag') clientsTagFilter = val || 'todas';
    else if (kind === 'city') clientsCityFilter = val || 'todas';
    clientsPage = 1;
    renderClientsListBody();
}

function resetClientsFilters() {
    clientsSearchTerm = '';
    clientsAbcFilter = 'todos';
    clientsHealthFilter = 'todos';
    clientsOriginFilter = 'todas';
    clientsTagFilter = 'todas';
    clientsCityFilter = 'todas';
    clientsPage = 1;
    const sub = typeof document !== 'undefined' ? document.getElementById('clients-subview-container') : null;
    if (sub && clientsActiveSubTab === 'carteira') renderCarteiraSubView(sub);
    else renderClientsListBody();
}

function handleClientsSearch(val) {
    clientsSearchTerm = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : String(val || '').toLowerCase().trim();
    clientsPage = 1;
    renderClientsListBody();
}

var handleClientsSearchDebounced = typeof lotusDebounce === 'function'
    ? lotusDebounce(handleClientsSearch, 150)
    : handleClientsSearch;

function _syncClientFilterPills() {
    if (typeof document === 'undefined') return;
    ['todos', 'A', 'B', 'C', 'pendente', 'reativar'].forEach(key => {
        const btn = document.getElementById(`btn-cli-filter-${key}`);
        if (!btn) return;
        btn.className = key === clientsAbcFilter
            ? 'btn-press px-2.5 py-1 rounded-lg text-xs font-semibold bg-lotus-accent text-white shadow-sm whitespace-nowrap shrink-0'
            : 'btn-press px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0';
    });
    ['todos', 'ativo', 'atencao', 'reativar', 'sem_compras'].forEach(key => {
        const btn = document.getElementById(`btn-cli-health-${key}`);
        if (!btn) return;
        btn.className = key === clientsHealthFilter
            ? 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-lotus-soft text-lotus-accent border border-lotus-accent/40 whitespace-nowrap shrink-0'
            : 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0';
    });
}

function _getEffectiveClientsViewMode(totalClients) {
    if (clientsViewMode === 'list' || clientsViewMode === 'cards') return clientsViewMode;
    return totalClients > 24 ? 'list' : 'cards';
}

function _sortClientRows(rows) {
    const dir = clientsSortDir === 'asc' ? 1 : -1;
    const clsOrder = { A: 0, B: 1, C: 2 };
    const healthOrder = { reativar: 0, atencao: 1, ativo: 2, sem_compras: 3 };
    const field = clientsSortField || 'ltvLucro';

    return [...rows].sort((a, b) => {
        if (field === 'nome') return dir * (a.client.nome || '').localeCompare(b.client.nome || '');
        if (field === 'classe') return dir * ((clsOrder[a.classe] ?? 9) - (clsOrder[b.classe] ?? 9));
        if (field === 'saude') return dir * ((healthOrder[a.metrics.saudeStatus] ?? 9) - (healthOrder[b.metrics.saudeStatus] ?? 9));
        if (field === 'diasSemComprar') {
            const da = a.metrics.diasSemComprar === null ? 99999 : a.metrics.diasSemComprar;
            const db = b.metrics.diasSemComprar === null ? 99999 : b.metrics.diasSemComprar;
            return dir * (da - db);
        }
        if (field === 'pedidosCount') return dir * ((a.metrics.pedidosCount || 0) - (b.metrics.pedidosCount || 0));
        if (field === 'ltvFaturamento') return dir * ((a.metrics.ltvFaturamento || 0) - (b.metrics.ltvFaturamento || 0));
        if (field === 'totalPendente') return dir * ((a.metrics.totalPendente || 0) - (b.metrics.totalPendente || 0));
        return dir * ((a.metrics.ltvLucro || 0) - (b.metrics.ltvLucro || 0));
    });
}

function renderClientesView() {
    const root = document.getElementById('clientes-root');
    if (!root) return;

    const ranked = computeClientsABC('lucro');
    const totalCli = ranked.length;
    const classeACount = ranked.filter(r => r.classe === 'A').length;
    const pendentesCount = ranked.filter(r => r.metrics.totalPendente > 0).length;
    const reativarCount = ranked.filter(r => r.metrics.precisaReativar).length;
    const ltvMedioLucro = totalCli > 0
        ? ranked.reduce((acc, r) => acc + r.metrics.ltvLucro, 0) / totalCli
        : 0;

    const subTabBtn = (key, label) => {
        const act = clientsActiveSubTab === key;
        return `<button type="button" role="tab" aria-selected="${act ? 'true' : 'false'}" onclick="setClientsSubTab('${key}')" class="lotus-tab-underline${act ? ' is-active' : ''}">${label}</button>`;
    };

    const pendStrip = pendentesCount > 0
        ? `<span class="text-slate-300 dark:text-slate-700">•</span><button type="button" onclick="setClientsSubTab('carteira'); setClientsAbcFilter('pendente');" class="hover:underline font-medium">A Receber: <strong class="text-amber-500">${pendentesCount}</strong></button>`
        : '';

    const summaryStripHtml = totalCli > 0 ? `
        <div class="lotus-summary-strip">
            <span>Carteira: <strong class="text-slate-900 dark:text-white">${totalCli}</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>VIPs Classe A (Lucro): <strong class="text-emerald-500">${classeACount}</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>LTV Médio (Lucro): <strong class="text-lotus-accent">${formatCurrency(ltvMedioLucro)}</strong></span>
            ${pendStrip}
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <button type="button" onclick="setClientsSubTab('reativacao')" class="hover:underline font-medium">Para Reativar: <strong class="${reativarCount > 0 ? 'text-amber-500' : 'text-emerald-500'}">${reativarCount}</strong></button>
        </div>` : '';

    root.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div><h2 class="text-2xl font-bold tracking-tight">Clientes (CRM)</h2><p class="text-sm text-slate-500 dark:text-slate-400">Carteira paginada, Curva ABC (Lucro Real), LTV e fila de reativação.</p></div>
            <button type="button" onclick="openClientModal()" class="lotus-btn-primary self-start sm:self-auto"><i data-lucide="user-plus" class="w-4 h-4"></i> Novo Cliente</button>
        </div>
        <div class="lotus-tabs-bar" role="tablist" aria-label="Sub-abas de Clientes">
            ${subTabBtn('carteira', 'Carteira')}
            ${subTabBtn('abc', 'Curva ABC')}
            ${subTabBtn('reativacao', `Reativação (${reativarCount})`)}
        </div>
        ${summaryStripHtml}
        <div id="clients-subview-container"></div>`;

    const sub = document.getElementById('clients-subview-container');
    if (clientsActiveSubTab === 'carteira') renderCarteiraSubView(sub, ranked);
    else if (clientsActiveSubTab === 'abc' && typeof renderAbcSubView === 'function') renderAbcSubView(sub, ranked);
    else if (typeof renderReativacaoSubView === 'function') renderReativacaoSubView(sub, ranked);

    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function renderCarteiraSubView(container, precomputed = null) {
    if (!container) return;
    const ranked = precomputed || computeClientsABC('lucro');
    const effMode = _getEffectiveClientsViewMode(ranked.length);

    const origins = Array.from(new Set(ranked.map(r => r.client.origem).filter(Boolean))).sort();
    const tags = Array.from(new Set(ranked.flatMap(r => r.client.tags || []).filter(Boolean))).sort();
    const cities = Array.from(new Set(ranked.map(r => r.client.cidade).filter(Boolean))).sort();

    const filterPill = (key, label) => `<button type="button" id="btn-cli-filter-${key}" onclick="setClientsAbcFilter('${key}')" class="btn-press px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0">${label}</button>`;
    const healthPill = (key, label) => `<button type="button" id="btn-cli-health-${key}" onclick="setClientsHealthFilter('${key}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0">${label}</button>`;
    const modeBtn = (mode, icon, label) => {
        const act = effMode === mode;
        return `<button type="button" onclick="setClientsViewMode('${mode}')" class="btn-press px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${act ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}"><i data-lucide="${icon}" class="w-3.5 h-3.5"></i><span class="hidden sm:inline">${label}</span></button>`;
    };

    container.innerHTML = `
        <div class="space-y-4">
            <div class="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
                <div class="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
                    <div class="relative flex-1 min-w-0">
                        <i data-lucide="search" class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"></i>
                        <input type="text" id="clients-search-input" value="${escapeHtml(clientsSearchTerm)}" oninput="handleClientsSearchDebounced(this.value)" placeholder="Buscar cliente por nome, WhatsApp, @instagram, cidade ou tag..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus">
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <span id="clients-filtered-count" class="text-xs font-semibold text-slate-400 whitespace-nowrap">${ranked.length} cliente(s)</span>
                        <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" role="group" aria-label="Modo de visualização da carteira">
                            ${modeBtn('list', 'list', 'Lista')}${modeBtn('cards', 'layout-grid', 'Cards')}
                        </div>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <div class="inline-flex flex-wrap p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">${filterPill('todos', 'Todos')}${filterPill('A', 'A')}${filterPill('B', 'B')}${filterPill('C', 'C')}${filterPill('pendente', 'A Receber')}${filterPill('reativar', 'Reativar')}</div>
                        <div class="inline-flex flex-wrap p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">${healthPill('todos', 'Saúde: Todas')}${healthPill('ativo', 'Ativo')}${healthPill('atencao', 'Atenção')}${healthPill('reativar', 'Reativar')}${healthPill('sem_compras', 'Novo')}</div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="setClientsExtraFilter('origin', this.value)" class="lotus-select" aria-label="Filtrar por origem"><option value="todas">Origem: Todas</option>${origins.map(o => `<option value="${escapeHtml(o)}" ${clientsOriginFilter === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>
                        ${tags.length > 0 ? `<select onchange="setClientsExtraFilter('tag', this.value)" class="lotus-select" aria-label="Filtrar por tag"><option value="todas">Tag: Todas</option>${tags.map(t => `<option value="${escapeHtml(t)}" ${clientsTagFilter === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}</select>` : ''}
                        ${cities.length > 0 ? `<select onchange="setClientsExtraFilter('city', this.value)" class="lotus-select" aria-label="Filtrar por cidade"><option value="todas">Cidade: Todas</option>${cities.map(ct => `<option value="${escapeHtml(ct)}" ${clientsCityFilter === ct ? 'selected' : ''}>${escapeHtml(ct)}</option>`).join('')}</select>` : ''}
                        <button type="button" id="btn-clients-reset-filters" onclick="resetClientsFilters()" class="hidden lotus-btn-ghost text-lotus-accent">Limpar filtros</button>
                    </div>
                </div>
            </div>
            <div id="clients-list-body"></div>
        </div>`;

    _syncClientFilterPills();
    renderClientsListBody(ranked);
}

function _buildClientCardActions(c) {
    const waUrl = typeof buildClientWhatsAppUrl === 'function' ? buildClientWhatsAppUrl(c) : null;
    const igUrl = typeof buildClientInstagramUrl === 'function' ? buildClientInstagramUrl(c) : null;
    const menuItems = [
        { label: 'Abrir Ficha', icon: 'user', onclick: `openClientProfileDrawer('${c.id}')` }
    ];
    if (igUrl) menuItems.push({ label: 'Abrir Instagram', icon: 'instagram', onclick: `openClientInstagram('${c.id}')` });
    menuItems.push({ label: 'Editar', icon: 'pencil', onclick: `openClientModal('${c.id}')` });
    menuItems.push({ label: 'Excluir', icon: 'trash-2', onclick: `confirmDeleteClient('${c.id}')`, danger: true, dividerBefore: true });
    return { waUrl, menuItems };
}

function renderClientsListBody(precomputed = null) {
    const body = typeof document !== 'undefined' ? document.getElementById('clients-list-body') : null;
    if (!body) return;
    const ranked = precomputed || computeClientsABC('lucro');
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());

    const filtered = _sortClientRows(ranked.filter(r => {
        const c = r.client;
        if (clientsAbcFilter === 'pendente' && !(r.metrics.totalPendente > 0)) return false;
        if (clientsAbcFilter === 'reativar' && !r.metrics.precisaReativar) return false;
        if (['A', 'B', 'C'].includes(clientsAbcFilter) && r.classe !== clientsAbcFilter) return false;
        if (clientsHealthFilter !== 'todos' && r.metrics.saudeStatus !== clientsHealthFilter) return false;
        if (clientsOriginFilter !== 'todas' && c.origem !== clientsOriginFilter) return false;
        if (clientsTagFilter !== 'todas' && !(c.tags || []).includes(clientsTagFilter)) return false;
        if (clientsCityFilter !== 'todas' && c.cidade !== clientsCityFilter) return false;
        if (clientsSearchTerm) {
            const hay = `${c.nome} ${c.telefone} ${c.instagram} ${c.cidade} ${(c.tags || []).join(' ')}`;
            if (!norm(hay).includes(clientsSearchTerm)) return false;
        }
        return true;
    }));

    clientsLastFilteredIds = filtered.map(r => r.client.id);
    const hasFilters = Boolean(clientsSearchTerm || clientsAbcFilter !== 'todos' || clientsHealthFilter !== 'todos' || clientsOriginFilter !== 'todas' || clientsTagFilter !== 'todas' || clientsCityFilter !== 'todas');
    const countEl = document.getElementById('clients-filtered-count');
    if (countEl) countEl.textContent = `${filtered.length} cliente(s)`;
    const resetBtn = document.getElementById('btn-clients-reset-filters');
    if (resetBtn) resetBtn.classList.toggle('hidden', !hasFilters);

    if (ranked.length === 0) {
        body.innerHTML = `<div class="text-center py-14 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"><div class="w-12 h-12 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto"><i data-lucide="users" class="w-6 h-6 text-lotus-accent"></i></div><h4 class="font-bold text-base">Nenhum cliente cadastrado ainda</h4><p class="text-xs text-slate-400 max-w-sm mx-auto">Cadastre clientes para acompanhar histórico de kits, LTV real, Curva ABC e reativação.</p><button type="button" onclick="openClientModal()" class="lotus-btn-secondary"><i data-lucide="user-plus" class="w-4 h-4 text-lotus-accent"></i> Cadastrar Primeiro Cliente</button></div>`;
        if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        body.innerHTML = `<div class="text-center py-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400 space-y-2"><p>Nenhum cliente encontrado para este filtro.</p><button type="button" onclick="resetClientsFilters()" class="lotus-btn-secondary">Limpar filtros</button></div>`;
        return;
    }

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / clientsPageSize));
    if (clientsPage > totalPages) clientsPage = totalPages;
    if (clientsPage < 1) clientsPage = 1;
    const startIdx = (clientsPage - 1) * clientsPageSize;
    const endIdx = Math.min(startIdx + clientsPageSize, totalItems);
    const paged = filtered.slice(startIdx, endIdx);
    const effMode = _getEffectiveClientsViewMode(ranked.length);

    const pagerHtml = typeof buildLotusPager === 'function' ? buildLotusPager({
        currentPage: clientsPage, totalPages, totalItems, startIdx, endIdx, pageSize: clientsPageSize,
        itemLabel: 'clientes', onPageChangeExpr: 'setClientsPage', onPageSizeChangeExpr: 'setClientsPageSize'
    }) : '';

    if (effMode === 'list') {
        const th = (lbl, field, align = 'left') => typeof buildLotusSortHeader === 'function'
            ? buildLotusSortHeader({ label: lbl, field, activeField: clientsSortField, activeDir: clientsSortDir, onSortExpr: 'toggleClientsSort', align })
            : `<th class="py-3 px-3 text-${align}">${escapeHtml(lbl)}</th>`;
        const rowsHtml = paged.map(r => {
            const c = r.client, m = r.metrics;
            const { waUrl, menuItems } = _buildClientCardActions(c);
            const recenciaTxt = m.diasSemComprar === null ? 'Sem compras' : (m.diasSemComprar === 0 ? 'Hoje' : `${m.diasSemComprar}d`);
            const tagsMini = (c.tags || []).slice(0, 2).map(t => `<span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-500 dark:text-slate-300">${escapeHtml(t)}</span>`).join('');
            return `
                <tr onclick="openClientProfileDrawer('${c.id}')" class="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition text-xs">
                    <td class="py-3 px-3 min-w-[180px]"><div class="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">${escapeHtml(c.nome)}</div><div class="flex flex-wrap items-center gap-1 mt-0.5">${tagsMini}<span class="text-[10px] text-slate-400 truncate">${escapeHtml(c.instagram || c.cidade || '')}</span></div></td>
                    <td class="py-3 px-3 text-center whitespace-nowrap">${getAbcBadgeHTML(r.classe)}</td>
                    <td class="py-3 px-3 text-center whitespace-nowrap">${typeof getClientHealthBadgeHTML === 'function' ? getClientHealthBadgeHTML(m.saudeStatus) : ''}</td>
                    <td class="py-3 px-3 text-center whitespace-nowrap text-slate-500 dark:text-slate-300">${recenciaTxt}</td>
                    <td class="py-3 px-3 text-center font-semibold">${m.pedidosCount}</td>
                    <td class="py-3 px-3 text-right font-semibold whitespace-nowrap">${formatCurrency(m.ltvFaturamento)}</td>
                    <td class="py-3 px-3 text-right font-bold text-emerald-500 whitespace-nowrap">${formatCurrency(m.ltvLucro)}</td>
                    <td class="py-3 px-3 text-right font-bold whitespace-nowrap ${m.totalPendente > 0 ? 'text-amber-500' : 'text-slate-400'}">${m.totalPendente > 0 ? formatCurrency(m.totalPendente) : '—'}</td>
                    <td onclick="event.stopPropagation()" class="py-3 px-3 text-right whitespace-nowrap"><div class="inline-flex items-center gap-1"><button type="button" onclick="openNovaVendaModal({ cliente_id: '${c.id}' })" class="lotus-btn-secondary px-2 py-1 text-[11px]"><i data-lucide="receipt" class="w-3 h-3 text-lotus-accent"></i> Vender</button>${waUrl ? `<a href="${waUrl}" target="_blank" onclick="recordClientContact('${c.id}', 'WhatsApp')" class="lotus-btn-secondary px-2 py-1" title="WhatsApp" aria-label="WhatsApp de ${escapeHtml(c.nome)}"><i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-500"></i></a>` : ''}${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('client-menu-list-' + c.id, menuItems, { ariaLabel: `Ações de ${c.nome}` }) : ''}</div></td>
                </tr>`;
        }).join('');

        body.innerHTML = `<div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm"><div class="overflow-x-auto rounded-t-2xl"><table class="w-full text-left border-collapse min-w-[880px]"><thead><tr class="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">${th('Cliente', 'nome', 'left')}${th('Classe', 'classe', 'center')}${th('Saúde', 'saude', 'center')}${th('Última Compra', 'diasSemComprar', 'center')}${th('Pedidos', 'pedidosCount', 'center')}${th('LTV Bruto', 'ltvFaturamento', 'right')}${th('Lucro', 'ltvLucro', 'right')}${th('A Receber', 'totalPendente', 'right')}<th class="py-3 px-3 text-right text-[11px] uppercase tracking-wider text-slate-400">Ações</th></tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">${rowsHtml}</tbody></table></div>${pagerHtml}</div>`;
    } else {
        const cardsHtml = paged.map(r => {
            const c = r.client, m = r.metrics;
            const { waUrl, menuItems } = _buildClientCardActions(c);
            const healthBadge = typeof getClientHealthBadgeHTML === 'function' ? getClientHealthBadgeHTML(m.saudeStatus) : '';
            const catFavBadge = m.categoriaFavorita && typeof renderDynamicCategoryBadge === 'function' ? renderDynamicCategoryBadge(m.categoriaFavorita.nome) : '';
            const recenciaTxt = m.diasSemComprar === null ? 'Sem compras' : (m.diasSemComprar === 0 ? 'Comprou hoje' : `Há ${m.diasSemComprar}d`);
            const contactHint = m.diasDesdeContato !== null ? ` • Contato ${m.diasDesdeContato === 0 ? 'hoje' : `há ${m.diasDesdeContato}d`}` : '';
            const tagsHtml = (c.tags || []).slice(0, 3).map(t => `<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-500 dark:text-slate-300">${escapeHtml(t)}</span>`).join('');
            return `
                <div onclick="openClientProfileDrawer('${c.id}')" class="cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between space-y-4 hover:border-lotus-accent/60 transition">
                    <div class="space-y-3">
                        <div class="flex items-start justify-between gap-2">
                            <div class="min-w-0 flex-1"><h4 class="font-bold text-base truncate hover:text-lotus-accent transition">${escapeHtml(c.nome)}</h4><span class="text-[11px] text-slate-400 block truncate">${escapeHtml(c.instagram || c.cidade || c.origem || 'Cliente')} • ${recenciaTxt}</span></div>
                            <div class="flex flex-wrap items-center justify-end gap-1 shrink-0">${getAbcBadgeHTML(r.classe)}${healthBadge}${m.totalPendente > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0">A Receber</span>` : ''}</div>
                        </div>
                        ${tagsHtml ? `<div class="flex flex-wrap gap-1">${tagsHtml}</div>` : ''}
                        <div class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs"><div><span class="text-[10px] text-slate-400 block uppercase">LTV Bruto</span><strong class="font-bold">${formatCurrency(m.ltvFaturamento)}</strong></div><div><span class="text-[10px] text-slate-400 block uppercase">LTV Lucro</span><strong class="font-bold text-emerald-500">${formatCurrency(m.ltvLucro)}</strong></div><div><span class="text-[10px] text-slate-400 block uppercase">Pedidos</span><strong class="font-bold text-lotus-accent">${m.pedidosCount}</strong></div></div>
                        <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-400"><div class="flex items-center gap-1.5 min-w-0">${catFavBadge}<span class="truncate">Margem <strong class="text-slate-700 dark:text-slate-200">${m.margemMediaReal}%</strong>${contactHint}</span></div></div>
                        ${m.topItens[0] ? `<p class="text-[11px] text-slate-400 truncate">Favorito: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(m.topItens[0].nome)}</strong> (${formatQty(m.topItens[0].quantidade)}x)</p>` : ''}
                    </div>
                    <div onclick="event.stopPropagation()" class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5 text-xs">
                        <button type="button" onclick="openNovaVendaModal({ cliente_id: '${c.id}' })" class="lotus-btn-primary"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender</button>
                        <div class="flex items-center gap-1.5">${waUrl ? `<a href="${waUrl}" target="_blank" onclick="recordClientContact('${c.id}', 'WhatsApp')" class="lotus-btn-secondary px-2.5" title="Chamar no WhatsApp" aria-label="Chamar ${escapeHtml(c.nome)} no WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-500"></i></a>` : ''}${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('client-menu-' + c.id, menuItems, { ariaLabel: `Ações de ${c.nome}` }) : ''}</div>
                    </div>
                </div>`;
        }).join('');
        body.innerHTML = `<div class="space-y-4"><div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">${cardsHtml}</div><div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">${pagerHtml}</div></div>`;
    }

    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

async function openClientModal(editId = null) {
    const existing = editId ? (appState.clientes || []).find(c => c.id === editId) : null;
    const values = await openPromptModal({
        title: existing ? `Editar Cliente • ${existing.nome}` : 'Cadastrar Novo Cliente',
        subtitle: 'Cadastro enxuto para vincular pedidos, LTV e contato rápido no WhatsApp.',
        icon: 'user-plus', confirmText: existing ? 'Salvar Alterações' : 'Cadastrar Cliente', size: 'xl', twoColumns: true,
        fields: [
            { name: 'nome', label: 'Nome Completo *', type: 'text', defaultValue: existing?.nome || '', placeholder: 'Ex: Mariana Souza', required: true, fullWidth: true },
            { name: 'telefone', label: 'WhatsApp / Telefone', type: 'text', defaultValue: existing?.telefone || '', placeholder: '(11) 99999-9999' },
            { name: 'instagram', label: 'Instagram', type: 'text', defaultValue: existing?.instagram || '', placeholder: '@marianasouza' },
            { name: 'cidade', label: 'Cidade / Bairro', type: 'text', defaultValue: existing?.cidade || '', placeholder: 'Ex: São Paulo - Centro' },
            { name: 'origem', label: 'Origem', type: 'select', defaultValue: existing?.origem || 'Instagram', options: CLIENT_ORIGINS.map(o => ({ value: o, label: o })) },
            { name: 'tags', label: 'Tags (separadas por vírgula)', type: 'text', defaultValue: (existing?.tags || []).join(', '), placeholder: 'VIP, Recorrente, Atacado', fullWidth: true },
            { name: 'notas', label: 'Preferências / Notas', type: 'textarea', rows: 2, defaultValue: existing?.notas || '', placeholder: 'Ex: Prefere géis beijáveis, envio discreto e novidades da linha soft', fullWidth: true }
        ]
    });
    if (!values || !values.nome) return null;
    try {
        const saved = saveClientRecord(values, editId);
        showToast(existing ? `Cliente "${saved.nome}" atualizado!` : `Cliente "${saved.nome}" cadastrado!`);
        return saved;
    } catch (err) {
        showToast(err.message, 'error');
        return null;
    }
}

function confirmDeleteClient(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    openCustomModal(
        `Excluir cliente "${cli.nome}"?`,
        'As vendas anteriores serão preservadas no histórico como Cliente Balcão.',
        () => {
            const removed = deleteClientRecord(clientId);
            if (!removed) return false;
            showToast(`Cliente "${removed.snapshot.nome}" removido.`, 'info', {
                onUndo: () => {
                    if (typeof restoreDeletedClientRecord === 'function') restoreDeletedClientRecord(removed);
                    else {
                        appState.clientes.splice(Math.min(removed.idx, appState.clientes.length), 0, removed.snapshot);
                        saveState(true);
                        if (typeof refreshAllViews === 'function') refreshAllViews();
                    }
                    showToast(`Cliente "${removed.snapshot.nome}" restaurado!`);
                }
            });
            return true;
        }
    );
}

function renderClientesShell() { return renderClientesView(); }
