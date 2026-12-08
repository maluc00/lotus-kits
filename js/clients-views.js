/**
 * ============================================================================
 * Sistema Lótus - CRM: Curva ABC Padronizada & Fila de Reativação Paginada
 * Arquivo: js/clients-views.js (< 240 linhas)
 * ============================================================================
 */

var clientsAbcViewCriterio = 'lucro'; // 'lucro' (padrão global) | 'faturamento'
var clientsAbcSearch = '';
var clientsAbcShowAllClients = false;
var clientsAbcShowAllProducts = false;

var clientsReativacaoPage = 1;
var clientsReativacaoPageSize = typeof getLotusUiPref === 'function' ? (Number(getLotusUiPref('clients_reativacao_page_size', 25)) || 25) : 25;
var clientsReativacaoHideDays = typeof getLotusUiPref === 'function' ? (Number(getLotusUiPref('clients_reativacao_hide_days', 0)) || 0) : 0;

function setClientsAbcViewCriterio(criterio) {
    clientsAbcViewCriterio = criterio === 'faturamento' ? 'faturamento' : 'lucro';
    const sub = typeof document !== 'undefined' ? document.getElementById('clients-subview-container') : null;
    if (sub && typeof clientsActiveSubTab !== 'undefined' && clientsActiveSubTab === 'abc') {
        renderAbcSubView(sub);
    }
}

function setClientsAbcCriterio(criterio) {
    return setClientsAbcViewCriterio(criterio);
}

function handleClientsAbcSearch(val) {
    clientsAbcSearch = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : String(val || '').toLowerCase().trim();
    _renderAbcListsDOM();
}

function toggleClientsAbcShowAll(which) {
    if (which === 'products') clientsAbcShowAllProducts = !clientsAbcShowAllProducts;
    else clientsAbcShowAllClients = !clientsAbcShowAllClients;
    _renderAbcListsDOM();
}

function _renderAbcListsDOM() {
    const cliSlot = typeof document !== 'undefined' ? document.getElementById('abc-clients-list-slot') : null;
    const prodSlot = typeof document !== 'undefined' ? document.getElementById('abc-products-list-slot') : null;
    if (!cliSlot || !prodSlot) return;

    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const rankedClients = computeClientsABC(clientsAbcViewCriterio).filter(r => {
        if (!clientsAbcSearch) return true;
        return norm(`${r.client.nome} ${r.client.cidade || ''} ${(r.client.tags || []).join(' ')}`).includes(clientsAbcSearch);
    });
    const rankedProducts = computeProductsABC(clientsAbcViewCriterio).filter(r => {
        if (!clientsAbcSearch) return true;
        return norm(`${r.nome} ${r.tipo}`).includes(clientsAbcSearch);
    });

    const renderList = (rows, showAll, toggleKey, getTitle, getSub, getVal, onItemClick) => {
        if (rows.length === 0) return `<p class="text-xs text-slate-400 py-8 text-center">Sem registros para este filtro.</p>`;
        const limit = showAll ? rows.length : 20;
        const visible = rows.slice(0, limit);
        const listHtml = visible.map((r, i) => {
            const clickAttr = onItemClick ? `onclick="${onItemClick(r)}"` : '';
            const cursorCls = onItemClick ? 'cursor-pointer hover:border-lotus-accent/60 transition' : '';
            return `
                <div ${clickAttr} class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs ${cursorCls}">
                    <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0 flex-1 flex items-center gap-2">${getAbcBadgeHTML(r.classe)}<span class="font-bold truncate">${i + 1}. ${escapeHtml(getTitle(r))}</span></div>
                        <strong class="shrink-0">${formatCurrency(getVal(r))} <span class="text-[10px] text-slate-400">(${r.sharePct}%)</span></strong>
                    </div>
                    <div class="flex items-center justify-between text-[11px] text-slate-400"><span>${escapeHtml(getSub(r))}</span><span>Acum.: ${r.cumPct}%</span></div>
                    <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-lotus-accent rounded-full" style="width:${Math.max(4, Math.round(r.sharePct))}%"></div></div>
                </div>`;
        }).join('');
        const moreBtn = rows.length > 20
            ? `<div class="pt-2 text-center"><button type="button" onclick="toggleClientsAbcShowAll('${toggleKey}')" class="lotus-btn-secondary">${showAll ? 'Mostrar apenas Top 20' : `Ver todos (${rows.length})`}</button></div>`
            : '';
        return listHtml + moreBtn;
    };

    const navIds = rankedClients.map(r => r.client.id);
    cliSlot.innerHTML = renderList(
        rankedClients,
        clientsAbcShowAllClients,
        'clients',
        r => r.client.nome,
        r => `${r.metrics.pedidosCount} pedido(s) • Ticket ${formatCurrency(r.metrics.ticketMedio)}`,
        r => r.valor,
        r => {
            if (typeof clientsLastFilteredIds !== 'undefined') clientsLastFilteredIds = navIds;
            return `openClientProfileDrawer('${r.client.id}')`;
        }
    );
    prodSlot.innerHTML = renderList(
        rankedProducts,
        clientsAbcShowAllProducts,
        'products',
        r => r.nome,
        r => `${formatQty(r.quantidade)} un • ${r.tipo === 'kit' ? 'Kit' : 'Avulso'} • Lucro ${formatCurrency(r.lucro)}`,
        r => clientsAbcViewCriterio === 'lucro' ? r.lucro : r.faturamento,
        null
    );
}

function renderAbcSubView(container) {
    if (!container) return;
    const valProp = clientsAbcViewCriterio === 'lucro' ? 'Lucro Real' : 'Faturamento';

    container.innerHTML = `
        <div class="space-y-4">
            <div class="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div class="relative flex-1 min-w-0">
                    <i data-lucide="search" class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input type="text" id="clients-abc-search" value="${escapeHtml(clientsAbcSearch)}" oninput="handleClientsAbcSearch(this.value)" placeholder="Filtrar clientes ou produtos na Curva ABC..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus">
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <span class="text-[11px] text-slate-400 hidden sm:inline">Selo global: Lucro Real</span>
                    <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                        <button type="button" onclick="setClientsAbcViewCriterio('lucro')" class="px-3 py-1.5 rounded-lg font-semibold ${clientsAbcViewCriterio === 'lucro' ? 'bg-white dark:bg-slate-900 text-emerald-500 shadow-sm' : 'text-slate-400'}">Por Lucro Real</button>
                        <button type="button" onclick="setClientsAbcViewCriterio('faturamento')" class="px-3 py-1.5 rounded-lg font-semibold ${clientsAbcViewCriterio === 'faturamento' ? 'bg-white dark:bg-slate-900 text-lotus-accent shadow-sm' : 'text-slate-400'}">Por Faturamento</button>
                    </div>
                </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm">Curva ABC de Clientes (${valProp})</h3><span class="text-[11px] text-slate-400 whitespace-nowrap">80% A • 15% B • 5% C</span></div>
                    <div id="abc-clients-list-slot" class="space-y-2 max-h-[28rem] overflow-y-auto pr-1"></div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm">Curva ABC Produtos &amp; Kits (${valProp})</h3><span class="text-[11px] text-slate-400 whitespace-nowrap">80% A • 15% B • 5% C</span></div>
                    <div id="abc-products-list-slot" class="space-y-2 max-h-[28rem] overflow-y-auto pr-1"></div>
                </div>
            </div>
        </div>`;
    _renderAbcListsDOM();
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function setClientsReativacaoHideDays(days) {
    clientsReativacaoHideDays = Math.max(0, Number(days) || 0);
    clientsReativacaoPage = 1;
    if (typeof setLotusUiPref === 'function') setLotusUiPref('clients_reativacao_hide_days', clientsReativacaoHideDays);
    if (typeof renderClientesView === 'function') renderClientesView();
}

function setClientsReativacaoPage(page) {
    clientsReativacaoPage = Math.max(1, Number(page) || 1);
    if (typeof renderClientesView === 'function') renderClientesView();
}

function setClientsReativacaoPageSize(size) {
    clientsReativacaoPageSize = [25, 50, 100].includes(Number(size)) ? Number(size) : 25;
    clientsReativacaoPage = 1;
    if (typeof setLotusUiPref === 'function') setLotusUiPref('clients_reativacao_page_size', clientsReativacaoPageSize);
    if (typeof renderClientesView === 'function') renderClientesView();
}

function markClientContactedFromQueue(clientId) {
    const cli = typeof recordClientContact === 'function' ? recordClientContact(clientId, 'Manual') : null;
    if (!cli) return false;
    if (typeof showToast === 'function') showToast(`Contato registrado para "${cli.nome}"!`);
    if (typeof renderClientesView === 'function') renderClientesView();
    return true;
}

function renderReativacaoSubView(container, ranked) {
    if (!container) return;
    const ordemCls = { A: 0, B: 1, C: 2 };
    const allInactive = (ranked || []).filter(r => r.metrics.precisaReativar)
        .sort((a, b) => (ordemCls[a.classe] - ordemCls[b.classe]) || ((b.metrics.diasSemComprar || 0) - (a.metrics.diasSemComprar || 0)));

    const lista = clientsReativacaoHideDays > 0
        ? allInactive.filter(r => r.metrics.diasDesdeContato === null || r.metrics.diasDesdeContato >= clientsReativacaoHideDays)
        : allInactive;

    const totalItems = lista.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / clientsReativacaoPageSize));
    if (clientsReativacaoPage > totalPages) clientsReativacaoPage = totalPages;
    if (clientsReativacaoPage < 1) clientsReativacaoPage = 1;
    const startIdx = (clientsReativacaoPage - 1) * clientsReativacaoPageSize;
    const endIdx = Math.min(startIdx + clientsReativacaoPageSize, totalItems);
    const paged = lista.slice(startIdx, endIdx);
    const queueIds = lista.map(r => r.client.id);
    if (typeof clientsLastFilteredIds !== 'undefined') clientsLastFilteredIds = queueIds;

    const filterBar = `
        <div class="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <span class="text-slate-500 dark:text-slate-400">Fila priorizada por <strong>Classe (Lucro Real)</strong> e dias sem comprar • <strong>${totalItems}</strong> de ${allInactive.length} cliente(s)</span>
            <div class="flex items-center gap-2 shrink-0">
                <span class="text-[11px] text-slate-400">Ocultar contatados nos últimos:</span>
                <select onchange="setClientsReativacaoHideDays(this.value)" class="lotus-select" aria-label="Ocultar clientes contatados recentemente">
                    <option value="0" ${clientsReativacaoHideDays === 0 ? 'selected' : ''}>Mostrar todos</option>
                    <option value="7" ${clientsReativacaoHideDays === 7 ? 'selected' : ''}>7 dias</option>
                    <option value="15" ${clientsReativacaoHideDays === 15 ? 'selected' : ''}>15 dias</option>
                    <option value="30" ${clientsReativacaoHideDays === 30 ? 'selected' : ''}>30 dias</option>
                </select>
            </div>
        </div>`;

    if (allInactive.length === 0) {
        container.innerHTML = `<div class="py-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-emerald-500 font-bold">Todos os clientes ativos compraram dentro do ciclo esperado!</div>`;
        return;
    }

    if (lista.length === 0) {
        container.innerHTML = `<div class="space-y-3">${filterBar}<div class="py-10 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">Todos os clientes da fila foram contatados nos últimos ${clientsReativacaoHideDays} dia(s).</div></div>`;
        return;
    }

    const cardsHtml = paged.map(r => {
        const c = r.client, m = r.metrics, waUrl = buildClientWhatsAppUrl(c);
        const catFavBadge = m.categoriaFavorita && typeof renderDynamicCategoryBadge === 'function'
            ? renderDynamicCategoryBadge(m.categoriaFavorita.nome)
            : '';
        const contatoTxt = m.diasDesdeContato !== null
            ? ` • Último contato ${m.diasDesdeContato === 0 ? 'hoje' : `há ${m.diasDesdeContato}d`}`
            : '';
        return `
            <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">${getAbcBadgeHTML(r.classe)}<h4 class="font-bold text-sm">${escapeHtml(c.nome)}</h4><span class="text-amber-500 font-bold">Há ${m.diasSemComprar} dia(s) sem comprar</span>${catFavBadge}</div>
                    <p class="text-slate-400">LTV: <strong class="text-slate-700 dark:text-slate-200">${formatCurrency(m.ltvFaturamento)}</strong> (Lucro ${formatCurrency(m.ltvLucro)} • Margem ${m.margemMediaReal}%)${m.topItens[0] ? ` • Favorito: <strong>${escapeHtml(m.topItens[0].nome)}</strong>` : ''}${contatoTxt}</p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onclick="markClientContactedFromQueue('${c.id}')" class="lotus-btn-secondary" title="Marcar como contatado hoje"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-500"></i> Contatado</button>
                    <button type="button" onclick="openClientProfileDrawer('${c.id}', { initialTab: 'mensagens' })" class="lotus-btn-secondary"><i data-lucide="message-square" class="w-3.5 h-3.5 text-lotus-accent"></i> Mensagens</button>
                    ${waUrl ? `<a href="${waUrl}" target="_blank" onclick="recordClientContact('${c.id}', 'WhatsApp'); if(typeof renderClientesView==='function') renderClientesView();" class="lotus-btn-secondary text-emerald-500"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> WhatsApp</a>` : ''}
                </div>
            </div>`;
    }).join('');

    const pagerHtml = typeof buildLotusPager === 'function' ? buildLotusPager({
        currentPage: clientsReativacaoPage,
        totalPages,
        totalItems,
        startIdx,
        endIdx,
        pageSize: clientsReativacaoPageSize,
        itemLabel: 'clientes na fila',
        onPageChangeExpr: 'setClientsReativacaoPage',
        onPageSizeChangeExpr: 'setClientsReativacaoPageSize'
    }) : '';

    container.innerHTML = `<div class="space-y-3">${filterBar}<div class="space-y-3">${cardsHtml}</div><div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">${pagerHtml}</div></div>`;
}
