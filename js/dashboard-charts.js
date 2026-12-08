/**
 * ============================================================================
 * Sistema Lótus - Inteligência de Vendas & Gráficos SVG do Dashboard
 * Arquivo: js/dashboard-charts.js (< 320 linhas)
 * ============================================================================
 */

var dashboardMixScope = 'geral'; // 'geral' | 'avulsos' | 'kits'
var dashboardCategoryMetric = 'faturamento'; // 'faturamento' | 'lucro' | 'unidades'

function setDashboardMixScope(scope) {
    dashboardMixScope = ['geral', 'avulsos', 'kits'].includes(scope) ? scope : 'geral';
    if (typeof renderDashboardShell === 'function') renderDashboardShell();
}

function setDashboardCategoryMetric(metric) {
    dashboardCategoryMetric = ['faturamento', 'lucro', 'unidades'].includes(metric) ? metric : 'faturamento';
    if (typeof renderDashboardShell === 'function') renderDashboardShell();
}

function openPortfolioFilteredByCategory(catName) {
    if (typeof switchTab === 'function') switchTab('kits');
    if (typeof setPortfolioCategoryFilter === 'function') setPortfolioCategoryFilter(catName || 'Todas');
}

function _resolveCatalogItemForSnap(snap) {
    return (appState.itens || []).find(i => i.id === snap?.item_id)
        || (appState.itens || []).find(i => i.nome === snap?.nome_snapshot)
        || null;
}

function _createEmptyFrontBucket() {
    return { bruto: 0, liquido: 0, desconto: 0, cmv: 0, lucro: 0, unidades: 0, margemReal: 0, shareReceitaPct: 0, shareLucroPct: 0 };
}

function computeSalesAnalyticsBreakdown(vendasPeriodo = []) {
    const active = (Array.isArray(vendasPeriodo) ? vendasPeriodo : []).filter(v => v && !v.estornado);
    const fronts = { kits: _createEmptyFrontBucket(), avulsos: _createEmptyFrontBucket(), geral: _createEmptyFrontBucket() };
    const catMaps = { geral: new Map(), avulsos: new Map(), kits: new Map() };

    const addCatEntry = (scopeKey, catName, { bruto, liquido, lucro, unidades }) => {
        const meta = typeof getCategoryMeta === 'function' ? getCategoryMeta(catName) : { nome: catName || 'Outro', cor: '#64748b' };
        const key = meta.nome;
        const map = catMaps[scopeKey];
        if (!map.has(key)) map.set(key, { categoria: key, cor: meta.cor || '#64748b', bruto: 0, liquido: 0, lucro: 0, unidades: 0, margemReal: 0, shareFatPct: 0, shareLucroPct: 0, shareUnidPct: 0 });
        const row = map.get(key);
        row.bruto += bruto;
        row.liquido += liquido;
        row.lucro += lucro;
        row.unidades += unidades;
    };

    active.forEach(v => {
        const itens = Array.isArray(v.itens) ? v.itens : [];
        if (itens.length === 0) return;
        const sumSub = itens.reduce((acc, it) => acc + Math.max(0, Number(it.subtotal_venda) || 0), 0);
        const saleBruto = Math.max(0, Number(v.valor_bruto ?? v.valor_total ?? 0) || 0);
        const saleLiq = Math.max(0, Number(v.valor_total || 0));
        const saleLucro = Number(v.lucro_liquido || 0);

        itens.forEach(it => {
            const sub = Math.max(0, Number(it.subtotal_venda) || 0);
            const ratio = sumSub > 0 ? (sub / sumSub) : (1 / itens.length);
            const itemBruto = sumSub > 0 ? sub : saleBruto * ratio;
            const itemLiq = saleLiq * ratio;
            const itemLucro = saleLucro * ratio;
            const itemCmv = Math.max(0, Number(it.subtotal_cmv) || 0);
            const qty = Math.max(0, Number(it.quantidade) || 0);
            const isKit = it.tipo === 'kit';
            const fKey = isKit ? 'kits' : 'avulsos';

            [fronts[fKey], fronts.geral].forEach(b => {
                b.bruto += itemBruto;
                b.liquido += itemLiq;
                b.desconto += Math.max(0, itemBruto - itemLiq);
                b.cmv += itemCmv;
                b.lucro += itemLucro;
                b.unidades += qty;
            });

            if (!isKit) {
                const catItem = (appState.itens || []).find(i => i.id === it.ref_id) || (appState.itens || []).find(i => i.nome === it.nome);
                const catName = catItem?.categoria || 'Outros Produtos';
                addCatEntry('avulsos', catName, { bruto: itemBruto, liquido: itemLiq, lucro: itemLucro, unidades: qty });
                addCatEntry('geral', catName, { bruto: itemBruto, liquido: itemLiq, lucro: itemLucro, unidades: qty });
                return;
            }

            const kit = (appState.kits || []).find(k => k.id === it.ref_id);
            const snaps = Array.isArray(kit?.itens_snapshot) ? kit.itens_snapshot : [];
            const commParts = snaps.map(snap => {
                const ref = _resolveCatalogItemForSnap(snap);
                const cat = ref?.categoria || 'Outro';
                const isOp = typeof isOperationalCategory === 'function' ? isOperationalCategory(cat) : ['Embalagem', 'Brinde', 'Etiqueta', 'Outro'].includes(cat);
                if (isOp) return null;
                const sQty = Math.max(0, Number(snap.quantidade) || 0);
                const unitWeight = (ref && Number(ref.preco_venda) > 0) ? Number(ref.preco_venda) : Math.max(0.01, Number(snap.custo_unitario_snapshot) || Number(ref?.custo) || 0.01);
                return { cat, unidades: sQty * qty, weight: Math.max(0.01, sQty * unitWeight) };
            }).filter(Boolean);

            if (commParts.length === 0) {
                const fbCat = kit?.categoria || 'Kits Temáticos';
                addCatEntry('kits', fbCat, { bruto: itemBruto, liquido: itemLiq, lucro: itemLucro, unidades: qty });
                addCatEntry('geral', fbCat, { bruto: itemBruto, liquido: itemLiq, lucro: itemLucro, unidades: qty });
                return;
            }

            const totalW = commParts.reduce((a, p) => a + p.weight, 0);
            commParts.forEach(p => {
                const wRatio = totalW > 0 ? (p.weight / totalW) : (1 / commParts.length);
                const part = { bruto: itemBruto * wRatio, liquido: itemLiq * wRatio, lucro: itemLucro * wRatio, unidades: p.unidades };
                addCatEntry('kits', p.cat, part);
                addCatEntry('geral', p.cat, part);
            });
        });
    });

    ['kits', 'avulsos', 'geral'].forEach(k => {
        const b = fronts[k];
        b.bruto = Number(b.bruto.toFixed(2));
        b.liquido = Number(b.liquido.toFixed(2));
        b.desconto = Number(b.desconto.toFixed(2));
        b.cmv = Number(b.cmv.toFixed(2));
        b.lucro = Number(b.lucro.toFixed(2));
        b.unidades = Number(b.unidades.toFixed(2));
        b.margemReal = b.liquido > 0 ? Number(((b.lucro / b.liquido) * 100).toFixed(1)) : 0;
        b.shareReceitaPct = fronts.geral.liquido > 0 ? Number(((b.liquido / fronts.geral.liquido) * 100).toFixed(1)) : 0;
        b.shareLucroPct = fronts.geral.lucro > 0 ? Number(((Math.max(0, b.lucro) / Math.max(0.01, fronts.geral.lucro)) * 100).toFixed(1)) : 0;
    });

    const finalizeScope = (map) => {
        const arr = Array.from(map.values());
        const totFat = arr.reduce((a, r) => a + r.liquido, 0);
        const totLuc = arr.reduce((a, r) => a + Math.max(0, r.lucro), 0);
        const totUn = arr.reduce((a, r) => a + r.unidades, 0);
        return arr.map(r => ({
            ...r,
            bruto: Number(r.bruto.toFixed(2)),
            liquido: Number(r.liquido.toFixed(2)),
            lucro: Number(r.lucro.toFixed(2)),
            unidades: Number(r.unidades.toFixed(2)),
            margemReal: r.liquido > 0 ? Number(((r.lucro / r.liquido) * 100).toFixed(1)) : 0,
            shareFatPct: totFat > 0 ? Number(((r.liquido / totFat) * 100).toFixed(1)) : 0,
            shareLucroPct: totLuc > 0 ? Number(((Math.max(0, r.lucro) / totLuc) * 100).toFixed(1)) : 0,
            shareUnidPct: totUn > 0 ? Number(((r.unidades / totUn) * 100).toFixed(1)) : 0
        }));
    };

    return {
        fronts,
        categoriesByScope: { geral: finalizeScope(catMaps.geral), avulsos: finalizeScope(catMaps.avulsos), kits: finalizeScope(catMaps.kits) }
    };
}

function renderDonutCategoryChartSVG(rows = [], metric = 'faturamento') {
    const getVal = (r) => metric === 'unidades' ? r.unidades : (metric === 'lucro' ? Math.max(0, r.lucro) : r.liquido);
    const total = rows.reduce((a, r) => a + getVal(r), 0);
    const radius = 64, circ = 2 * Math.PI * radius;
    let offset = 0;

    const arcsHtml = total <= 0
        ? `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="currentColor" stroke-opacity="0.12" stroke-width="22"></circle>`
        : rows.map(r => {
            const val = getVal(r);
            if (val <= 0) return '';
            const seg = (val / total) * circ;
            const arc = `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="${escapeHtml(r.cor)}" stroke-width="22" stroke-dasharray="${seg.toFixed(2)} ${(circ - seg).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 90 90)" class="cursor-pointer hover:opacity-80 transition" onclick="openPortfolioFilteredByCategory('${escapeHtml(r.categoria).replace(/&#039;/g, "\\'")}')"><title>${escapeHtml(r.categoria)}: ${metric === 'unidades' ? formatQty(val) + ' un' : formatCurrency(val)}</title></circle>`;
            offset += seg;
            return arc;
        }).join('');

    const centerVal = metric === 'unidades' ? `${formatQty(total)} un` : formatCurrency(total);
    const centerLbl = metric === 'unidades' ? 'Unidades' : (metric === 'lucro' ? 'Lucro Total' : 'Faturado');
    return `
        <svg viewBox="0 0 180 180" class="w-40 h-40 shrink-0 mx-auto text-slate-400" role="img" aria-label="Gráfico de categorias mais compradas">
            ${arcsHtml}
            <text x="90" y="84" text-anchor="middle" class="fill-slate-400 text-[10px] font-semibold uppercase">${centerLbl}</text>
            <text x="90" y="102" text-anchor="middle" class="fill-slate-900 dark:fill-white text-[13px] font-bold">${escapeHtml(centerVal)}</text>
        </svg>`;
}

function renderKitsVsAvulsosChartSVG(fronts) {
    const k = fronts.kits, a = fronts.avulsos;
    const maxVal = Math.max(1, k.bruto, a.bruto, k.liquido, a.liquido, k.lucro, a.lucro);
    const groups = [
        { label: 'Bruto', vKit: k.bruto, vAv: a.bruto },
        { label: 'Líquido', vKit: k.liquido, vAv: a.liquido },
        { label: 'Lucro', vKit: Math.max(0, k.lucro), vAv: Math.max(0, a.lucro) }
    ];
    const barsHtml = groups.map((g, idx) => {
        const x0 = 24 + idx * 96;
        const hKit = Math.max(3, Math.round((g.vKit / maxVal) * 86));
        const hAv = Math.max(3, Math.round((g.vAv / maxVal) * 86));
        return `
            <g>
                <rect x="${x0}" y="${102 - hKit}" width="26" height="${hKit}" rx="5" fill="#d946ef"><title>Kits (${g.label}): ${formatCurrency(g.vKit)}</title></rect>
                <rect x="${x0 + 32}" y="${102 - hAv}" width="26" height="${hAv}" rx="5" fill="#ec4899"><title>Avulsos (${g.label}): ${formatCurrency(g.vAv)}</title></rect>
                <text x="${x0 + 29}" y="118" text-anchor="middle" class="fill-slate-400 text-[10px] font-semibold">${g.label}</text>
            </g>`;
    }).join('');
    return `
        <svg viewBox="0 0 320 128" class="w-full h-32" role="img" aria-label="Gráfico comparativo Kits versus Avulsos">
            <line x1="12" y1="102" x2="308" y2="102" stroke="currentColor" stroke-opacity="0.15" stroke-width="1"></line>
            ${barsHtml}
        </svg>`;
}

function renderDashboardAnalyticsSection(vendasPeriodo = []) {
    const data = computeSalesAnalyticsBreakdown(vendasPeriodo);
    const f = data.fronts;
    const rawRows = [...(data.categoriesByScope[dashboardMixScope] || [])];
    const valFn = (r) => dashboardCategoryMetric === 'unidades' ? r.unidades : (dashboardCategoryMetric === 'lucro' ? r.lucro : r.liquido);
    const shareFn = (r) => dashboardCategoryMetric === 'unidades' ? r.shareUnidPct : (dashboardCategoryMetric === 'lucro' ? r.shareLucroPct : r.shareFatPct);
    const rows = rawRows.sort((a, b) => valFn(b) - valFn(a));

    const scopePill = (key, lbl) => `<button type="button" onclick="setDashboardMixScope('${key}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${dashboardMixScope === key ? 'bg-lotus-accent text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}">${lbl}</button>`;
    const metricPill = (key, lbl) => `<button type="button" onclick="setDashboardCategoryMetric('${key}')" class="btn-press px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${dashboardCategoryMetric === key ? 'bg-lotus-soft text-lotus-accent border border-lotus-accent/40' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}">${lbl}</button>`;

    const catListHtml = rows.length === 0
        ? `<p class="text-xs text-slate-400 py-8 text-center">Sem vendas de itens para o filtro selecionado.</p>`
        : rows.slice(0, 6).map(r => {
            const pct = shareFn(r);
            const mainVal = dashboardCategoryMetric === 'unidades' ? `${formatQty(r.unidades)} un` : formatCurrency(valFn(r));
            return `
                <button type="button" onclick="openPortfolioFilteredByCategory('${escapeHtml(r.categoria).replace(/&#039;/g, "\\'")}')" class="w-full text-left space-y-1 group">
                    <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="flex items-center gap-1.5 min-w-0 font-semibold group-hover:text-lotus-accent transition"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${escapeHtml(r.cor)}"></span><span class="truncate">${escapeHtml(r.categoria)}</span></span>
                        <span class="shrink-0 whitespace-nowrap"><strong>${mainVal}</strong> <span class="text-[11px] text-slate-400">(${pct}% • Mg ${formatPercent(r.margemReal)})</span></span>
                    </div>
                    <div class="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full" style="width:${Math.max(4, Math.round(pct))}%;background:${escapeHtml(r.cor)}"></div></div>
                </button>`;
        }).join('');

    const kitShare = f.kits.shareReceitaPct;
    const avShare = f.avulsos.shareReceitaPct;
    return `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="pie-chart" class="w-4 h-4 text-lotus-accent"></i> Categorias Mais Compradas</h3>
                        <span class="text-[11px] text-slate-400">Produtos comerciais (inclui explosão dos kits, sem embalagens)</span>
                    </div>
                    <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">${scopePill('geral', 'Geral')}${scopePill('avulsos', 'Avulsos')}${scopePill('kits', 'Kits')}</div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">${metricPill('faturamento', 'Faturamento (R$)')}${metricPill('lucro', 'Lucro Líquido')}${metricPill('unidades', 'Unidades')}</div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div class="sm:col-span-5">${rows.length > 0 ? renderDonutCategoryChartSVG(rows.slice(0, 6), dashboardCategoryMetric) : ''}</div>
                    <div class="sm:col-span-7 space-y-2.5">${catListHtml}</div>
                </div>
            </div>
            <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="bar-chart-3" class="w-4 h-4 text-emerald-500"></i> De onde vem o dinheiro? (Avulsos vs. Kits)</h3>
                            <span class="text-[11px] text-slate-400">Força de venda, lucro líquido e margem real ponderada</span>
                        </div>
                        <div class="flex items-center gap-3 text-[11px] font-semibold">
                            <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#d946ef]"></span>Kits (${kitShare}%)</span>
                            <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#ec4899]"></span>Avulsos (${avShare}%)</span>
                        </div>
                    </div>
                    <div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex"><div class="h-full bg-[#d946ef]" style="width:${kitShare}%"></div><div class="h-full bg-[#ec4899]" style="width:${avShare}%"></div></div>
                    ${renderKitsVsAvulsosChartSVG(f)}
                </div>
                <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block font-semibold">Kits (${f.kits.shareLucroPct}% lucro)</span><strong class="block text-sm font-bold text-[#d946ef]">${formatCurrency(f.kits.liquido)}</strong><span class="text-[10px] text-slate-400 block">Lucro ${formatCurrency(f.kits.lucro)} • ${formatPercent(f.kits.margemReal)}</span></div>
                    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block font-semibold">Avulsos (${f.avulsos.shareLucroPct}% lucro)</span><strong class="block text-sm font-bold text-[#ec4899]">${formatCurrency(f.avulsos.liquido)}</strong><span class="text-[10px] text-slate-400 block">Lucro ${formatCurrency(f.avulsos.lucro)} • ${formatPercent(f.avulsos.margemReal)}</span></div>
                    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"><span class="text-[10px] uppercase text-slate-400 block font-semibold">Geral (Bruto ${formatCurrency(f.geral.bruto)})</span><strong class="block text-sm font-bold text-emerald-500">${formatCurrency(f.geral.liquido)}</strong><span class="text-[10px] text-slate-400 block">Lucro ${formatCurrency(f.geral.lucro)} • ${formatPercent(f.geral.margemReal)}</span></div>
                </div>
            </div>
        </div>`;
}
