/**
 * ============================================================================
 * Sistema Lótus - Ficha Avançada do Cliente & Central de Comunicação
 * Arquivo: js/clients-profile.js (< 300 linhas)
 * ============================================================================
 */

var clientProfileHistoryFilter = 'todas'; // 'todas' | 'pago' | 'pendente'
var clientProfileTemplateKey = 'posvenda';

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
    const pill = document.getElementById('client-last-contact-pill');
    if (!pill) return;
    const m = computeClientMetrics(clientId);
    pill.textContent = _formatLastContactLabel(m);
}

function selectClientProfileTemplate(clientId, key) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    const templates = buildClientMessageTemplates(cli);
    const chosen = templates.find(t => t.key === key) || templates[0];
    if (!chosen) return;
    clientProfileTemplateKey = chosen.key;

    const textarea = document.getElementById('client-comm-message');
    if (textarea) textarea.value = chosen.texto;

    templates.forEach(t => {
        const btn = document.getElementById(`btn-cli-tpl-${t.key}`);
        if (!btn) return;
        btn.className = t.key === clientProfileTemplateKey
            ? 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-bold bg-lotus-accent text-white shadow-sm whitespace-nowrap shrink-0'
            : 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent whitespace-nowrap shrink-0';
    });
}

function _readClientCommMessage(cli) {
    const textarea = document.getElementById('client-comm-message');
    const typed = textarea ? String(textarea.value || '').trim() : '';
    if (typed) return typed;
    const templates = buildClientMessageTemplates(cli);
    return (templates.find(t => t.key === clientProfileTemplateKey) || templates[0])?.texto || '';
}

function dispatchClientProfileWhatsApp(clientId) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    if (!cli) return;
    const msg = _readClientCommMessage(cli);
    const url = buildClientWhatsAppUrl(cli, msg);
    if (!url) {
        if (typeof showToast === 'function') showToast('Cliente sem WhatsApp cadastrado. Use "Copiar" ou edite o cadastro.', 'warning');
        return;
    }
    recordClientContact(clientId, 'WhatsApp');
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(url, '_blank', 'noopener');
    }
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
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(igUrl, '_blank', 'noopener');
    }
    _syncLastContactPillDOM(clientId);
    if (typeof renderClientesView === 'function') renderClientesView();
    return true;
}

function setClientProfileHistoryFilter(clientId, filter) {
    clientProfileHistoryFilter = ['todas', 'pago', 'pendente'].includes(filter) ? filter : 'todas';
    openClientProfileModal(clientId, { keepState: true });
}

function openClientProfileModal(clientId, opts = {}) {
    const cli = (appState.clientes || []).find(c => c.id === clientId);
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!cli || !backdrop || !container) return;

    const m = computeClientMetrics(clientId);
    const sales = getClientSales(clientId);
    const abcRow = computeClientsABC(clientsAbcCriterio).find(r => r.client.id === clientId);
    const igUrl = buildClientInstagramUrl(cli);
    const templates = buildClientMessageTemplates(cli, m);

    if (!opts.keepState) {
        clientProfileHistoryFilter = 'todas';
        clientProfileTemplateKey = m.totalPendente > 0 ? 'cobranca' : (m.precisaReativar ? 'reativacao' : 'posvenda');
    }

    const activeTpl = templates.find(t => t.key === clientProfileTemplateKey) || templates[0];
    const pagasList = sales.filter(v => (v.pagamento?.status || 'pago') === 'pago');
    const pendList = sales.filter(v => (v.pagamento?.status || 'pago') !== 'pago');
    const filteredSales = clientProfileHistoryFilter === 'pago' ? pagasList
        : (clientProfileHistoryFilter === 'pendente' ? pendList : sales);

    const freqDetail = m.intervaloMedioDias
        ? `Ciclo médio ${m.intervaloMedioDias}d`
        : (m.diasSemComprar === null ? 'Sem compras' : (m.diasSemComprar === 0 ? 'Comprou hoje' : `Há ${m.diasSemComprar}d`));
    const catFavBadge = m.categoriaFavorita && typeof renderDynamicCategoryBadge === 'function'
        ? renderDynamicCategoryBadge(m.categoriaFavorita.nome)
        : '';

    const tplBtnsHtml = templates.map(t => {
        const isAct = t.key === clientProfileTemplateKey;
        const highlightPending = t.key === 'cobranca' && m.totalPendente > 0 && !isAct ? ' border-amber-500/50 text-amber-500' : '';
        return `<button type="button" id="btn-cli-tpl-${t.key}" onclick="selectClientProfileTemplate('${cli.id}', '${t.key}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${isAct ? 'bg-lotus-accent text-white shadow-sm' : `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-lotus-accent${highlightPending}`}">${escapeHtml(t.label)}</button>`;
    }).join('');

    const histFilterBtn = (key, label) => {
        const act = clientProfileHistoryFilter === key;
        return `<button type="button" onclick="setClientProfileHistoryFilter('${cli.id}', '${key}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 ${act ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">${label}</button>`;
    };

    const topHtml = m.topItens.slice(0, 5).map(it =>
        `<span class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">${formatQty(it.quantidade)}x ${escapeHtml(it.nome)} (${formatCurrency(it.total)})</span>`
    ).join('') || `<span class="text-xs text-slate-400">Nenhum item comprado ainda.</span>`;

    const salesHtml = filteredSales.length === 0
        ? `<p class="text-xs text-slate-400 py-4 text-center">Nenhum pedido para este filtro.</p>`
        : filteredSales.map(v => {
            const isPago = (v.pagamento?.status || 'pago') === 'pago';
            const dt = new Date(v.data_criacao).toLocaleDateString('pt-BR');
            const itensTxt = (v.itens || []).map(i => `${formatQty(i.quantidade, i.unidade)}x ${escapeHtml(i.nome)}`).join(', ');
            const descTxt = Number(v.desconto || 0) > 0 ? ` • Desc. ${formatCurrency(v.desconto)}` : '';
            return `
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5"><span class="font-bold">${dt}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${isPago ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}">${isPago ? 'Pago' : 'Pendente'}</span><span class="text-slate-400">${escapeHtml(v.pagamento?.metodo || 'Pix')} • ${escapeHtml(v.canal || 'Balcão')}${descTxt}</span></div>
                        <div class="flex items-center gap-2"><span class="text-[11px] text-emerald-500 font-semibold">+${formatCurrency(v.lucro_liquido)}</span><strong class="text-lotus-accent">${formatCurrency(v.valor_total)}</strong>${!isPago ? `<button type="button" onclick="atualizarPagamentoVenda('${v.id}', { status: 'pago' }); openClientProfileModal('${clientId}', { keepState: true });" class="lotus-btn-secondary px-2 py-0.5 text-[10px]">Marcar Pago</button>` : ''}</div>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-300 truncate">${itensTxt}</p>
                    ${v.observacoes ? `<p class="text-[10px] text-slate-400 italic truncate">${escapeHtml(v.observacoes)}</p>` : ''}
                </div>`;
        }).join('');

    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-xl');
    container.classList.add('max-w-2xl');
    container.innerHTML = `
        <div class="space-y-4 max-h-[84vh] overflow-y-auto pr-1">
            <div class="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5"><h4 class="font-bold text-lg truncate">${escapeHtml(cli.nome)}</h4>${getAbcBadgeHTML(abcRow?.classe || 'C')}${getClientHealthBadgeHTML(m.saudeStatus)}${catFavBadge}</div>
                    <p class="text-xs text-slate-400 truncate">${escapeHtml(cli.telefone || 'Sem telefone')} • ${escapeHtml(cli.instagram || cli.origem || '')}${cli.cidade ? ` • ${escapeHtml(cli.cidade)}` : ''}</p>
                    <span id="client-last-contact-pill" class="inline-block text-[10px] font-semibold text-lotus-accent">${escapeHtml(_formatLastContactLabel(m))}</span>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="p-1.5 rounded-lg text-slate-400 hover:text-white shrink-0" aria-label="Fechar ficha"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">LTV Faturamento</span><strong class="text-sm font-bold block">${formatCurrency(m.ltvFaturamento)}</strong><span class="text-[10px] text-slate-400">Ticket ${formatCurrency(m.ticketMedio)}</span></div>
                <div class="p-3 rounded-xl bg-emerald-500/10"><span class="text-[10px] text-slate-400 block">LTV Lucro Real</span><strong class="text-sm font-bold text-emerald-500 block">${formatCurrency(m.ltvLucro)}</strong><span class="text-[10px] text-emerald-500 font-semibold">Margem ${m.margemMediaReal}%</span></div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">Pago / A Receber</span><strong class="text-xs font-bold block">${formatCurrency(m.totalPago)}</strong><span class="text-[10px] font-bold ${m.totalPendente > 0 ? 'text-amber-500' : 'text-slate-400'}">Pendente: ${formatCurrency(m.totalPendente)}</span></div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">Frequência / Ciclo</span><strong class="text-xs font-bold block">${m.pedidosCount} pedido(s) • ${formatQty(m.itensTotalComprados)} un</strong><span class="text-[10px] text-slate-400">${freqDetail}</span></div>
            </div>
            ${cli.notas ? `<div class="p-3 rounded-xl bg-lotus-soft border text-xs"><strong>Notas:</strong> ${escapeHtml(cli.notas)}</div>` : ''}
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><i data-lucide="message-square" class="w-3.5 h-3.5 text-lotus-accent"></i> Central de Comunicação</span>
                    <div class="flex flex-wrap gap-1">${tplBtnsHtml}</div>
                </div>
                <textarea id="client-comm-message" rows="3" class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus-lotus">${escapeHtml(activeTpl ? activeTpl.texto : '')}</textarea>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="dispatchClientProfileWhatsApp('${cli.id}')" class="lotus-btn-primary text-xs"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Enviar WhatsApp</button>
                    <button type="button" onclick="copyClientProfileMessage('${cli.id}')" class="lotus-btn-secondary text-xs"><i data-lucide="copy" class="w-3.5 h-3.5"></i> Copiar Mensagem</button>
                    ${igUrl ? `<button type="button" onclick="openClientInstagram('${cli.id}')" class="lotus-btn-secondary text-xs text-lotus-accent"><i data-lucide="instagram" class="w-3.5 h-3.5"></i> Abrir Instagram</button>` : ''}
                </div>
            </div>
            <div><span class="text-[11px] font-bold uppercase text-slate-400 block mb-1.5">Itens Favoritos</span><div class="flex flex-wrap gap-1.5">${topHtml}</div></div>
            <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[11px] font-bold uppercase text-slate-400">Histórico de Pedidos (${sales.length})</span>
                    <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        ${histFilterBtn('todas', `Todas (${sales.length})`)}
                        ${histFilterBtn('pago', `Pagas (${pagasList.length})`)}
                        ${histFilterBtn('pendente', `Pendentes (${pendList.length})`)}
                    </div>
                </div>
                <div class="space-y-2 max-h-52 overflow-y-auto pr-1">${salesHtml}</div>
            </div>
            <div class="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="closePromptModal(null); openNovaVendaModal({ cliente_id: '${cli.id}' });" class="lotus-btn-primary">+ Nova Venda</button>
                    <button type="button" onclick="closePromptModal(null); openClientModal('${cli.id}');" class="lotus-btn-secondary"><i data-lucide="pencil" class="w-3.5 h-3.5"></i> Editar Cadastro</button>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Fechar</button>
            </div>
        </div>`;

    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}
