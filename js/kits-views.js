/**
 * ============================================================================
 * Sistema Lótus - Visualizações de Portfólio (Lista, Vitrine Visual & Consulta)
 * Arquivo: js/kits-views.js (< 280 linhas)
 * ============================================================================
 */

function _getPortfolioItemTone(catName) {
    const meta = typeof getCategoryMeta === 'function'
        ? getCategoryMeta(catName)
        : { cor: '#f472b6', nome: catName || 'Produto' };
    return meta?.cor || '#f472b6';
}

function _buildPortfolioThumbSlot(tipo, entry, sizeCls = 'w-10 h-10 rounded-xl') {
    const isKit = tipo === 'kit';
    const cor = _getPortfolioItemTone(isKit ? (entry.categoria || 'Kits Temáticos') : entry.categoria);
    const refAttr = `${isKit ? 'kit' : 'item'}:${entry.id}`;
    const inner = typeof renderEntityVisualInner === 'function'
        ? renderEntityVisualInner(tipo, entry, { compact: true })
        : `<i data-lucide="${isKit ? 'boxes' : 'sparkles'}" class="w-4 h-4"></i>`;
    return `<button type="button" onclick="openPortfolioQuickPreview('${tipo}', '${entry.id}')" data-photo-ref="${escapeHtml(refAttr)}" class="btn-press ${sizeCls} shrink-0 border flex items-center justify-center relative overflow-hidden" style="background:${cor}18;border-color:${cor}40;color:${cor}" title="Ver detalhes visuais de ${escapeHtml(entry.nome)}" aria-label="Visualizar ${escapeHtml(entry.nome)}">${inner}</button>`;
}

function _buildPortfolioOverflowForEntry(tipo, entry) {
    if (typeof buildLotusOverflowMenu !== 'function') return '';
    if (tipo === 'kit') {
        return buildLotusOverflowMenu('kit-menu-' + entry.id, [
            { label: 'Detalhes Visuais', icon: 'eye', onclick: `openPortfolioQuickPreview('kit', '${entry.id}')` },
            { label: 'Simular na Calc', icon: 'calculator', onclick: `loadKitIntoQuickCalc('${entry.id}')` },
            { label: 'Montar Bancada', icon: 'hammer', onclick: `openMontarKitModal('${entry.id}')` },
            { label: 'Editar Kit', icon: 'pencil', onclick: `openKitBuilderModal('${entry.id}')` },
            { label: 'Duplicar', icon: 'copy', onclick: `duplicateKit('${entry.id}')` },
            { label: 'Baixa Manual', icon: 'package-minus', onclick: `openBaixarKitProntoModal('${entry.id}')` },
            { label: 'Excluir Kit', icon: 'trash-2', onclick: `deleteKit('${entry.id}')`, danger: true, dividerBefore: true }
        ], { ariaLabel: `Ações de ${entry.nome}` });
    }
    return buildLotusOverflowMenu('avulso-menu-' + entry.id, [
        { label: 'Detalhes Visuais', icon: 'eye', onclick: `openPortfolioQuickPreview('avulso', '${entry.id}')` },
        { label: 'Simular na Calc', icon: 'calculator', onclick: `loadItemIntoQuickCalc('${entry.id}')` },
        { label: 'Editar Produto', icon: 'pencil', onclick: `openInsumoModal('${entry.id}')` },
        { label: 'Duplicar', icon: 'copy', onclick: `duplicateCatalogItem('${entry.id}')` },
        { label: 'Baixa Manual', icon: 'arrow-down-circle', onclick: `openBaixaInsumoModal('${entry.id}')` }
    ], { ariaLabel: `Ações de ${entry.nome}` });
}

function _buildPortfolioEntriesList(filteredKits = [], filteredAvulsos = []) {
    const entries = [];
    filteredKits.forEach(kit => {
        const m = getSavedKitMetrics(kit);
        const cap = getKitProductionCapacity(kit);
        const div = checkKitSnapshotDivergence(kit);
        const pronto = Math.max(0, Number(kit.estoque_pronto || 0));
        entries.push({
            tipo: 'kit',
            raw: kit,
            id: kit.id,
            nome: kit.nome,
            categoria: kit.categoria || 'Kits Temáticos',
            subtitulo: `${(kit.itens_snapshot || []).length} insumo(s)`,
            metrics: m,
            estoqueLabel: `${pronto} pronto(s)`,
            estoqueSub: `Cap: ${cap.maxKits} un`,
            estoqueVal: pronto,
            estoqueAlert: pronto === 0 && cap.maxKits === 0,
            outdated: div.isOutdated
        });
    });
    filteredAvulsos.forEach(item => {
        const m = typeof getItemSaleMetrics === 'function'
            ? getItemSaleMetrics(item)
            : calculateKitMetrics({ precoVenda: item.preco_venda || 0, cmvInsumos: item.custo || 0, tipoComissao: item.tipo_comissao || 'percentual', valorComissao: item.valor_comissao || 0 });
        const est = Number(item.estoque_atual ?? 0);
        const min = Number(item.estoque_minimo ?? 5);
        const unit = item.unidade || 'un';
        entries.push({
            tipo: 'avulso',
            raw: item,
            id: item.id,
            nome: item.nome,
            categoria: item.categoria || 'Produto',
            subtitulo: item.marca ? `${item.marca} • ${unit}` : unit,
            metrics: m,
            estoqueLabel: `${formatQty(est, unit)} ${unit}`,
            estoqueSub: `Mín: ${formatQty(min, unit)}`,
            estoqueVal: est,
            estoqueAlert: typeof isLowStock === 'function' ? isLowStock(item) : (min > 0 && est <= min),
            outdated: false
        });
    });
    return entries;
}

function _sortPortfolioEntries(entries = []) {
    const field = typeof portfolioSortField !== 'undefined' ? portfolioSortField : 'nome';
    const dir = (typeof portfolioSortDir !== 'undefined' && portfolioSortDir === 'desc') ? -1 : 1;
    return [...entries].sort((a, b) => {
        if (field === 'categoria') return dir * (a.categoria || '').localeCompare(b.categoria || '');
        if (field === 'cmv') return dir * ((a.metrics?.cmv || 0) - (b.metrics?.cmv || 0));
        if (field === 'pv') return dir * ((a.metrics?.pv || 0) - (b.metrics?.pv || 0));
        if (field === 'margem') return dir * ((a.metrics?.margem || 0) - (b.metrics?.margem || 0));
        if (field === 'estoque') return dir * ((a.estoqueVal || 0) - (b.estoqueVal || 0));
        return dir * (a.nome || '').localeCompare(b.nome || '');
    });
}

function renderPortfolioListView(entriesOrKits = [], pagerHtmlOrAvulsos = '') {
    const isLegacyArgs = Array.isArray(pagerHtmlOrAvulsos);
    const entries = isLegacyArgs ? _buildPortfolioEntriesList(entriesOrKits, pagerHtmlOrAvulsos) : (entriesOrKits || []);
    const pagerHtml = isLegacyArgs ? '' : String(pagerHtmlOrAvulsos || '');
    const sortField = typeof portfolioSortField !== 'undefined' ? portfolioSortField : 'nome';
    const sortDir = typeof portfolioSortDir !== 'undefined' ? portfolioSortDir : 'asc';
    const th = (lbl, field, align = 'left') => typeof buildLotusSortHeader === 'function'
        ? buildLotusSortHeader({ label: lbl, field, activeField: sortField, activeDir: sortDir, onSortExpr: 'togglePortfolioSort', align })
        : `<th class="py-3 px-3 text-${align}">${escapeHtml(lbl)}</th>`;
    const mobRows = entries.map(e => `
        <div class="p-3.5 flex items-center justify-between gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
                ${_buildPortfolioThumbSlot(e.tipo, e.raw, 'w-10 h-10 rounded-xl')}
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${e.tipo === 'kit' ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-lotus-soft text-lotus-accent border'}">${e.tipo === 'kit' ? 'Kit' : 'Avulso'}</span>
                        <button type="button" onclick="openPortfolioQuickPreview('${e.tipo}', '${e.id}')" class="font-bold text-xs text-left truncate hover:text-lotus-accent transition">${escapeHtml(e.nome)}</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                        ${getCategoryBadge(e.categoria)}
                        <strong class="text-lotus-accent">${formatCurrency(e.metrics.pv)}</strong>
                        <span class="${e.estoqueAlert ? 'text-amber-500 font-semibold' : 'text-slate-400'}">${escapeHtml(e.estoqueLabel)}</span>
                    </div>
                </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="openNovaVendaModal({ tipo: '${e.tipo}', ref_id: '${e.id}' })" class="lotus-btn-primary px-2.5 py-1.5 text-[11px]">Vender</button>
                ${_buildPortfolioOverflowForEntry(e.tipo, e.raw)}
            </div>
        </div>`).join('');

    const deskRows = entries.map(e => `
        <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
            <td class="py-3 px-4">
                <div class="flex items-center gap-3 min-w-0">
                    ${_buildPortfolioThumbSlot(e.tipo, e.raw, 'w-9 h-9 rounded-lg')}
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${e.tipo === 'kit' ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-lotus-soft text-lotus-accent border'}">${e.tipo === 'kit' ? 'Kit' : 'Avulso'}</span>
                            <button type="button" onclick="openPortfolioQuickPreview('${e.tipo}', '${e.id}')" class="font-semibold text-xs sm:text-sm text-left truncate hover:text-lotus-accent transition">${escapeHtml(e.nome)}</button>
                            ${e.outdated ? `<span class="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="Custos de insumos divergentes do catálogo"></span>` : ''}
                        </div>
                        <span class="text-[11px] text-slate-400 block truncate">${escapeHtml(e.subtitulo)}</span>
                    </div>
                </div>
            </td>
            <td class="py-3 px-3">${getCategoryBadge(e.categoria)}</td>
            <td class="py-3 px-3 text-right text-xs font-medium text-slate-500 whitespace-nowrap">${formatCurrency(e.metrics.cmv)}</td>
            <td class="py-3 px-3 text-right text-xs font-bold text-lotus-accent whitespace-nowrap">${formatCurrency(e.metrics.pv)}</td>
            <td class="py-3 px-3"><div class="flex flex-col items-start gap-0.5">${getSemaphoreBadgeHTML(e.metrics.margem)}<span class="text-[11px] font-semibold ${e.metrics.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(e.metrics.lucro)}</span></div></td>
            <td class="py-3 px-3 text-center whitespace-nowrap"><span class="text-xs font-bold block ${e.estoqueAlert ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'}">${escapeHtml(e.estoqueLabel)}</span><span class="text-[10px] text-slate-400">${escapeHtml(e.estoqueSub)}</span></td>
            <td class="py-3 px-4 text-right whitespace-nowrap"><div class="inline-flex items-center gap-1.5"><button type="button" onclick="openNovaVendaModal({ tipo: '${e.tipo}', ref_id: '${e.id}' })" class="lotus-btn-primary px-3 py-1.5">Vender</button>${_buildPortfolioOverflowForEntry(e.tipo, e.raw)}</div></td>
        </tr>`).join('');

    return `
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div class="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">${mobRows}</div>
            <div class="hidden md:block overflow-x-auto rounded-t-2xl">
                <table class="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                        <tr class="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                            ${th('Produto / Kit', 'nome', 'left')}${th('Categoria', 'categoria', 'left')}${th('Custo (CMV)', 'cmv', 'right')}${th('Venda', 'pv', 'right')}${th('Margem & Lucro', 'margem', 'left')}${th('Estoque', 'estoque', 'center')}<th class="py-3 px-4 text-right text-[11px] uppercase tracking-wider text-slate-400">Ações</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">${deskRows}</tbody>
                </table>
            </div>
            ${pagerHtml}
        </div>`;
}

function renderPortfolioGalleryView(entriesOrKits = [], pagerHtmlOrAvulsos = '') {
    const isLegacyArgs = Array.isArray(pagerHtmlOrAvulsos);
    const entries = isLegacyArgs ? _buildPortfolioEntriesList(entriesOrKits, pagerHtmlOrAvulsos) : (entriesOrKits || []);
    const pagerHtml = isLegacyArgs ? '' : String(pagerHtmlOrAvulsos || '');
    const gridHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            ${entries.map(e => {
                const cor = _getPortfolioItemTone(e.categoria);
                const refAttr = `${e.tipo === 'kit' ? 'kit' : 'item'}:${e.id}`;
                return `
                    <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col justify-between hover:border-lotus-accent/60 transition group">
                        <button type="button" onclick="openPortfolioQuickPreview('${e.tipo}', '${e.id}')" data-photo-ref="${escapeHtml(refAttr)}" class="relative w-full aspect-[4/3] border-b border-slate-100 dark:border-slate-800 overflow-hidden block">
                            ${typeof renderEntityVisualInner === 'function'
                                ? renderEntityVisualInner(e.tipo, e.raw, { showHint: true })
                                : `<div class="w-full h-full flex items-center justify-center" style="background:linear-gradient(135deg,${cor}22,${cor}08)"><i data-lucide="${e.tipo === 'kit' ? 'boxes' : 'sparkles'}" class="w-7 h-7" style="color:${cor}"></i></div>`}
                            <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700">${e.tipo === 'kit' ? 'Kit' : 'Avulso'}</span>
                            <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${e.estoqueAlert ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30' : 'bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700'}">${escapeHtml(e.estoqueLabel)}</span>
                        </button>
                        <div class="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                            <div class="space-y-1.5">
                                <div class="flex items-center justify-between gap-2">${getCategoryBadge(e.categoria)}<span class="text-[11px] text-slate-400 truncate">${escapeHtml(e.subtitulo)}</span></div>
                                <h4 class="font-bold text-sm leading-snug line-clamp-2 text-slate-900 dark:text-white">${escapeHtml(e.nome)}</h4>
                            </div>
                            <div class="flex items-end justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                                <div>
                                    <span class="text-[10px] uppercase text-slate-400 block">Preço</span>
                                    <strong class="text-lg font-bold text-lotus-accent leading-none">${formatCurrency(e.metrics.pv)}</strong>
                                </div>
                                <div class="text-right space-y-0.5">${getSemaphoreBadgeHTML(e.metrics.margem)}<span class="text-[11px] font-semibold block ${e.metrics.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">Lucro ${formatCurrency(e.metrics.lucro)}</span></div>
                            </div>
                        </div>
                        <div class="px-4 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                            <button type="button" onclick="openNovaVendaModal({ tipo: '${e.tipo}', ref_id: '${e.id}' })" class="lotus-btn-primary flex-1 justify-center"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender</button>
                            <button type="button" onclick="openPortfolioQuickPreview('${e.tipo}', '${e.id}')" class="lotus-btn-secondary">Detalhes</button>
                            ${_buildPortfolioOverflowForEntry(e.tipo, e.raw)}
                        </div>
                    </div>`;
            }).join('')}
        </div>`;
    return pagerHtml
        ? `<div class="space-y-4">${gridHtml}<div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">${pagerHtml}</div></div>`
        : gridHtml;
}

function openPortfolioQuickPreview(tipo, id) {
    const isKit = tipo === 'kit';
    const entry = isKit ? (appState.kits || []).find(k => k.id === id) : (appState.itens || []).find(i => i.id === id);
    if (!entry) return;
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const m = isKit
        ? getSavedKitMetrics(entry)
        : (typeof getItemSaleMetrics === 'function' ? getItemSaleMetrics(entry) : calculateKitMetrics({ precoVenda: entry.preco_venda || 0, cmvInsumos: entry.custo || 0, tipoComissao: entry.tipo_comissao || 'percentual', valorComissao: entry.valor_comissao || 0 }));
    const catName = isKit ? (entry.categoria || 'Kits Temáticos') : (entry.categoria || 'Produto');
    const cor = _getPortfolioItemTone(catName);
    const refAttr = `${isKit ? 'kit' : 'item'}:${entry.id}`;

    const entityKind = isKit ? 'kit' : 'item';
    const ownUrl = typeof getEntityPhotoUrl === 'function' ? getEntityPhotoUrl(entityKind, entry) : null;
    const visualInner = typeof renderEntityVisualInner === 'function'
        ? renderEntityVisualInner(isKit ? 'kit' : 'avulso', entry, { contain: Boolean(ownUrl) })
        : `<div class="w-full h-full flex items-center justify-center" style="background:linear-gradient(135deg,${cor}22,${cor}08)"><i data-lucide="${isKit ? 'boxes' : 'sparkles'}" class="w-8 h-8" style="color:${cor}"></i></div>`;

    let detailsHtml = '';
    if (isKit) {
        const cap = getKitProductionCapacity(entry);
        const snaps = (entry.itens_snapshot || []).map(s => {
            const refItem = (appState.itens || []).find(i => i.id === s.item_id);
            const itemUrl = refItem && typeof getEntityPhotoUrl === 'function' ? getEntityPhotoUrl('item', refItem) : null;
            const miniThumb = itemUrl ? `<button type="button" onclick="openPortfolioQuickPreview('item', '${refItem.id}')" class="w-7 h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0" title="Ver foto de ${escapeHtml(s.nome_snapshot)}"><img src="${itemUrl}" alt="" class="w-full h-full object-cover"></button>` : '';
            return `<div class="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0"><div class="flex items-center gap-2 min-w-0">${miniThumb}<span class="truncate">${formatQty(s.quantidade, s.unidade)} ${escapeHtml(s.unidade || 'un')} • ${escapeHtml(s.nome_snapshot)}</span></div><strong class="shrink-0 text-slate-500">${formatCurrency((Number(s.custo_unitario_snapshot) || 0) * (Number(s.quantidade) || 0))}</strong></div>`;
        }).join('');
        detailsHtml = `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between text-xs font-bold"><span>Ficha Técnica (${(entry.itens_snapshot || []).length} itens)</span><span class="text-slate-400">Prontos: ${entry.estoque_pronto || 0} un • Cap: ${cap.maxKits} un</span></div>
                <div class="max-h-36 overflow-y-auto pr-1">${snaps || '<span class="text-xs text-slate-400">Sem insumos gravados.</span>'}</div>
            </div>`;
    } else {
        const usage = typeof getItemUsageCount === 'function' ? getItemUsageCount(entry.id) : 0;
        detailsHtml = `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex flex-wrap justify-between gap-2 text-xs">
                <span>Estoque físico: <strong>${formatQty(entry.estoque_atual, entry.unidade)} ${escapeHtml(entry.unidade || 'un')}</strong> (mín ${formatQty(entry.estoque_minimo ?? 5, entry.unidade)})</span>
                <span class="text-slate-400">${entry.marca ? `Marca: ${escapeHtml(entry.marca)} • ` : ''}${usage} kit(s)</span>
            </div>`;
    }

    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-2xl');
    container.classList.add('max-w-xl');
    container.innerHTML = `
        <div class="space-y-4">
            <div data-photo-ref="${escapeHtml(refAttr)}" class="h-56 sm:h-64 rounded-2xl border relative overflow-hidden" style="border-color:${cor}40">
                ${visualInner}
                <button type="button" onclick="closePromptModal(null)" class="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-500 flex items-center justify-center hover:text-lotus-accent shadow-sm"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-slate-400">${ownUrl ? 'Foto salva localmente neste aparelho' : (isKit ? 'Adicione uma foto ou use a colagem dos itens' : 'Adicione uma foto de referência para consulta rápida')}</span>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="pickPhotoForEntity('${entityKind}', '${entry.id}', () => openPortfolioQuickPreview('${tipo}', '${entry.id}'))" class="lotus-btn-secondary px-2.5 py-1.5 text-[11px]"><i data-lucide="camera" class="w-3.5 h-3.5 text-lotus-accent"></i> ${ownUrl ? 'Trocar Foto' : 'Adicionar Foto'}</button>
                    ${ownUrl ? `<button type="button" onclick="removePhotoWithConfirm('${entityKind}', '${entry.id}', () => openPortfolioQuickPreview('${tipo}', '${entry.id}'))" class="lotus-btn-ghost px-2.5 py-1.5 text-[11px] text-rose-500">Remover Foto</button>` : ''}
                </div>
            </div>
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">${getCategoryBadge(catName)}<span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-500">${isKit ? 'Kit Comercial' : (entry.vendavel_avulso ? 'Produto Avulso' : 'Insumo de Estoque')}</span></div>
                    <h4 class="font-bold text-lg leading-snug">${escapeHtml(entry.nome)}</h4>
                </div>
                ${getSemaphoreBadgeHTML(m.margem)}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block">Venda</span><strong class="text-sm font-bold text-lotus-accent">${formatCurrency(m.pv)}</strong></div>
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block">CMV</span><strong class="text-sm font-bold">${formatCurrency(m.cmv)}</strong></div>
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block">Lucro</span><strong class="text-sm font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(m.lucro)}</strong></div>
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block">Margem</span><strong class="text-sm font-bold">${formatPercent(m.margem)} (${m.markupMult.toFixed(2)}x)</strong></div>
            </div>
            ${detailsHtml}
            <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-ghost">Fechar</button>
                <button type="button" onclick="closePromptModal(null);${isKit ? `loadKitIntoQuickCalc('${entry.id}')` : `loadItemIntoQuickCalc('${entry.id}')`}" class="lotus-btn-secondary"><i data-lucide="calculator" class="w-3.5 h-3.5 text-lotus-accent"></i> Simular</button>
                <button type="button" onclick="closePromptModal(null);${isKit ? `openKitBuilderModal('${entry.id}')` : `openInsumoModal('${entry.id}')`}" class="lotus-btn-secondary"><i data-lucide="pencil" class="w-3.5 h-3.5"></i> Editar</button>
                ${(isKit || entry.vendavel_avulso) ? `<button type="button" onclick="closePromptModal(null);openNovaVendaModal({ tipo: '${isKit ? 'kit' : 'avulso'}', ref_id: '${entry.id}' })" class="lotus-btn-primary"><i data-lucide="receipt" class="w-3.5 h-3.5"></i> Vender Agora</button>` : ''}
            </div>
        </div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}
