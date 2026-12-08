/**
 * ============================================================================
 * Sistema Lótus - Ficha do Cliente em Drawer Lateral & Central de Comunicação
 * Arquivo: js/clients-profile.js (< 430 linhas)
 * ============================================================================
 */

var clientProfileActiveId = null;
var clientProfileActiveTab = 'resumo'; // 'resumo' | 'pedidos' | 'mensagens' | 'dados'
var clientProfileHistoryFilter = 'todas'; // 'todas' | 'pago' | 'pendente'
var clientProfileHistoryPeriod = 'tudo'; // '12m' | 'tudo'
var clientProfileOrdersSearch = '';
var clientProfileOrdersLimit = 20;
var clientProfileTemplateKey = 'posvenda';
var clientProfileDrafts = {};
var clientProfileNavIds = [];

function buildClientInstagramUrl(client) {
    const raw = String(client?.instagram || '').trim();
    if (!raw) return null;
    const handle = raw.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').split(/[?#]/)[0].replace(/^@+/, '').replace(/\/+$/, '').replace(/\s+/g, '');
    return (!handle || !/^[a-zA-Z0-9._]+$/.test(handle)) ? null : `https://instagram.com/${handle}`;
}

function buildClientMessageTemplates(client, metrics = null) {
    if (!client) return [];
    const firstName = String(client.nome || '').trim().split(/\s+/)[0] || 'cliente';
    const m = metrics || computeClientMetrics(client.id);
    const sales = getClientSales(client.id);
    const pendingSale = sales.find(v => (v.pagamento?.status || 'pago') !== 'pago');
    const lastSale = sales[0] || null;
    const favItem = m.topItens[0]?.nome || '';
    const favCat = m.categoriaFavorita?.nome || '';
    const fmt = typeof formatCurrency === 'function' ? formatCurrency : (v => `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`);
    const pendingItemsTxt = pendingSale ? (pendingSale.itens || []).map(i => i.nome).slice(0, 2).join(', ') : '';
    const pendingDt = pendingSale ? new Date(pendingSale.data_criacao).toLocaleDateString('pt-BR') : '';
    const lastItemsTxt = lastSale ? (lastSale.itens || []).map(i => i.nome).slice(0, 2).join(' + ') : '';

    return [
        { key: 'cobranca', label: 'Cobrança', texto: m.totalPendente > 0 ? `Olá ${firstName}! Tudo bem? Passando com carinho só para confirmar o pagamento em aberto de ${fmt(m.totalPendente)} referente ao pedido de ${pendingDt}${pendingItemsTxt ? ` (${pendingItemsTxt})` : ''}. Se precisar do Pix ou link novamente, é só me avisar por aqui!` : `Olá ${firstName}! Tudo bem? Passando para agradecer pela pontualidade e lembrar que estou à disposição na Lótus sempre que precisar.` },
        { key: 'reativacao', label: 'Reativação', texto: favItem ? `Olá ${firstName}! Faz um tempinho que não nos falamos por aqui! Chegaram reposições fresquinhas na Lótus e lembrei logo de você por causa do ${favItem}. Quer que eu te mande as opções discretas desta semana?` : `Olá ${firstName}! Faz um tempinho que não nos falamos! Temos reposições e kits especiais na Lótus${favCat ? ` na linha ${favCat}` : ''} esta semana. Quer dar uma olhadinha?` },
        { key: 'posvenda', label: 'Pós-venda', texto: lastItemsTxt ? `Oi ${firstName}! Tudo certo por aí? Queria saber o que você achou de ${lastItemsTxt} da sua última compra com a gente! Se quiser dicas de combinação ou cuidados, conta comigo.` : `Oi ${firstName}! Tudo bem? Passando para saber como foi sua experiência com a Lótus e se posso te ajudar com alguma dica ou indicação.` },
        { key: 'novidade', label: 'Novidade VIP', texto: favCat ? `Oi ${firstName}! Como você curte nossa linha de ${favCat}, separei em primeira mão algumas novidades e condições especiais que acabaram de chegar na Lótus. Quer ver as fotos?` : `Oi ${firstName}! Acabaram de chegar novidades incríveis e kits temáticos exclusivos na Lótus com entrega super discreta. Quer receber o catálogo atualizado?` }
    ];
}

function buildClientWhatsAppUrl(client, customMsg = null) {
    if (!client) return null;
    let digits = String(client.telefone || '').replace(/\D/g, '');
    if (!digits) return null;
    if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
    let msg = customMsg;
    if (!msg) {
        const firstName = String(client.nome || '').trim().split(/\s+/)[0] || 'cliente';
        const fav = computeClientMetrics(client.id).topItens[0]?.nome;
        msg = fav ? `Olá ${firstName}! Tudo bem? Aqui é da Lótus. Lembrei de você e temos novidades fresquinhas do ${fav} disponíveis!` : `Olá ${firstName}! Tudo bem? Passando para compartilhar as novidades desta semana na Lótus.`;
    }
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

function getClientHealthBadgeHTML(saudeStatus) {
    const map = {
        ativo: { label: 'Ativo', cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
        atencao: { label: 'Atenção', cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
        reativar: { label: 'Reativar', cls: 'bg-rose-500/15 text-rose-500 border-rose-500/30' },
        sem_compras: { label: 'Novo', cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30' }
    };
    const cfg = map[saudeStatus] || map.sem_compras;
    return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap shrink-0 ${cfg.cls}">${cfg.label}</span>`;
}

function _formatLastContactLabel(m) {
    if (!m || !m.ultimoContato) return 'Nenhum contato registrado';
    const when = m.diasDesdeContato === 0 ? 'hoje' : (m.diasDesdeContato === 1 ? 'há 1 dia' : `há ${m.diasDesdeContato} dias`);
    return `Último contato: ${when}${m.ultimoCanalContato ? ` via ${m.ultimoCanalContato}` : ''}`;
}

function _syncLastContactPillDOM(clientId) {
    const pill = typeof document !== 'undefined' ? document.getElementById('client-last-contact-pill') : null;
    if (pill) pill.textContent = _formatLastContactLabel(computeClientMetrics(clientId));
}

function setClientProfileDraftMessage(text) {
    if (clientProfileActiveId) clientProfileDrafts[clientProfileActiveId] = String(text ?? '');
}

function selectClientProfileTemplate(clientId, key) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    const templates = buildClientMessageTemplates(cli);
    const chosen = templates.find(t => t.key === key) || templates[0];
    if (!chosen) return;
    clientProfileTemplateKey = chosen.key;
    clientProfileDrafts[clientId] = chosen.texto;
    const textarea = typeof document !== 'undefined' ? document.getElementById('client-comm-message') : null;
    if (textarea) textarea.value = chosen.texto;
    templates.forEach(t => {
        const btn = typeof document !== 'undefined' ? document.getElementById(`btn-cli-tpl-${t.key}`) : null;
        if (!btn) return;
        btn.className = t.key === clientProfileTemplateKey
            ? 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-bold bg-lotus-accent text-white shadow-sm whitespace-nowrap shrink-0'
            : 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent whitespace-nowrap shrink-0';
    });
}

function _readClientCommMessage(cli) {
    const textarea = typeof document !== 'undefined' ? document.getElementById('client-comm-message') : null;
    const typed = textarea ? String(textarea.value || '').trim() : '';
    if (typed) return typed;
    if (clientProfileDrafts[cli.id] && String(clientProfileDrafts[cli.id]).trim()) return String(clientProfileDrafts[cli.id]).trim();
    const templates = buildClientMessageTemplates(cli);
    return (templates.find(t => t.key === clientProfileTemplateKey) || templates[0])?.texto || '';
}

function dispatchClientProfileWhatsApp(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    const msg = _readClientCommMessage(cli);
    const url = buildClientWhatsAppUrl(cli, msg);
    if (!url) {
        if (typeof showToast === 'function') showToast('Cliente sem WhatsApp cadastrado. Use "Copiar" ou edite na aba Dados.', 'warning');
        return;
    }
    recordClientContact(clientId, 'WhatsApp');
    if (typeof window !== 'undefined' && typeof window.open === 'function') window.open(url, '_blank', 'noopener');
    _syncLastContactPillDOM(clientId);
    if (typeof renderClientesView === 'function') renderClientesView();
}

function copyClientProfileMessage(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    const msg = _readClientCommMessage(cli);
    if (!msg) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        Promise.resolve(navigator.clipboard.writeText(msg)).catch(() => {});
    } else if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const tmp = document.createElement('textarea');
        tmp.value = msg;
        if (document.body && typeof document.body.appendChild === 'function') {
            document.body.appendChild(tmp);
            if (typeof tmp.select === 'function') tmp.select();
            try { if (typeof document.execCommand === 'function') document.execCommand('copy'); } catch (_) {}
            tmp.remove();
        }
    }
    recordClientContact(clientId, 'Copiado');
    _syncLastContactPillDOM(clientId);
    if (typeof renderClientesView === 'function') renderClientesView();
    if (typeof showToast === 'function') showToast('Mensagem copiada! Cole no Instagram Direct ou WhatsApp.');
}

function openClientInstagram(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return false;
    const igUrl = buildClientInstagramUrl(cli);
    if (!igUrl) {
        if (typeof showToast === 'function') showToast('Instagram inválido ou não informado para este cliente.', 'warning');
        return false;
    }
    recordClientContact(clientId, 'Instagram');
    if (typeof window !== 'undefined' && typeof window.open === 'function') window.open(igUrl, '_blank', 'noopener');
    _syncLastContactPillDOM(clientId);
    if (typeof renderClientesView === 'function') renderClientesView();
    return true;
}

function _getFilteredClientSales(clientId) {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const cutoffMs = clientProfileHistoryPeriod === '12m' ? (Date.now() - 365 * 86400000) : null;
    return getClientSales(clientId).filter(v => {
        const isPago = (v.pagamento?.status || 'pago') === 'pago';
        if (clientProfileHistoryFilter === 'pago' && !isPago) return false;
        if (clientProfileHistoryFilter === 'pendente' && isPago) return false;
        if (cutoffMs !== null && new Date(v.data_criacao).getTime() < cutoffMs) return false;
        if (clientProfileOrdersSearch) {
            const itensTxt = (v.itens || []).map(i => i.nome).join(' ');
            if (!norm(`${itensTxt} ${v.observacoes || ''} ${v.pagamento?.metodo || ''}`).includes(clientProfileOrdersSearch)) return false;
        }
        return true;
    });
}

function _buildClientOrdersTimelineHtml(cli) {
    const filtered = _getFilteredClientSales(cli.id);
    if (filtered.length === 0) return `<p class="text-xs text-slate-400 py-6 text-center">Nenhum pedido para este filtro.</p>`;
    const visible = filtered.slice(0, clientProfileOrdersLimit);
    const groups = [];
    const byMonth = new Map();
    visible.forEach(v => {
        const dt = new Date(v.data_criacao);
        const key = Number.isNaN(dt.getTime()) ? '0000-00' : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        let grp = byMonth.get(key);
        if (!grp) {
            const label = Number.isNaN(dt.getTime()) ? 'Sem data' : dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            grp = { key, label: label.charAt(0).toUpperCase() + label.slice(1), rows: [], faturado: 0, lucro: 0 };
            byMonth.set(key, grp);
            groups.push(grp);
        }
        grp.rows.push(v);
        grp.faturado += Number(v.valor_total || 0);
        grp.lucro += Number(v.lucro_liquido || 0);
    });

    const groupsHtml = groups.map(g => `
        <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2 px-1 pt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>${escapeHtml(g.label)} (${g.rows.length})</span>
                <span>${formatCurrency(g.faturado)} • <span class="text-emerald-500">+${formatCurrency(g.lucro)}</span></span>
            </div>
            ${g.rows.map(v => {
                const isPago = (v.pagamento?.status || 'pago') === 'pago';
                const dt = new Date(v.data_criacao).toLocaleDateString('pt-BR');
                const itensTxt = (v.itens || []).map(i => `${formatQty(i.quantidade, i.unidade)}x ${escapeHtml(i.nome)}`).join(', ');
                const descTxt = Number(v.desconto || 0) > 0 ? ` • Desc. ${formatCurrency(v.desconto)}` : '';
                return `<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5"><span class="font-bold">${dt}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${isPago ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}">${isPago ? 'Pago' : 'Pendente'}</span><span class="text-slate-400">${escapeHtml(v.pagamento?.metodo || 'Pix')}${descTxt}</span></div>
                        <div class="flex items-center gap-2"><span class="text-[11px] text-emerald-500 font-semibold">+${formatCurrency(v.lucro_liquido)}</span><strong class="text-lotus-accent">${formatCurrency(v.valor_total)}</strong>${!isPago ? `<button type="button" onclick="markSalePaidFromClientDrawer('${cli.id}', '${v.id}')" class="lotus-btn-secondary px-2 py-0.5 text-[10px]">Marcar Pago</button>` : ''}</div>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-300 truncate">${itensTxt}</p>
                    ${v.observacoes ? `<p class="text-[10px] text-slate-400 italic truncate">${escapeHtml(v.observacoes)}</p>` : ''}
                </div>`;
            }).join('')}
        </div>`).join('');

    const rem = filtered.length - visible.length;
    const moreBtn = rem > 0 ? `<div class="pt-2 text-center"><button type="button" onclick="loadMoreClientProfileOrders('${cli.id}')" class="lotus-btn-secondary">Carregar mais (+${Math.min(20, rem)} de ${rem})</button></div>` : '';
    return groupsHtml + moreBtn;
}

function _refreshClientOrdersDOM(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    const slot = typeof document !== 'undefined' ? document.getElementById('client-profile-orders-list') : null;
    if (!cli || !slot) return;
    slot.innerHTML = _buildClientOrdersTimelineHtml(cli);
    ['todas', 'pago', 'pendente'].forEach(k => {
        const b = document.getElementById(`btn-cli-ord-status-${k}`);
        if (b) b.className = `btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${clientProfileHistoryFilter === k ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`;
    });
    ['12m', 'tudo'].forEach(k => {
        const b = document.getElementById(`btn-cli-ord-per-${k}`);
        if (b) b.className = `btn-press px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${clientProfileHistoryPeriod === k ? 'bg-lotus-soft text-lotus-accent border border-lotus-accent/40' : 'text-slate-400'}`;
    });
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function setClientProfileHistoryFilter(clientId, filter) {
    clientProfileHistoryFilter = ['todas', 'pago', 'pendente'].includes(filter) ? filter : 'todas';
    clientProfileOrdersLimit = 20;
    _refreshClientOrdersDOM(clientId);
}

function setClientProfileHistoryPeriod(clientId, period) {
    clientProfileHistoryPeriod = period === '12m' ? '12m' : 'tudo';
    clientProfileOrdersLimit = 20;
    _refreshClientOrdersDOM(clientId);
}

function handleClientProfileOrdersSearch(clientId, val) {
    clientProfileOrdersSearch = typeof normalizeSearch === 'function' ? normalizeSearch(val || '') : String(val || '').toLowerCase().trim();
    clientProfileOrdersLimit = 20;
    _refreshClientOrdersDOM(clientId);
}

function loadMoreClientProfileOrders(clientId) {
    clientProfileOrdersLimit += 20;
    _refreshClientOrdersDOM(clientId);
}

function markSalePaidFromClientDrawer(clientId, saleId) {
    if (typeof atualizarPagamentoVenda === 'function') atualizarPagamentoVenda(saleId, { status: 'pago' });
    _refreshClientOrdersDOM(clientId);
}

function saveClientProfileInlineData(clientId) {
    const getVal = (id) => String((typeof document !== 'undefined' ? document.getElementById(id)?.value : '') || '').trim();
    try {
        const saved = saveClientRecord({
            nome: getVal('cli-edit-nome'),
            telefone: getVal('cli-edit-telefone'),
            instagram: getVal('cli-edit-instagram'),
            cidade: getVal('cli-edit-cidade'),
            origem: getVal('cli-edit-origem') || 'Instagram',
            tags: getVal('cli-edit-tags'),
            notas: getVal('cli-edit-notas')
        }, clientId);
        if (typeof showToast === 'function') showToast(`Dados de "${saved.nome}" atualizados!`);
        openClientProfileDrawer(clientId, { keepTab: true, keepState: true });
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message, 'error');
    }
}

function _buildClientDrawerBodyHtml(cli) {
    const m = computeClientMetrics(cli.id);
    const sales = getClientSales(cli.id);
    const igUrl = buildClientInstagramUrl(cli);
    const templates = buildClientMessageTemplates(cli, m);
    const activeTpl = templates.find(t => t.key === clientProfileTemplateKey) || templates[0];
    const draftValue = Object.prototype.hasOwnProperty.call(clientProfileDrafts, cli.id) ? clientProfileDrafts[cli.id] : (activeTpl ? activeTpl.texto : '');
    const freqDetail = m.intervaloMedioDias ? `Ciclo médio ${m.intervaloMedioDias}d` : (m.diasSemComprar === null ? 'Sem compras' : (m.diasSemComprar === 0 ? 'Comprou hoje' : `Há ${m.diasSemComprar}d`));
    const tabBtn = (key, label) => `<button type="button" onclick="setClientProfileTab('${key}')" class="lotus-tab-underline${clientProfileActiveTab === key ? ' is-active' : ''}">${label}</button>`;
    let innerHtml = '';

    if (clientProfileActiveTab === 'resumo') {
        const topHtml = m.topItens.slice(0, 5).map(it => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">${formatQty(it.quantidade)}x ${escapeHtml(it.nome)} (${formatCurrency(it.total)})</span>`).join('') || `<span class="text-xs text-slate-400">Nenhum item comprado ainda.</span>`;
        innerHtml = `
            <span id="client-last-contact-pill" class="inline-block text-[11px] font-semibold text-lotus-accent">${escapeHtml(_formatLastContactLabel(m))}</span>
            <div class="grid grid-cols-2 gap-2.5 text-xs">
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">LTV Faturamento</span><strong class="text-sm font-bold block">${formatCurrency(m.ltvFaturamento)}</strong><span class="text-[10px] text-slate-400">Ticket ${formatCurrency(m.ticketMedio)}</span></div>
                <div class="p-3 rounded-xl bg-emerald-500/10"><span class="text-[10px] text-slate-400 block">LTV Lucro Real</span><strong class="text-sm font-bold text-emerald-500 block">${formatCurrency(m.ltvLucro)}</strong><span class="text-[10px] text-emerald-500 font-semibold">Margem ${m.margemMediaReal}%</span></div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">Pago / A Receber</span><strong class="text-xs font-bold block">${formatCurrency(m.totalPago)}</strong><span class="text-[10px] font-bold ${m.totalPendente > 0 ? 'text-amber-500' : 'text-slate-400'}">Pendente: ${formatCurrency(m.totalPendente)}</span></div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">Frequência / Ciclo</span><strong class="text-xs font-bold block">${m.pedidosCount} pedido(s) • ${formatQty(m.itensTotalComprados)} un</strong><span class="text-[10px] text-slate-400">${freqDetail}</span></div>
            </div>
            ${cli.notas ? `<div class="p-3 rounded-xl bg-lotus-soft border text-xs"><strong>Notas:</strong> ${escapeHtml(cli.notas)}</div>` : ''}
            <div><span class="text-[11px] font-bold uppercase text-slate-400 block mb-1.5">Itens Favoritos</span><div class="flex flex-wrap gap-1.5">${topHtml}</div></div>
            <div class="flex flex-wrap gap-2 pt-1"><button type="button" onclick="setClientProfileTab('pedidos')" class="lotus-btn-secondary">Ver Histórico de Pedidos (${sales.length})</button><button type="button" onclick="setClientProfileTab('mensagens')" class="lotus-btn-secondary"><i data-lucide="message-square" class="w-3.5 h-3.5 text-lotus-accent"></i> Central de Comunicação</button></div>`;
    } else if (clientProfileActiveTab === 'pedidos') {
        const pagasLen = sales.filter(v => (v.pagamento?.status || 'pago') === 'pago').length;
        const pendLen = sales.length - pagasLen;
        innerHtml = `
            <div class="space-y-2">
                <div class="relative"><i data-lucide="search" class="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i><input type="text" value="${escapeHtml(clientProfileOrdersSearch)}" oninput="handleClientProfileOrdersSearch('${cli.id}', this.value)" placeholder="Buscar por produto, método ou observação..." class="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus"></div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <button type="button" id="btn-cli-ord-status-todas" onclick="setClientProfileHistoryFilter('${cli.id}', 'todas')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clientProfileHistoryFilter === 'todas' ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">Todas (${sales.length})</button>
                        <button type="button" id="btn-cli-ord-status-pago" onclick="setClientProfileHistoryFilter('${cli.id}', 'pago')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clientProfileHistoryFilter === 'pago' ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">Pagas (${pagasLen})</button>
                        <button type="button" id="btn-cli-ord-status-pendente" onclick="setClientProfileHistoryFilter('${cli.id}', 'pendente')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold ${clientProfileHistoryFilter === 'pendente' ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">Pendentes (${pendLen})</button>
                    </div>
                    <div class="inline-flex items-center gap-1">
                        <button type="button" id="btn-cli-ord-per-12m" onclick="setClientProfileHistoryPeriod('${cli.id}', '12m')" class="btn-press px-2 py-1 rounded-lg text-[11px] font-semibold ${clientProfileHistoryPeriod === '12m' ? 'bg-lotus-soft text-lotus-accent border border-lotus-accent/40' : 'text-slate-400'}">12 meses</button>
                        <button type="button" id="btn-cli-ord-per-tudo" onclick="setClientProfileHistoryPeriod('${cli.id}', 'tudo')" class="btn-press px-2 py-1 rounded-lg text-[11px] font-semibold ${clientProfileHistoryPeriod === 'tudo' ? 'bg-lotus-soft text-lotus-accent border border-lotus-accent/40' : 'text-slate-400'}">Tudo</button>
                    </div>
                </div>
            </div>
            <div id="client-profile-orders-list" class="space-y-3">${_buildClientOrdersTimelineHtml(cli)}</div>`;
    } else if (clientProfileActiveTab === 'mensagens') {
        const tplBtns = templates.map(t => `<button type="button" id="btn-cli-tpl-${t.key}" onclick="selectClientProfileTemplate('${cli.id}', '${t.key}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${t.key === clientProfileTemplateKey ? 'bg-lotus-accent text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent'}">${escapeHtml(t.label)}</button>`).join('');
        innerHtml = `
            <span id="client-last-contact-pill" class="inline-block text-[11px] font-semibold text-lotus-accent">${escapeHtml(_formatLastContactLabel(m))}</span>
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-[11px] font-bold uppercase text-slate-400">Central de Comunicação</span><div class="flex flex-wrap gap-1">${tplBtns}</div></div>
                <textarea id="client-comm-message" rows="4" oninput="setClientProfileDraftMessage(this.value)" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus-lotus">${escapeHtml(draftValue)}</textarea>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="dispatchClientProfileWhatsApp('${cli.id}')" class="lotus-btn-primary text-xs"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Enviar WhatsApp</button>
                    <button type="button" onclick="copyClientProfileMessage('${cli.id}')" class="lotus-btn-secondary text-xs"><i data-lucide="copy" class="w-3.5 h-3.5"></i> Copiar Mensagem</button>
                    ${igUrl ? `<button type="button" onclick="openClientInstagram('${cli.id}')" class="lotus-btn-secondary text-xs text-lotus-accent"><i data-lucide="instagram" class="w-3.5 h-3.5"></i> Abrir Instagram</button>` : ''}
                </div>
            </div>`;
    } else {
        innerHtml = `
            <form onsubmit="event.preventDefault(); saveClientProfileInlineData('${cli.id}');" class="space-y-3 text-xs">
                <div><label class="block font-medium text-slate-400 mb-1">Nome Completo *</label><input type="text" id="cli-edit-nome" value="${escapeHtml(cli.nome)}" required class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-semibold focus-lotus"></div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div><label class="block font-medium text-slate-400 mb-1">WhatsApp / Telefone</label><input type="text" id="cli-edit-telefone" value="${escapeHtml(cli.telefone || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus"></div>
                    <div><label class="block font-medium text-slate-400 mb-1">Instagram</label><input type="text" id="cli-edit-instagram" value="${escapeHtml(cli.instagram || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus"></div>
                    <div><label class="block font-medium text-slate-400 mb-1">Cidade / Bairro</label><input type="text" id="cli-edit-cidade" value="${escapeHtml(cli.cidade || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus"></div>
                    <div><label class="block font-medium text-slate-400 mb-1">Origem</label><select id="cli-edit-origem" class="lotus-select w-full">${CLIENT_ORIGINS.map(o => `<option value="${escapeHtml(o)}" ${cli.origem === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select></div>
                </div>
                <div><label class="block font-medium text-slate-400 mb-1">Tags (vírgula)</label><input type="text" id="cli-edit-tags" value="${escapeHtml((cli.tags || []).join(', '))}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus"></div>
                <div><label class="block font-medium text-slate-400 mb-1">Preferências / Notas</label><textarea id="cli-edit-notas" rows="3" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus">${escapeHtml(cli.notas || '')}</textarea></div>
                <div class="pt-1"><button type="submit" class="lotus-btn-primary">Salvar Dados</button></div>
            </form>`;
    }

    return `<div class="lotus-tabs-bar -mt-2" role="tablist" aria-label="Abas da ficha do cliente">${tabBtn('resumo', 'Resumo')}${tabBtn('pedidos', `Pedidos (${sales.length})`)}${tabBtn('mensagens', 'Mensagens')}${tabBtn('dados', 'Dados')}</div><div id="client-drawer-tab-content" class="space-y-4">${innerHtml}</div>`;
}

function _buildClientDrawerFooterHtml(cli) {
    const vendaBtnCls = (clientProfileActiveTab === 'mensagens' || clientProfileActiveTab === 'dados') ? 'lotus-btn-secondary' : 'lotus-btn-primary';
    return `<div class="flex flex-wrap items-center justify-between gap-2"><button type="button" onclick="closeLotusDrawer(); openNovaVendaModal({ cliente_id: '${cli.id}' });" class="${vendaBtnCls}">+ Nova Venda</button><button type="button" onclick="closeLotusDrawer()" class="lotus-btn-secondary">Fechar</button></div>`;
}

function setClientProfileTab(tab) {
    clientProfileActiveTab = ['resumo', 'pedidos', 'mensagens', 'dados'].includes(tab) ? tab : 'resumo';
    const cli = (appState.clientes || []).find(c => c.id === clientProfileActiveId);
    if (!cli) return;
    if (typeof updateLotusDrawerBody === 'function') updateLotusDrawerBody(_buildClientDrawerBodyHtml(cli));
    if (typeof updateLotusDrawerFooter === 'function') updateLotusDrawerFooter(_buildClientDrawerFooterHtml(cli));
}

function openClientProfileDrawer(clientId, opts = {}) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli || typeof openLotusDrawer !== 'function') return;
    clientProfileActiveId = clientId;
    if (!opts.keepTab) clientProfileActiveTab = ['resumo', 'pedidos', 'mensagens', 'dados'].includes(opts.initialTab) ? opts.initialTab : 'resumo';
    if (!opts.keepState) {
        const m = computeClientMetrics(clientId);
        clientProfileHistoryFilter = 'todas';
        clientProfileHistoryPeriod = 'tudo';
        clientProfileOrdersSearch = '';
        clientProfileOrdersLimit = 20;
        clientProfileTemplateKey = m.totalPendente > 0 ? 'cobranca' : (m.precisaReativar ? 'reativacao' : 'posvenda');
    }

    const navIds = Array.isArray(opts.navIds) && opts.navIds.length > 0
        ? opts.navIds
        : (typeof clientsLastFilteredIds !== 'undefined' && clientsLastFilteredIds.includes(clientId) ? clientsLastFilteredIds : (appState.clientes || []).map(c => c.id));
    clientProfileNavIds = navIds;
    const idx = navIds.indexOf(clientId);
    const prevId = idx > 0 ? navIds[idx - 1] : null;
    const nextId = (idx >= 0 && idx < navIds.length - 1) ? navIds[idx + 1] : null;

    const m = computeClientMetrics(clientId);
    const abcRow = computeClientsABC('lucro').find(r => r.client.id === clientId);
    const catFavBadge = m.categoriaFavorita && typeof renderDynamicCategoryBadge === 'function' ? renderDynamicCategoryBadge(m.categoriaFavorita.nome) : '';
    const badgesHtml = `${getAbcBadgeHTML(abcRow?.classe || 'C')}${getClientHealthBadgeHTML(m.saudeStatus)}${catFavBadge}`;
    const subtitle = `${cli.telefone || 'Sem telefone'} • ${cli.instagram || cli.origem || ''}${cli.cidade ? ` • ${cli.cidade}` : ''}`;

    openLotusDrawer({
        title: cli.nome,
        subtitle,
        headerBadgesHtml: badgesHtml,
        bodyHtml: _buildClientDrawerBodyHtml(cli),
        footerHtml: _buildClientDrawerFooterHtml(cli),
        onPrevExpr: prevId ? `openClientProfileDrawer('${prevId}', { keepTab: true })` : null,
        onNextExpr: nextId ? `openClientProfileDrawer('${nextId}', { keepTab: true })` : null,
        prevDisabled: !prevId,
        nextDisabled: !nextId
    });
}

function openClientProfileModal(clientId, opts = {}) {
    return openClientProfileDrawer(clientId, opts);
}
