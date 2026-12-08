/**
 * ============================================================================
 * Sistema Lótus - Ficha do Insumo em Drawer (Resumo, Kardex & Custos)
 * Arquivo: js/catalog-drawer.js (< 340 linhas)
 * ============================================================================
 */

var itemDrawerActiveId = null;
var itemDrawerActiveTab = 'resumo'; // 'resumo' | 'kardex' | 'custos'
var itemDrawerKardexPeriod = 'tudo'; // '30d' | '12m' | 'tudo'
var itemDrawerKardexLimit = 20;
var itemDrawerCostsLimit = 20;

function buildItemKardexEvents(itemId) {
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) return [];
    const unit = item.unidade || 'un';
    const events = [];

    (appState.historico_compras || []).forEach(c => {
        if (!c || c.estornado) return;
        (c.itens || []).forEach(it => {
            if (it.item_id === itemId || (!it.item_id && it.nome === item.nome)) {
                const qty = Math.abs(Number(it.quantidade || 0));
                if (qty <= 0) return;
                const costTxt = it.custo_unitario ? ` • ${formatCurrency(it.custo_unitario)}/${unit}` : '';
                events.push({
                    id: c.id,
                    data: c.data,
                    tipo: 'compra',
                    label: 'Compra',
                    badgeCls: 'bg-emerald-500/15 text-emerald-500',
                    delta: qty,
                    detalhe: `${c.fornecedor || 'Fornecedor'}${costTxt}`
                });
            }
        });
    });

    (appState.historico_baixas || []).forEach(b => {
        if (!b || b.estornado) return;
        if (b.tipo === 'ajuste_estoque' && b.item_id === itemId) {
            events.push({
                id: b.id,
                data: b.data,
                tipo: 'ajuste',
                label: 'Ajuste',
                badgeCls: 'bg-amber-500/15 text-amber-500',
                delta: Number(b.delta || 0),
                detalhe: b.motivo || 'Ajuste de saldo'
            });
            return;
        }
        (b.itens || []).forEach(entry => {
            if (entry.item_id !== itemId) return;
            const qty = Math.abs(Number(entry.quantidade || 0));
            if (qty <= 0) return;
            let label = 'Baixa';
            let badgeCls = 'bg-rose-500/15 text-rose-500';
            if (b.tipo === 'montagem_kit') { label = 'Montagem'; badgeCls = 'bg-sky-500/15 text-sky-500'; }
            else if (b.tipo === 'lote') { label = 'Lote'; badgeCls = 'bg-sky-500/15 text-sky-500'; }
            events.push({
                id: b.id,
                data: b.data,
                tipo: b.tipo || 'baixa',
                label,
                badgeCls,
                delta: -qty,
                detalhe: b.motivo || b.descricao || 'Saída de estoque'
            });
        });
    });

    (appState.vendas || []).forEach(v => {
        if (!v || v.estornado) return;
        (v.itens || []).forEach(it => {
            if ((it.tipo || 'kit') === 'avulso' && it.ref_id === itemId) {
                const qty = Math.abs(Number(it.quantidade || 0));
                if (qty <= 0) return;
                events.push({
                    id: v.id,
                    data: v.data_criacao,
                    tipo: 'venda',
                    label: 'Venda Avulsa',
                    badgeCls: 'bg-lotus-soft text-lotus-accent',
                    delta: -qty,
                    detalhe: `${v.cliente_nome || 'Cliente Balcão'} • ${v.pagamento?.metodo || 'Pix'}`
                });
            }
        });
    });

    events.sort((a, b) => new Date(b.data) - new Date(a.data));
    let running = Math.max(0, Number(item.estoque_atual) || 0);
    events.forEach(ev => {
        ev.saldo_apos = Number(running.toFixed(2));
        running = Number((running - ev.delta).toFixed(2));
        ev.saldo_antes = Number(running.toFixed(2));
    });
    return events;
}

function _buildItemCostSparklineSVG(item, logs) {
    const chrono = [...logs].reverse();
    const pts = [];
    chrono.forEach((l, i) => {
        if (i === 0 && typeof l.custo_anterior === 'number') pts.push(Number(l.custo_anterior) || 0);
        pts.push(Number(l.custo_novo) || 0);
    });
    if (pts.length === 0) pts.push(Number(item.custo) || 0);
    if (pts.length === 1) pts.push(pts[0]);

    const minV = Math.min(...pts);
    const maxV = Math.max(...pts);
    const span = maxV - minV || 1;
    const w = 320, h = 88, padX = 14, padY = 14;
    const coords = pts.map((v, i) => {
        const x = padX + (i / (pts.length - 1)) * (w - padX * 2);
        const y = h - padY - ((v - minV) / span) * (h - padY * 2);
        return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), v };
    });
    const polyPts = coords.map(c => `${c.x},${c.y}`).join(' ');
    const areaPts = `${coords[0].x},${h - padY} ${polyPts} ${coords[coords.length - 1].x},${h - padY}`;
    const dotsHtml = coords.map(c => `<circle cx="${c.x}" cy="${c.y}" r="3" fill="var(--lotus-accent, #f472b6)"></circle>`).join('');

    return `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-1">
            <div class="flex items-center justify-between text-[11px] text-slate-400">
                <span>Evolução do Custo Unitário</span>
                <span>Mín ${formatCurrency(minV)} • Máx ${formatCurrency(maxV)}</span>
            </div>
            <svg viewBox="0 0 ${w} ${h}" class="w-full h-24" role="img" aria-label="Gráfico de evolução de custo">
                <polygon points="${areaPts}" fill="var(--lotus-accent, #f472b6)" fill-opacity="0.12"></polygon>
                <polyline points="${polyPts}" fill="none" stroke="var(--lotus-accent, #f472b6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>
                ${dotsHtml}
            </svg>
        </div>`;
}

function _buildItemKardexListHtml(item) {
    const unit = item.unidade || 'un';
    const allEvents = buildItemKardexEvents(item.id);
    const nowMs = Date.now();
    const cutoff = itemDrawerKardexPeriod === '30d'
        ? nowMs - 30 * 86400000
        : (itemDrawerKardexPeriod === '12m' ? nowMs - 365 * 86400000 : null);

    const filtered = cutoff === null
        ? allEvents
        : allEvents.filter(ev => new Date(ev.data).getTime() >= cutoff);

    if (filtered.length === 0) {
        return `<p class="text-xs text-slate-400 py-6 text-center">Nenhuma movimentação registrada para este filtro.</p>`;
    }

    const visible = filtered.slice(0, itemDrawerKardexLimit);
    const rowsHtml = visible.map(ev => {
        const dt = new Date(ev.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const sign = ev.delta > 0 ? '+' : '';
        const deltaCls = ev.delta >= 0 ? 'text-emerald-500' : 'text-rose-500';
        return `
            <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${ev.badgeCls}">${escapeHtml(ev.label)}</span>
                        <span class="font-semibold truncate text-slate-800 dark:text-slate-100">${escapeHtml(ev.detalhe)}</span>
                    </div>
                    <strong class="shrink-0 whitespace-nowrap ${deltaCls}">${sign}${formatQty(ev.delta, unit)} ${escapeHtml(unit)}</strong>
                </div>
                <div class="flex items-center justify-between text-[11px] text-slate-400">
                    <span>${dt}</span>
                    <span>Saldo após: <strong class="text-slate-700 dark:text-slate-200">${formatQty(ev.saldo_apos, unit)} ${escapeHtml(unit)}</strong></span>
                </div>
            </div>`;
    }).join('');

    const rem = filtered.length - visible.length;
    const moreBtn = rem > 0 ? `<div class="pt-2 text-center"><button type="button" onclick="loadMoreItemKardex('${item.id}')" class="lotus-btn-secondary">Carregar mais (+${Math.min(20, rem)} de ${rem})</button></div>` : '';
    return rowsHtml + moreBtn;
}

function _buildItemDrawerBodyHtml(item) {
    const unit = item.unidade || 'un';
    const estAtual = Math.max(0, Number(item.estoque_atual) || 0);
    const estMin = Number(item.estoque_minimo ?? 5);
    const custo = Number(item.custo) || 0;
    const valorEst = Number((custo * estAtual).toFixed(2));
    const low = typeof isLowStock === 'function' ? isLowStock(item) : (estMin > 0 && estAtual <= estMin);
    const tabBtn = (key, label) => `<button type="button" onclick="setItemDrawerTab('${key}')" class="lotus-tab-underline${itemDrawerActiveTab === key ? ' is-active' : ''}">${label}</button>`;
    const eventsAll = buildItemKardexEvents(item.id);
    const logs = Array.isArray(item.historico_custos) ? item.historico_custos : [];

    let innerHtml = '';
    if (itemDrawerActiveTab === 'resumo') {
        const usedKits = (appState.kits || []).filter(k => (k.itens_snapshot || []).some(s => s.item_id === item.id));
        const lastCompra = eventsAll.find(e => e.tipo === 'compra');
        const kitsHtml = usedKits.length === 0
            ? `<span class="text-xs text-slate-400">Este insumo ainda não compõe nenhum kit salvo.</span>`
            : usedKits.map(k => `<button type="button" onclick="closeLotusDrawer(); switchTab('kits'); openPortfolioQuickPreview('kit', '${k.id}');" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:border-lotus-accent border border-transparent text-[11px] font-semibold transition">${escapeHtml(k.nome)}</button>`).join('');
        innerHtml = `
            <div class="grid grid-cols-2 gap-2.5 text-xs">
                <div class="p-3 rounded-xl ${low ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-slate-50 dark:bg-slate-800/50'}"><span class="text-[10px] text-slate-400 block">Saldo Físico</span><strong class="text-base font-bold block ${low ? 'text-amber-500' : ''}">${formatQty(estAtual, unit)} ${escapeHtml(unit)}</strong><span class="text-[10px] text-slate-400">Mínimo: ${formatQty(estMin, unit)} ${escapeHtml(unit)}</span></div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] text-slate-400 block">Valor em Estoque</span><strong class="text-base font-bold text-lotus-accent block">${formatCurrency(valorEst)}</strong><span class="text-[10px] text-slate-400">Custo: ${formatCurrency(custo)}/${escapeHtml(unit)}</span></div>
            </div>
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                <div class="flex justify-between gap-2"><span class="text-slate-400">Marca / Fornecedor:</span><strong>${escapeHtml(item.marca || 'Não informado')}</strong></div>
                <div class="flex justify-between gap-2"><span class="text-slate-400">Última entrada:</span><strong>${lastCompra ? `${new Date(lastCompra.data).toLocaleDateString('pt-BR')} (${escapeHtml(lastCompra.detalhe)})` : 'Sem compras'}</strong></div>
                ${item.vendavel_avulso ? `<div class="flex justify-between gap-2"><span class="text-slate-400">Preço Venda Avulsa:</span><strong class="text-emerald-500">${formatCurrency(item.preco_venda || 0)}</strong></div>` : ''}
            </div>
            <div><span class="text-[11px] font-bold uppercase text-slate-400 block mb-1.5">Kits que utilizam este insumo (${usedKits.length})</span><div class="flex flex-wrap gap-1.5">${kitsHtml}</div></div>
            <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" onclick="openAdjustItemStockModal('${item.id}')" class="lotus-btn-secondary"><i data-lucide="sliders-horizontal" class="w-3.5 h-3.5 text-lotus-accent"></i> Ajustar Saldo</button>
                <button type="button" onclick="closeLotusDrawer(); openBaixaInsumoModal('${item.id}');" class="lotus-btn-secondary"><i data-lucide="arrow-down-circle" class="w-3.5 h-3.5 text-amber-500"></i> Baixa Manual</button>
                <button type="button" onclick="setItemDrawerTab('kardex')" class="lotus-btn-secondary">Ver Kardex (${eventsAll.length})</button>
            </div>`;
    } else if (itemDrawerActiveTab === 'kardex') {
        const perBtn = (k, lbl) => `<button type="button" id="btn-item-kardex-per-${k}" onclick="setItemDrawerKardexPeriod('${k}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold ${itemDrawerKardexPeriod === k ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}">${lbl}</button>`;
        innerHtml = `
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-slate-400">Saldo atual: <strong class="text-slate-700 dark:text-slate-200">${formatQty(estAtual, unit)} ${escapeHtml(unit)}</strong></span>
                <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">${perBtn('30d', '30 dias')}${perBtn('12m', '12 meses')}${perBtn('tudo', 'Tudo')}</div>
            </div>
            <div id="item-drawer-kardex-list" class="space-y-2">${_buildItemKardexListHtml(item)}</div>`;
    } else {
        const visibleLogs = logs.slice(0, itemDrawerCostsLimit);
        const logsHtml = logs.length === 0
            ? `<p class="text-xs text-slate-400 py-5 text-center">Nenhuma variação de custo registrada ainda.</p>`
            : visibleLogs.map(l => {
                const diff = Number(l.custo_novo) - Number(l.custo_anterior);
                const pct = l.custo_anterior > 0 ? ((diff / l.custo_anterior) * 100).toFixed(1) : '0.0';
                return `<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                    <div class="min-w-0"><span class="font-semibold block truncate">${escapeHtml(l.origem || 'Atualização')}</span><span class="text-[11px] text-slate-400">${new Date(l.data).toLocaleDateString('pt-BR')}</span></div>
                    <div class="text-right shrink-0"><span>${formatCurrency(l.custo_anterior)} &rarr; <strong>${formatCurrency(l.custo_novo)}</strong></span><span class="block text-[11px] font-bold ${diff > 0 ? 'text-rose-500' : 'text-emerald-500'}">${diff > 0 ? '+' : ''}${pct}%</span></div>
                </div>`;
            }).join('');
        const rem = logs.length - visibleLogs.length;
        const moreBtn = rem > 0 ? `<div class="pt-2 text-center"><button type="button" onclick="loadMoreItemCostHistory('${item.id}')" class="lotus-btn-secondary">Carregar mais (+${Math.min(20, rem)} de ${rem})</button></div>` : '';
        innerHtml = `${_buildItemCostSparklineSVG(item, logs)}<div class="space-y-2">${logsHtml}${moreBtn}</div>`;
    }

    return `<div class="lotus-tabs-bar -mt-2" role="tablist" aria-label="Abas da ficha do insumo">${tabBtn('resumo', 'Resumo')}${tabBtn('kardex', `Movimentações (${eventsAll.length})`)}${tabBtn('custos', `Histórico de Custo (${logs.length})`)}</div><div class="space-y-4">${innerHtml}</div>`;
}

function _buildItemDrawerFooterHtml(item) {
    return `<div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap gap-2"><button type="button" onclick="closeLotusDrawer(); if(typeof openNovaCompraModal==='function') openNovaCompraModal([{ item_id: '${item.id}', quantidade: 1, custo_unitario: ${Number(item.custo) || 0} }]);" class="lotus-btn-primary">Nova Compra</button><button type="button" onclick="openAdjustItemStockModal('${item.id}')" class="lotus-btn-secondary">Ajustar Saldo</button><button type="button" onclick="closeLotusDrawer(); openInsumoModal('${item.id}');" class="lotus-btn-secondary">Editar</button></div><button type="button" onclick="closeLotusDrawer()" class="lotus-btn-secondary">Fechar</button></div>`;
}

function setItemDrawerTab(tab) {
    itemDrawerActiveTab = ['resumo', 'kardex', 'custos'].includes(tab) ? tab : 'resumo';
    const item = (appState.itens || []).find(i => i.id === itemDrawerActiveId);
    if (!item) return;
    if (typeof updateLotusDrawerBody === 'function') updateLotusDrawerBody(_buildItemDrawerBodyHtml(item));
}

function setItemDrawerKardexPeriod(period) {
    itemDrawerKardexPeriod = ['30d', '12m', 'tudo'].includes(period) ? period : 'tudo';
    itemDrawerKardexLimit = 20;
    const item = (appState.itens || []).find(i => i.id === itemDrawerActiveId);
    const slot = typeof document !== 'undefined' ? document.getElementById('item-drawer-kardex-list') : null;
    if (!item || !slot) return;
    slot.innerHTML = _buildItemKardexListHtml(item);
    ['30d', '12m', 'tudo'].forEach(k => {
        const b = document.getElementById(`btn-item-kardex-per-${k}`);
        if (b) b.className = `btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold ${itemDrawerKardexPeriod === k ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`;
    });
}

function loadMoreItemKardex(itemId) {
    itemDrawerKardexLimit += 20;
    const item = (appState.itens || []).find(i => i.id === (itemId || itemDrawerActiveId));
    const slot = typeof document !== 'undefined' ? document.getElementById('item-drawer-kardex-list') : null;
    if (item && slot) slot.innerHTML = _buildItemKardexListHtml(item);
}

function loadMoreItemCostHistory(itemId) {
    itemDrawerCostsLimit += 20;
    const item = (appState.itens || []).find(i => i.id === (itemId || itemDrawerActiveId));
    if (item && typeof updateLotusDrawerBody === 'function') updateLotusDrawerBody(_buildItemDrawerBodyHtml(item));
}

function openItemProfileDrawer(itemId, opts = {}) {
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item || typeof openLotusDrawer !== 'function') return;
    itemDrawerActiveId = itemId;
    if (!opts.keepTab) itemDrawerActiveTab = ['resumo', 'kardex', 'custos'].includes(opts.initialTab) ? opts.initialTab : 'resumo';
    itemDrawerKardexLimit = 20;
    itemDrawerCostsLimit = 20;

    const navIds = (typeof catalogLastFilteredIds !== 'undefined' && catalogLastFilteredIds.includes(itemId))
        ? catalogLastFilteredIds
        : (appState.itens || []).map(i => i.id);
    const idx = navIds.indexOf(itemId);
    const prevId = idx > 0 ? navIds[idx - 1] : null;
    const nextId = (idx >= 0 && idx < navIds.length - 1) ? navIds[idx + 1] : null;
    const catBadge = typeof getCategoryBadge === 'function' ? getCategoryBadge(item.categoria) : '';
    const avulsoBadge = item.vendavel_avulso ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Avulso</span>' : '';

    openLotusDrawer({
        title: item.nome,
        subtitle: `${item.marca || 'Sem fornecedor'} • ${item.unidade || 'un'}`,
        headerBadgesHtml: `${catBadge}${avulsoBadge}`,
        bodyHtml: _buildItemDrawerBodyHtml(item),
        footerHtml: _buildItemDrawerFooterHtml(item),
        onPrevExpr: prevId ? `openItemProfileDrawer('${prevId}', { keepTab: true })` : null,
        onNextExpr: nextId ? `openItemProfileDrawer('${nextId}', { keepTab: true })` : null,
        prevDisabled: !prevId,
        nextDisabled: !nextId
    });
}
