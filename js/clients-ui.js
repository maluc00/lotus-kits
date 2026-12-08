/**
 * ============================================================================
 * Sistema Lótus - Interface CRM de Clientes, Curva ABC & Ficha do Cliente
 * Arquivo: js/clients-ui.js (< 360 linhas)
 * ============================================================================
 */

var clientsActiveSubTab = 'carteira'; // 'carteira' | 'abc' | 'reativacao'
var clientsSearchTerm = '';
var clientsAbcFilter = 'todos'; // 'todos' | 'A' | 'B' | 'C' | 'pendente' | 'reativar'
var clientsAbcCriterio = 'faturamento'; // 'faturamento' | 'lucro'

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

function setClientsAbcFilter(filter) {
    clientsAbcFilter = ['A', 'B', 'C', 'pendente', 'reativar'].includes(filter) ? filter : 'todos';
    ['todos', 'A', 'B', 'C', 'pendente', 'reativar'].forEach(key => {
        const btn = document.getElementById(`btn-cli-filter-${key}`);
        if (!btn) return;
        btn.className = key === clientsAbcFilter
            ? 'btn-press px-3 py-1.5 rounded-lg text-xs font-semibold bg-lotus-accent text-white shadow-sm whitespace-nowrap shrink-0'
            : 'btn-press px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0';
    });
    renderClientsListBody();
}

function setClientsAbcCriterio(criterio) {
    clientsAbcCriterio = criterio === 'lucro' ? 'lucro' : 'faturamento';
    renderClientesView();
}

function handleClientsSearch(val) {
    clientsSearchTerm = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : String(val || '').toLowerCase().trim();
    renderClientsListBody();
}

function renderClientesView() {
    const root = document.getElementById('clientes-root');
    if (!root) return;

    const ranked = computeClientsABC(clientsAbcCriterio);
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
            <span>VIPs Classe A: <strong class="text-emerald-500">${classeACount}</strong></span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span>LTV Médio (Lucro): <strong class="text-lotus-accent">${formatCurrency(ltvMedioLucro)}</strong></span>
            ${pendStrip}
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <button type="button" onclick="setClientsSubTab('reativacao')" class="hover:underline font-medium">Para Reativar: <strong class="${reativarCount > 0 ? 'text-amber-500' : 'text-emerald-500'}">${reativarCount}</strong></button>
        </div>` : '';

    root.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div><h2 class="text-2xl font-bold tracking-tight">Clientes (CRM)</h2><p class="text-sm text-slate-500 dark:text-slate-400">Histórico de compras e pagamentos, LTV real, Curva ABC dupla e radar de reativação.</p></div>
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
    else if (clientsActiveSubTab === 'abc') renderAbcSubView(sub, ranked);
    else renderReativacaoSubView(sub, ranked);

    if (window.lucide) window.lucide.createIcons();
}

function renderCarteiraSubView(container, ranked) {
    if (!container) return;
    const filterPill = (key, label) => {
        const act = clientsAbcFilter === key;
        return `<button type="button" id="btn-cli-filter-${key}" onclick="setClientsAbcFilter('${key}')" class="btn-press px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${act ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">${label}</button>`;
    };

    container.innerHTML = `
        <div class="space-y-4">
            <div class="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
                <div class="relative flex-1 min-w-0"><i data-lucide="search" class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"></i><input type="text" id="clients-search-input" value="${escapeHtml(clientsSearchTerm)}" oninput="handleClientsSearch(this.value)" placeholder="Buscar cliente por nome, WhatsApp, @instagram ou tag..." class="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus"></div>
                <div class="inline-flex flex-wrap p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
                    ${filterPill('todos', 'Todos')}${filterPill('A', 'A')}${filterPill('B', 'B')}${filterPill('C', 'C')}${filterPill('pendente', 'A Receber')}${filterPill('reativar', 'Reativar')}
                </div>
            </div>
            <div id="clients-list-body"></div>
        </div>`;
    renderClientsListBody(ranked);
}

function renderClientsListBody(precomputed = null) {
    const body = document.getElementById('clients-list-body');
    if (!body) return;
    const ranked = precomputed || computeClientsABC(clientsAbcCriterio);
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());

    const filtered = ranked.filter(r => {
        const c = r.client;
        if (clientsAbcFilter === 'pendente' && !(r.metrics.totalPendente > 0)) return false;
        if (clientsAbcFilter === 'reativar' && !r.metrics.precisaReativar) return false;
        if (['A', 'B', 'C'].includes(clientsAbcFilter) && r.classe !== clientsAbcFilter) return false;
        if (clientsSearchTerm) {
            const hay = `${c.nome} ${c.telefone} ${c.instagram} ${c.cidade} ${(c.tags || []).join(' ')}`;
            if (!norm(hay).includes(clientsSearchTerm)) return false;
        }
        return true;
    });

    if (ranked.length === 0) {
        body.innerHTML = `
            <div class="text-center py-14 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div class="w-12 h-12 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto"><i data-lucide="users" class="w-6 h-6 text-lotus-accent"></i></div>
                <h4 class="font-bold text-base">Nenhum cliente cadastrado ainda</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto">Cadastre clientes para acompanhar histórico de kits, LTV real, Curva ABC e reativação.</p>
                <button type="button" onclick="openClientModal()" class="lotus-btn-secondary"><i data-lucide="user-plus" class="w-4 h-4 text-lotus-accent"></i> Cadastrar Primeiro Cliente</button>
            </div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        body.innerHTML = `<div class="text-center py-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">Nenhum cliente encontrado para este filtro.</div>`;
        return;
    }

    body.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">` + filtered.map(r => {
        const c = r.client;
        const m = r.metrics;
        const waUrl = buildClientWhatsAppUrl(c);
        const igUrl = typeof buildClientInstagramUrl === 'function' ? buildClientInstagramUrl(c) : null;
        const healthBadge = typeof getClientHealthBadgeHTML === 'function' ? getClientHealthBadgeHTML(m.saudeStatus) : '';
        const catFavBadge = m.categoriaFavorita && typeof renderDynamicCategoryBadge === 'function'
            ? renderDynamicCategoryBadge(m.categoriaFavorita.nome)
            : '';
        const recenciaTxt = m.diasSemComprar === null ? 'Sem compras' : (m.diasSemComprar === 0 ? 'Comprou hoje' : `Há ${m.diasSemComprar}d`);
        const contactHint = m.diasDesdeContato !== null ? ` • Contato ${m.diasDesdeContato === 0 ? 'hoje' : `há ${m.diasDesdeContato}d`}` : '';
        const tagsHtml = (c.tags || []).slice(0, 3).map(t => `<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-500 dark:text-slate-300">${escapeHtml(t)}</span>`).join('');

        const menuItems = [
            { label: 'Mensagens & Ficha', icon: 'message-square', onclick: `openClientProfileModal('${c.id}')` }
        ];
        if (igUrl) menuItems.push({ label: 'Abrir Instagram', icon: 'instagram', onclick: `openClientInstagram('${c.id}')` });
        menuItems.push({ label: 'Editar', icon: 'pencil', onclick: `openClientModal('${c.id}')` });
        menuItems.push({ label: 'Excluir', icon: 'trash-2', onclick: `confirmDeleteClient('${c.id}')`, danger: true, dividerBefore: true });

        return `
            <div onclick="openClientProfileModal('${c.id}')" class="cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between space-y-4 hover:border-lotus-accent/60 transition">
                <div class="space-y-3">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                            <h4 class="font-bold text-base truncate hover:text-lotus-accent transition">${escapeHtml(c.nome)}</h4>
                            <span class="text-[11px] text-slate-400 block truncate">${escapeHtml(c.instagram || c.cidade || c.origem || 'Cliente')} • ${recenciaTxt}</span>
                        </div>
                        <div class="flex flex-wrap items-center justify-end gap-1 shrink-0">
                            ${getAbcBadgeHTML(r.classe)}
                            ${healthBadge}
                            ${m.totalPendente > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0">A Receber</span>` : ''}
                        </div>
                    </div>
                    ${tagsHtml ? `<div class="flex flex-wrap gap-1">${tagsHtml}</div>` : ''}
                    <div class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs">
                        <div><span class="text-[10px] text-slate-400 block uppercase">LTV Bruto</span><strong class="font-bold">${formatCurrency(m.ltvFaturamento)}</strong></div>
                        <div><span class="text-[10px] text-slate-400 block uppercase">LTV Lucro</span><strong class="font-bold text-emerald-500">${formatCurrency(m.ltvLucro)}</strong></div>
                        <div><span class="text-[10px] text-slate-400 block uppercase">Pedidos</span><strong class="font-bold text-lotus-accent">${m.pedidosCount}</strong></div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-400">
                        <div class="flex items-center gap-1.5 min-w-0">${catFavBadge}<span class="truncate">Margem <strong class="text-slate-700 dark:text-slate-200">${m.margemMediaReal}%</strong>${contactHint}</span></div>
                    </div>
                    ${m.topItens[0] ? `<p class="text-[11px] text-slate-400 truncate">Favorito: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(m.topItens[0].nome)}</strong> (${formatQty(m.topItens[0].quantidade)}x)</p>` : ''}
                </div>
                <div onclick="event.stopPropagation()" class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5 text-xs">
                    <button type="button" onclick="openNovaVendaModal({ cliente_id: '${c.id}' })" class="lotus-btn-primary"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender</button>
                    <div class="flex items-center gap-1.5">
                        ${waUrl ? `<a href="${waUrl}" target="_blank" onclick="recordClientContact('${c.id}', 'WhatsApp')" class="lotus-btn-secondary px-2.5" title="Chamar no WhatsApp" aria-label="Chamar ${escapeHtml(c.nome)} no WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-500"></i></a>` : ''}
                        ${typeof buildLotusOverflowMenu === 'function' ? buildLotusOverflowMenu('client-menu-' + c.id, menuItems, { ariaLabel: `Ações de ${c.nome}` }) : ''}
                    </div>
                </div>
            </div>`;
    }).join('') + `</div>`;
    if (window.lucide) window.lucide.createIcons();
}

function renderAbcSubView(container, rankedClients) {
    if (!container) return;
    const rankedProducts = computeProductsABC(clientsAbcCriterio);
    const valProp = clientsAbcCriterio === 'lucro' ? 'Lucro' : 'Faturamento';

    const renderList = (rows, getTitle, getSub, getVal) => rows.length === 0
        ? `<p class="text-xs text-slate-400 py-8 text-center">Sem movimentações registradas ainda.</p>`
        : rows.map((r, i) => `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
                <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0 flex-1 flex items-center gap-2">${getAbcBadgeHTML(r.classe)}<span class="font-bold truncate">${i + 1}. ${escapeHtml(getTitle(r))}</span></div>
                    <strong class="shrink-0">${formatCurrency(getVal(r))} <span class="text-[10px] text-slate-400">(${r.sharePct}%)</span></strong>
                </div>
                <div class="flex items-center justify-between text-[11px] text-slate-400"><span>${escapeHtml(getSub(r))}</span><span>Acum.: ${r.cumPct}%</span></div>
                <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-lotus-accent rounded-full" style="width:${Math.max(4, Math.round(r.sharePct))}%"></div></div>
            </div>`).join('');

    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs text-slate-400">Classificação automática (80% A • 15% B • 5% C) aplicada a Clientes e Produtos.</span>
                <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <button type="button" onclick="setClientsAbcCriterio('faturamento')" class="px-3 py-1.5 rounded-lg font-semibold ${clientsAbcCriterio === 'faturamento' ? 'bg-white dark:bg-slate-900 text-lotus-accent shadow-sm' : 'text-slate-400'}">Por Faturamento</button>
                    <button type="button" onclick="setClientsAbcCriterio('lucro')" class="px-3 py-1.5 rounded-lg font-semibold ${clientsAbcCriterio === 'lucro' ? 'bg-white dark:bg-slate-900 text-emerald-500 shadow-sm' : 'text-slate-400'}">Por Lucro Real</button>
                </div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between"><h3 class="font-bold text-sm">Curva ABC de Clientes (${valProp})</h3><span class="text-[11px] text-slate-400">80% A • 15% B • 5% C</span></div>
                    <div class="space-y-2 max-h-96 overflow-y-auto pr-1">${renderList(rankedClients, r => r.client.nome, r => `${r.metrics.pedidosCount} pedido(s) • Ticket ${formatCurrency(r.metrics.ticketMedio)}`, r => r.valor)}</div>
                </div>
                <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <div class="flex items-center justify-between"><h3 class="font-bold text-sm">Curva ABC Produtos &amp; Kits (${valProp})</h3><span class="text-[11px] text-slate-400">80% A • 15% B • 5% C</span></div>
                    <div class="space-y-2 max-h-96 overflow-y-auto pr-1">${renderList(rankedProducts, r => r.nome, r => `${formatQty(r.quantidade)} un • ${r.tipo === 'kit' ? 'Kit' : 'Avulso'} • Lucro ${formatCurrency(r.lucro)}`, r => clientsAbcCriterio === 'lucro' ? r.lucro : r.faturamento)}</div>
                </div>
            </div>
        </div>`;
}

function renderReativacaoSubView(container, ranked) {
    if (!container) return;
    const ordemCls = { A: 0, B: 1, C: 2 };
    const lista = ranked.filter(r => r.metrics.precisaReativar)
        .sort((a, b) => (ordemCls[a.classe] - ordemCls[b.classe]) || ((b.metrics.diasSemComprar || 0) - (a.metrics.diasSemComprar || 0)));

    if (lista.length === 0) {
        container.innerHTML = `<div class="py-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-emerald-500 font-bold">Todos os clientes ativos compraram dentro do ciclo esperado!</div>`;
        return;
    }

    container.innerHTML = `<div class="space-y-3">` + lista.map(r => {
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
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" onclick="openClientProfileModal('${c.id}')" class="lotus-btn-secondary"><i data-lucide="message-square" class="w-3.5 h-3.5 text-lotus-accent"></i> Mensagens</button>
                    ${waUrl ? `<a href="${waUrl}" target="_blank" onclick="recordClientContact('${c.id}', 'WhatsApp')" class="lotus-btn-secondary text-emerald-500"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Reativar WhatsApp</a>` : ''}
                </div>
            </div>`;
    }).join('') + `</div>`;
}

async function openClientModal(editId = null) {
    const existing = editId ? (appState.clientes || []).find(c => c.id === editId) : null;
    const values = await openPromptModal({
        title: existing ? `Editar Cliente • ${existing.nome}` : 'Cadastrar Novo Cliente',
        subtitle: 'Cadastro enxuto para vincular pedidos, LTV e contato rápido no WhatsApp.',
        icon: 'user-plus',
        confirmText: existing ? 'Salvar Alterações' : 'Cadastrar Cliente',
        size: 'xl',
        twoColumns: true,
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
