/**
 * ============================================================================
 * Sistema Lótus - Controlador da Calculadora de Bancada (2 Camadas)
 * Modo Simples + Chave Avançado, Carga de Kits/Avulsos, Round-Trip & DRE
 * ============================================================================
 */

var calcMode = 'A'; // 'A' = Descobrir Margem | 'B' = Formar Preço
var calcTargetType = 'margem'; // 'margem' | 'lucro' | 'markup'
var calcComissaoType = 'percentual';
var lastCalculatedSuggestedPrice = 45.00;
var calcViewTier = 'simples'; // 'simples' | 'avancado'
var calcCustoExtraOpen = false;
var calcTaxaFixa = 0;
var calcLoadedContext = null;

function setCalcTaxaFixa(val) { calcTaxaFixa = Math.max(0, Number(val) || 0); }

function _calcEl(id) { return typeof document !== 'undefined' ? document.getElementById(id) : null; }
function _setCalcTxt(id, val) { const el = _calcEl(id); if (el) el.textContent = val; }

function getCalcExtraCostValue() {
    if (!calcCustoExtraOpen) return 0;
    return Math.max(0, Number(_calcEl('calc-custo-extra')?.value) || 0);
}

function toggleCalcExtraCost(forceState = null) {
    calcCustoExtraOpen = typeof forceState === 'boolean' ? forceState : !calcCustoExtraOpen;
    const wrap = _calcEl('calc-extra-cost-wrap');
    const btn = _calcEl('btn-calc-toggle-extra');
    if (wrap) wrap.classList.toggle('hidden', !calcCustoExtraOpen);
    if (btn) {
        btn.innerHTML = calcCustoExtraOpen
            ? `<i data-lucide="minus-circle" class="w-3.5 h-3.5 text-lotus-accent"></i> Ocultar embalagem / custo extra`
            : `<i data-lucide="plus-circle" class="w-3.5 h-3.5 text-lotus-accent"></i> + Embalagem / custo extra`;
        if (window.lucide) window.lucide.createIcons();
    }
    runQuickCalc();
}

function setCalcViewTier(tier) {
    calcViewTier = tier === 'avancado' ? 'avancado' : 'simples';
    if (typeof setLotusUiPref === 'function') setLotusUiPref('calc_view_tier', calcViewTier);
    const activeCls = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
    const idleCls = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    const bS = _calcEl('btn-calc-tier-simples'), bA = _calcEl('btn-calc-tier-avancado'), adv = _calcEl('calc-advanced-tools');
    if (bS) bS.className = calcViewTier === 'simples' ? activeCls : idleCls;
    if (bA) bA.className = calcViewTier === 'avancado' ? activeCls : idleCls;
    if (adv) adv.classList.toggle('hidden', calcViewTier !== 'avancado');
    if (calcViewTier === 'avancado') runQuickCalc();
}

function populateCalcContextSelector() {
    const sel = _calcEl('calc-load-entity');
    if (!sel) return;
    const kits = [...(appState.kits || [])].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    const avulsos = [...(appState.itens || [])].filter(i => Boolean(i.vendavel_avulso)).sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    const kitsHtml = kits.length ? `<optgroup label="Kits Comerciais">${kits.map(k => `<option value="kit:${escapeHtml(k.id)}">[Kit] ${escapeHtml(k.nome)} (${formatCurrency(k.preco_venda || 0)})</option>`).join('')}</optgroup>` : '';
    const avulsosHtml = avulsos.length ? `<optgroup label="Produtos Avulsos">${avulsos.map(i => `<option value="avulso:${escapeHtml(i.id)}">[Avulso] ${escapeHtml(i.nome)} (${formatCurrency(i.preco_venda || 0)})</option>`).join('')}</optgroup>` : '';
    sel.innerHTML = `<option value="">Simulação livre (manual)</option>${kitsHtml}${avulsosHtml}`;
    if (calcLoadedContext && sel.options) {
        const expected = `${calcLoadedContext.tipo === 'kit' ? 'kit' : 'avulso'}:${calcLoadedContext.id}`;
        if (Array.from(sel.options).some(o => o.value === expected)) sel.value = expected;
    }
}

function _renderCalcContextUI() {
    const banner = _calcEl('calc-context-banner'), actionsEl = _calcEl('calc-primary-actions'), cmpEl = _calcEl('calc-compare-strip');
    if (!calcLoadedContext) {
        if (banner) { banner.classList.add('hidden'); banner.innerHTML = ''; }
        if (cmpEl) cmpEl.classList.add('hidden');
        if (actionsEl) {
            actionsEl.innerHTML = `<button type="button" onclick="saveSimulatedAsInsumo()" class="lotus-btn-secondary"><i data-lucide="plus-circle" class="w-4 h-4 text-lotus-accent"></i> Salvar como Produto/Insumo</button><button type="button" onclick="createKitFromQuickCalc()" class="lotus-btn-primary"><i data-lucide="boxes" class="w-4 h-4"></i> Criar Kit com este Preço</button>`;
        }
        if (window.lucide) window.lucide.createIcons();
        return;
    }
    const ctx = calcLoadedContext;
    const tipoLabel = ctx.tipo === 'kit' ? 'Kit Comercial' : (ctx.tipo === 'avulso' ? 'Produto Avulso' : 'Insumo');
    const warnHtml = ctx.outdated ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0">Custo defasado</span>` : '';
    if (banner) {
        banner.classList.remove('hidden');
        banner.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-lotus-soft border text-xs"><div class="flex flex-wrap items-center gap-2 min-w-0"><span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-white/80 dark:bg-slate-900/80 text-lotus-accent whitespace-nowrap shrink-0">${tipoLabel}</span><strong class="truncate text-slate-900 dark:text-white">${escapeHtml(ctx.nome)}</strong><span class="text-[11px] text-slate-500 dark:text-slate-300 whitespace-nowrap">• ${escapeHtml(ctx.estoqueLabel)}</span>${warnHtml}</div><button type="button" onclick="clearCalcLoadedContext(true)" class="lotus-btn-ghost px-2 py-1 text-[11px]"><i data-lucide="x" class="w-3.5 h-3.5"></i> Desvincular</button></div>`;
    }
    if (actionsEl) {
        const targetLabel = ctx.tipo === 'kit' ? 'Aplicar preço no Kit' : 'Aplicar preço no Produto';
        actionsEl.innerHTML = `<button type="button" onclick="createKitFromQuickCalc()" class="lotus-btn-secondary"><i data-lucide="boxes" class="w-4 h-4 text-lotus-accent"></i> Criar Kit</button><button type="button" onclick="applySimulatedPriceToLoadedEntity()" class="lotus-btn-primary"><i data-lucide="check" class="w-4 h-4"></i> ${targetLabel}</button>`;
    }
    if (window.lucide) window.lucide.createIcons();
}

function clearCalcLoadedContext(runRefresh = false) {
    calcLoadedContext = null;
    const sel = _calcEl('calc-load-entity');
    if (sel) sel.value = '';
    _renderCalcContextUI();
    if (runRefresh) runQuickCalc();
}

function loadEntityIntoQuickCalc(encodedRef) {
    if (!encodedRef || !encodedRef.includes(':')) { clearCalcLoadedContext(true); return null; }
    const [rawTipo, id] = encodedRef.split(':');
    const elCusto = _calcEl('calc-custo'), elExtra = _calcEl('calc-custo-extra'), elPreco = _calcEl('calc-preco'), elCom = _calcEl('calc-comissao');

    if (rawTipo === 'kit') {
        const kit = (appState.kits || []).find(k => k.id === id);
        if (!kit) return null;
        const custoBase = typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(kit.itens_snapshot) : Number(kit.custo_total_gravado || 0);
        const custoExtra = Math.max(0, Number(kit.custo_extra || 0));
        const pv = Math.max(0, Number(kit.preco_venda || 0));
        const cap = typeof getKitProductionCapacity === 'function' ? getKitProductionCapacity(kit) : { maxKits: 0 };
        const div = typeof checkKitSnapshotDivergence === 'function' ? checkKitSnapshotDivergence(kit) : { isOutdated: false };
        calcLoadedContext = { tipo: 'kit', id: kit.id, nome: kit.nome, categoria: kit.categoria || 'Kits Temáticos', custoBase, custoExtra, precoVenda: pv, tipoComissao: kit.tipo_comissao || 'percentual', valorComissao: Number(kit.valor_comissao || 0), estoqueLabel: `Prontos: ${kit.estoque_pronto || 0} un • Cap: ${cap.maxKits} un`, outdated: Boolean(div.isOutdated) };
        if (elCusto) elCusto.value = custoBase.toFixed(2);
        if (elExtra) elExtra.value = custoExtra.toFixed(2);
        calcCustoExtraOpen = custoExtra > 0;
        const wrap = _calcEl('calc-extra-cost-wrap');
        if (wrap) wrap.classList.toggle('hidden', !calcCustoExtraOpen);
        if (elPreco) elPreco.value = pv > 0 ? pv.toFixed(2) : '0.00';
        if (elCom) elCom.value = String(Number(kit.valor_comissao || 0));
        calcTaxaFixa = 0;
        setCalcComissaoType(kit.tipo_comissao || 'percentual');
        setCalcMode(pv > 0 ? 'A' : 'B', { skipTransfer: true });
    } else {
        const item = (appState.itens || []).find(i => i.id === id);
        if (!item) return null;
        const custoBase = Math.max(0, Number(item.custo || 0)), pv = Math.max(0, Number(item.preco_venda || 0)), unit = item.unidade || 'un';
        calcLoadedContext = { tipo: item.vendavel_avulso ? 'avulso' : 'insumo', id: item.id, nome: item.nome, categoria: item.categoria || 'Produto', custoBase, custoExtra: 0, precoVenda: pv, tipoComissao: item.tipo_comissao || 'percentual', valorComissao: Number(item.valor_comissao || 0), estoqueLabel: `Estoque: ${formatQty(item.estoque_atual, unit)} ${unit}`, outdated: false };
        if (elCusto) elCusto.value = custoBase.toFixed(2);
        if (elExtra) elExtra.value = '0.00';
        calcCustoExtraOpen = false;
        const wrap = _calcEl('calc-extra-cost-wrap');
        if (wrap) wrap.classList.add('hidden');
        if (elPreco) elPreco.value = pv > 0 ? pv.toFixed(2) : '0.00';
        if (elCom) elCom.value = String(Number(item.valor_comissao || 0));
        calcTaxaFixa = 0;
        setCalcComissaoType(item.tipo_comissao || 'percentual');
        setCalcMode(pv > 0 ? 'A' : 'B', { skipTransfer: true });
    }

    const sel = _calcEl('calc-load-entity');
    if (sel) sel.value = `${rawTipo === 'kit' ? 'kit' : 'avulso'}:${id}`;
    _renderCalcContextUI();
    runQuickCalc();
    return calcLoadedContext;
}

function loadItemIntoQuickCalc(itemId) {
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) return;
    if (typeof switchTab === 'function') switchTab('calc');
    loadEntityIntoQuickCalc(`avulso:${item.id}`);
    if (typeof showToast === 'function') {
        const pv = Number(item.preco_venda || 0);
        showToast(pv > 0 ? `"${item.nome}" carregado na Calculadora!` : `"${item.nome}" sem preço definido — modo Formar Preço ativado.`, 'info');
    }
}

function loadKitIntoQuickCalc(kitId) {
    const kit = (appState.kits || []).find(k => k.id === kitId);
    if (!kit) return;
    if (typeof switchTab === 'function') switchTab('calc');
    loadEntityIntoQuickCalc(`kit:${kit.id}`);
    if (typeof showToast === 'function') showToast(`Kit "${kit.nome}" carregado na Calculadora!`, 'info');
}

function _applyEntityPriceWithUndo(list, refPrefix, entityId, updateFn, roundedPrice) {
    const idx = (list || []).findIndex(e => e.id === entityId);
    if (idx < 0) return;
    const snapshotBefore = JSON.parse(JSON.stringify(list[idx]));
    updateFn(list[idx]);
    saveState(true);
    loadEntityIntoQuickCalc(`${refPrefix}:${snapshotBefore.id}`);
    if (typeof showToast === 'function') {
        showToast(`Preço de "${snapshotBefore.nome}" atualizado para ${formatCurrency(roundedPrice)}!`, 'success', {
            onUndo: () => {
                const pos = (list || []).findIndex(e => e.id === snapshotBefore.id);
                if (pos > -1) Object.assign(list[pos], snapshotBefore);
                saveState(true);
                loadEntityIntoQuickCalc(`${refPrefix}:${snapshotBefore.id}`);
                showToast(`Alteração desfeita em "${snapshotBefore.nome}".`, 'info');
            }
        });
    }
}

function applySimulatedPriceToLoadedEntity() {
    if (!calcLoadedContext) return;
    const elPreco = _calcEl('calc-preco'), elCom = _calcEl('calc-comissao');
    const newPrice = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    if (newPrice <= 0) return showToast('Informe um preço simulado maior que R$ 0,00 para aplicar.', 'error');
    const roundedPrice = Number(newPrice.toFixed(2)), comVal = Math.max(0, Number(elCom ? elCom.value : 0) || 0), extraVal = getCalcExtraCostValue();

    if (calcLoadedContext.tipo === 'kit') {
        _applyEntityPriceWithUndo(appState.kits, 'kit', calcLoadedContext.id, (kit) => {
            kit.preco_venda = roundedPrice;
            kit.tipo_comissao = calcComissaoType;
            kit.valor_comissao = comVal;
            if (calcCustoExtraOpen) {
                kit.custo_extra = extraVal;
                kit.custo_total_gravado = computeKitItemsCMV(kit.itens_snapshot) + extraVal;
            }
        }, roundedPrice);
    } else {
        _applyEntityPriceWithUndo(appState.itens, 'avulso', calcLoadedContext.id, (item) => {
            item.preco_venda = roundedPrice;
            item.vendavel_avulso = true;
            item.tipo_comissao = calcComissaoType;
            item.valor_comissao = comVal;
        }, roundedPrice);
    }
}

function initCalcCockpitUI() {
    const savedTier = typeof getLotusUiPref === 'function' ? getLotusUiPref('calc_view_tier', 'simples') : 'simples';
    setCalcViewTier(savedTier);
    if (calcLoadedContext) {
        const exists = calcLoadedContext.tipo === 'kit'
            ? (appState.kits || []).some(k => k.id === calcLoadedContext.id)
            : (appState.itens || []).some(i => i.id === calcLoadedContext.id);
        if (!exists) calcLoadedContext = null;
    }
    populateCalcContextSelector();
    _renderCalcContextUI();
}

function setCalcMode(mode, opts = {}) {
    const prevMode = calcMode;
    calcMode = mode === 'B' ? 'B' : 'A';
    const btnA = _calcEl('btn-calc-mode-a'), btnB = _calcEl('btn-calc-mode-b');
    const wrapPreco = _calcEl('calc-field-preco-wrapper');
    const wrapMargem = _calcEl('calc-field-margem-wrapper') || _calcEl('calc-field-alvo-wrapper');
    const resultLabel = _calcEl('calc-main-result-label') || _calcEl('calc-kpi-margem-title');
    const roundWrap = _calcEl('calc-psychological-round-wrap');

    if (!opts.skipTransfer && prevMode === 'B' && calcMode === 'A' && lastCalculatedSuggestedPrice > 0) {
        const elPreco = _calcEl('calc-preco');
        if (elPreco) elPreco.value = lastCalculatedSuggestedPrice.toFixed(2);
    }
    const onCls = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
    const offCls = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    if (btnA) btnA.className = calcMode === 'A' ? onCls : offCls;
    if (btnB) btnB.className = calcMode === 'B' ? onCls : offCls;
    if (wrapPreco) wrapPreco.classList.toggle('hidden', calcMode !== 'A');
    if (wrapMargem) wrapMargem.classList.toggle('hidden', calcMode !== 'B');
    if (roundWrap) roundWrap.classList.toggle('hidden', calcMode !== 'B');
    if (resultLabel) resultLabel.textContent = calcMode === 'A' ? 'Margem Líquida Real' : 'Preço de Venda Sugerido';
    runQuickCalc();
}

function setCalcTargetType(type) {
    const prevType = calcTargetType;
    calcTargetType = ['margem', 'lucro', 'markup'].includes(type) ? type : 'margem';
    const activeCls = 'px-2 py-0.5 text-[11px] font-bold rounded bg-lotus-accent text-white btn-press';
    const idleCls = 'px-2 py-0.5 text-[11px] font-medium text-slate-400 rounded btn-press';
    ['margem', 'lucro', 'markup'].forEach(key => {
        const btn = _calcEl(`btn-calc-target-${key}`), pBox = _calcEl(`calc-presets-${key}`);
        if (btn) btn.className = key === calcTargetType ? activeCls : idleCls;
        if (pBox) pBox.classList.toggle('hidden', key !== calcTargetType);
    });
    _setCalcTxt('calc-alvo-label', calcTargetType === 'lucro' ? 'Lucro Líquido Alvo (R$)' : (calcTargetType === 'markup' ? 'Markup Multiplicador (x)' : 'Margem Alvo (%)'));
    _setCalcTxt('calc-alvo-unit', calcTargetType === 'lucro' ? 'R$' : (calcTargetType === 'markup' ? 'x' : '%'));
    const inp = _calcEl('calc-margem-alvo');
    if (inp && prevType !== calcTargetType) inp.value = calcTargetType === 'lucro' ? '20.00' : (calcTargetType === 'markup' ? '2.5' : '50.0');
    runQuickCalc();
}

function setCalcComissaoType(type) {
    const isPct = type === 'percent' || type === 'percentual';
    calcComissaoType = isPct ? 'percentual' : 'fixo';
    const pctBtn = _calcEl('calc-com-pct-btn') || _calcEl('btn-calc-com-pct');
    const fixBtn = _calcEl('calc-com-fix-btn') || _calcEl('btn-calc-com-fix');
    const suffix = _calcEl('calc-comissao-suffix') || _calcEl('calc-comissao-unit-label');
    if (pctBtn) pctBtn.className = isPct ? 'px-2.5 py-1 text-xs font-bold rounded bg-lotus-accent text-white btn-press' : 'px-2.5 py-1 text-xs font-medium text-slate-400 rounded btn-press';
    if (fixBtn) fixBtn.className = !isPct ? 'px-2.5 py-1 text-xs font-bold rounded bg-lotus-accent text-white btn-press' : 'px-2.5 py-1 text-xs font-medium text-slate-400 rounded btn-press';
    if (suffix) suffix.textContent = isPct ? '%' : 'R$';
    runQuickCalc();
}

function setCalcAlvoPreset(val) {
    const input = _calcEl('calc-margem-alvo');
    if (!input) return;
    input.value = calcTargetType === 'lucro' ? Number(val).toFixed(2) : Number(val).toFixed(1);
    runQuickCalc();
}
function setQuickCalcMargemPreset(pct) { return setCalcAlvoPreset(pct); }
function setCalcMargemPreset(pct) { return setCalcAlvoPreset(pct); }

function applyPsychologicalPriceInCalc(ending) {
    const elPreco = _calcEl('calc-preco');
    const basePrice = calcMode === 'B' ? lastCalculatedSuggestedPrice : (Number(elPreco ? elPreco.value : 0) || 0);
    if (basePrice <= 0) return;
    const rounded = roundPsychologicalPrice(basePrice, ending);
    if (elPreco) elPreco.value = rounded.toFixed(2);
    lastCalculatedSuggestedPrice = rounded;
    if (calcMode === 'B') setCalcMode('A', { skipTransfer: true });
    else runQuickCalc();
    if (typeof showToast === 'function') showToast(`Preço ajustado para ${formatCurrency(rounded)}!`, 'info');
}

function useDefaultTaxInCalc() {
    const input = _calcEl('calc-imposto');
    if (input) {
        input.value = appState.config.aliquota_imposto;
        runQuickCalc();
        if (typeof showToast === 'function') showToast('Alíquota padrão aplicada à simulação.', 'info');
    }
}
function useDefaultTaxRate() { return useDefaultTaxInCalc(); }

function resetQuickCalc() {
    clearCalcLoadedContext(false);
    calcCustoExtraOpen = false;
    const extraWrap = _calcEl('calc-extra-cost-wrap');
    if (extraWrap) extraWrap.classList.add('hidden');
    if (_calcEl('calc-custo')) _calcEl('calc-custo').value = '15.00';
    if (_calcEl('calc-custo-extra')) _calcEl('calc-custo-extra').value = '0.00';
    if (_calcEl('calc-preco')) _calcEl('calc-preco').value = '45.00';
    if (_calcEl('calc-margem-alvo')) _calcEl('calc-margem-alvo').value = '50.0';
    if (_calcEl('calc-imposto')) _calcEl('calc-imposto').value = appState.config.aliquota_imposto;
    if (_calcEl('calc-comissao')) _calcEl('calc-comissao').value = '5.0';
    calcTaxaFixa = 0;
    calcTargetType = 'margem';
    setCalcTargetType('margem');
    setCalcComissaoType('percentual');
    setCalcMode('A', { skipTransfer: true });
}

function _updateCalcDreAndCompare(m, be, totalDeducoes) {
    const pvSafe = m.pv > 0 ? m.pv : 0;
    const pctStr = (val) => pvSafe > 0 ? ` (${((val / pvSafe) * 100).toFixed(0)}%)` : '';
    _setCalcTxt('calc-dre-pv', formatCurrency(m.pv));
    _setCalcTxt('calc-dre-cmv', `- ${formatCurrency(m.cmvInsumos)}${pctStr(m.cmvInsumos)}`);
    if (_calcEl('calc-dre-extra-row')) _calcEl('calc-dre-extra-row').classList.toggle('hidden', !(m.custoExtra > 0));
    _setCalcTxt('calc-dre-extra', `- ${formatCurrency(m.custoExtra)}`);
    _setCalcTxt('calc-dre-imp', `- ${formatCurrency(m.impostoReais)}${pctStr(m.impostoReais)}`);
    _setCalcTxt('calc-dre-com', `- ${formatCurrency(m.comissaoReais)}${pctStr(m.comissaoReais)}`);
    const dreLucro = _calcEl('calc-dre-lucro');
    if (dreLucro) {
        dreLucro.textContent = `${formatCurrency(m.lucro)} (${formatPercent(m.margem)})`;
        dreLucro.className = `font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    _setCalcTxt('calc-dre-breakeven', be.feasible ? `Ponto de equilíbrio (lucro zero): ${formatCurrency(be.breakEvenPrice)}` : 'Ponto de equilíbrio inviável com essas taxas');

    const cmpEl = _calcEl('calc-compare-strip');
    if (cmpEl && calcLoadedContext) {
        const cur = calculateKitMetrics({ precoVenda: calcLoadedContext.precoVenda, cmvInsumos: calcLoadedContext.custoBase, custoExtra: calcLoadedContext.custoExtra, tipoComissao: calcLoadedContext.tipoComissao, valorComissao: calcLoadedContext.valorComissao });
        const dPv = m.pv - cur.pv, dLuc = m.lucro - cur.lucro, dMarg = m.margem - cur.margem;
        cmpEl.classList.remove('hidden');
        cmpEl.innerHTML = `<span class="text-slate-400">Atual (${formatCurrency(cur.pv)}) &rarr; Simulado:</span><strong class="${dPv >= 0 ? 'text-slate-700 dark:text-slate-200' : 'text-amber-500'}">${dPv >= 0 ? '+' : ''}${formatCurrency(dPv)}</strong><span class="font-semibold ${dLuc >= 0 ? 'text-emerald-500' : 'text-rose-500'}">Lucro ${dLuc >= 0 ? '+' : ''}${formatCurrency(dLuc)} (${dMarg >= 0 ? '+' : ''}${dMarg.toFixed(1)} p.p.)</span>`;
    } else if (cmpEl) cmpEl.classList.add('hidden');

    const cmvPct = pvSafe > 0 ? Math.min(100, (m.cmv / pvSafe) * 100) : 0;
    const impPctBar = pvSafe > 0 ? Math.min(Math.max(0, 100 - cmvPct), (m.impostoReais / pvSafe) * 100) : 0;
    const comPctBar = pvSafe > 0 ? Math.min(Math.max(0, 100 - cmvPct - impPctBar), (m.comissaoReais / pvSafe) * 100) : 0;
    const lucPctBar = pvSafe > 0 && m.lucro > 0 ? Math.max(0, 100 - cmvPct - impPctBar - comPctBar) : 0;
    [['calc-comp-cmv', cmvPct], ['calc-comp-imp', impPctBar], ['calc-comp-com', comPctBar], ['calc-comp-lucro', lucPctBar]].forEach(([id, p]) => { const el = _calcEl(id); if (el) el.style.width = `${p.toFixed(1)}%`; });
    _setCalcTxt('calc-comp-legend', `CMV ${cmvPct.toFixed(0)}% • Deduções ${(pvSafe > 0 ? (totalDeducoes / pvSafe) * 100 : 0).toFixed(0)}% • Lucro ${lucPctBar.toFixed(0)}%`);
}

function runQuickCalc() {
    const elCusto = _calcEl('calc-custo'), elImposto = _calcEl('calc-imposto'), elComissao = _calcEl('calc-comissao'), alertBox = _calcEl('calc-error-alert');
    if (!elCusto || !elImposto || !elComissao) return;

    const custoBase = Math.max(0, Number(elCusto.value) || 0), custoExtra = getCalcExtraCostValue(), cmvTotal = custoBase + custoExtra;
    const impostoPct = Math.max(0, Number(elImposto.value) || 0), comissaoInput = Math.max(0, Number(elComissao.value) || 0);
    if (alertBox) alertBox.classList.add('hidden');

    let precoVenda = 0;
    if (calcMode === 'A') {
        precoVenda = Math.max(0, Number(_calcEl('calc-preco')?.value || 0) || 0);
    } else {
        const alvoVal = Math.max(0, Number(_calcEl('calc-margem-alvo')?.value || 0) || 0);
        if (calcTargetType === 'margem' && typeof document.querySelectorAll === 'function') {
            document.querySelectorAll('[data-calc-preset]').forEach(btn => {
                btn.className = Math.abs(Number(btn.getAttribute('data-calc-preset')) - alvoVal) < 0.05
                    ? 'px-2 py-0.5 rounded bg-lotus-soft border font-bold text-[11px] transition'
                    : 'px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:opacity-80 text-[11px] font-semibold transition';
            });
        }
        const sug = calcTargetType === 'lucro'
            ? suggestPriceByTargetProfit({ cmvTotal, targetProfitReais: alvoVal, tipoComissao: calcComissaoType, valorComissao: comissaoInput, taxaFixa: calcTaxaFixa, aliquotaImposto: impostoPct })
            : (calcTargetType === 'markup' ? suggestPriceByMarkup({ cmvTotal, markupMult: alvoVal }) : suggestPriceByTargetMargin({ cmvTotal, targetMarginPct: alvoVal, tipoComissao: calcComissaoType, valorComissao: comissaoInput, taxaFixa: calcTaxaFixa, aliquotaImposto: impostoPct }));
        if (!sug.feasible) { if (alertBox) alertBox.classList.remove('hidden'); precoVenda = 0; }
        else { precoVenda = sug.precoSugerido; lastCalculatedSuggestedPrice = precoVenda; }
    }

    const m = calculateKitMetrics({ precoVenda, cmvInsumos: custoBase, custoExtra, tipoComissao: calcComissaoType, valorComissao: comissaoInput, taxaFixa: calcTaxaFixa, aliquotaImposto: impostoPct });
    const be = computeBreakEvenPrice({ cmvTotal, tipoComissao: calcComissaoType, valorComissao: comissaoInput, taxaFixa: calcTaxaFixa, aliquotaImposto: impostoPct });

    _setCalcTxt('calc-kpi-margem-title', calcMode === 'A' ? 'Margem Líquida Real' : 'Preço de Venda Sugerido');
    _setCalcTxt('calc-kpi-margem-val', calcMode === 'A' ? formatPercent(m.margem) : formatCurrency(m.pv));
    if (_calcEl('calc-semaphore-badge')) _calcEl('calc-semaphore-badge').innerHTML = getSemaphoreBadgeHTML(m.margem);
    const cardLucroVal = _calcEl('calc-kpi-lucro-val');
    if (cardLucroVal) { cardLucroVal.textContent = formatCurrency(m.lucro); cardLucroVal.className = `text-2xl font-bold tracking-tight ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}`; }
    _setCalcTxt('calc-kpi-lucro-sub', calcMode === 'A' ? `Preço: ${formatCurrency(m.pv)}` : `Custo Total: ${formatCurrency(m.cmv)}`);
    _setCalcTxt('calc-kpi-markup-val', `${m.markupMult.toFixed(2)}x`);
    _setCalcTxt('calc-kpi-markup-sub', `${formatPercent(m.markupPct)} sobre o CMV`);
    const totalDeducoes = m.impostoReais + m.comissaoReais;
    _setCalcTxt('calc-kpi-deducoes-val', formatCurrency(totalDeducoes));
    _setCalcTxt('calc-kpi-deducoes-sub', `Imposto: ${formatCurrency(m.impostoReais)} | Com: ${formatCurrency(m.comissaoReais)}${calcTaxaFixa > 0 ? ` (+${formatCurrency(calcTaxaFixa)})` : ''}`);

    _updateCalcDreAndCompare(m, be, totalDeducoes);
    if (typeof updateCalcAdvancedTools === 'function') updateCalcAdvancedTools(m, { cmv: cmvTotal, pv: m.pv, impPct: impostoPct, tipoComissao: calcComissaoType, valorComissao: comissaoInput, taxaFixa: calcTaxaFixa, loadedContext: calcLoadedContext });
}

function copyCalcPrice() {
    const price = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(_calcEl('calc-preco')?.value || 0) || 0);
    if (price <= 0) return showToast('Informe um valor válido para copiar.', 'error');
    const txt = formatCurrency(price);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => showToast(`Preço ${txt} copiado!`, 'info')).catch(() => showToast(`Preço: ${txt}`, 'info'));
    else showToast(`Preço: ${txt}`, 'info');
}

function copyCalcSummary() {
    const m = typeof lastCalcToolSnapshot !== 'undefined' ? lastCalcToolSnapshot?.metrics : null;
    if (!m || m.pv <= 0) return showToast('Simule um preço válido antes de copiar o resumo.', 'error');
    const titulo = calcLoadedContext ? calcLoadedContext.nome : 'Simulação Lótus';
    const txt = `${titulo}\nPreço: ${formatCurrency(m.pv)} | CMV: ${formatCurrency(m.cmv)}\nDeduções: ${formatCurrency(m.impostoReais + m.comissaoReais)} | Lucro: ${formatCurrency(m.lucro)} (${formatPercent(m.margem)})`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => showToast('Resumo da simulação copiado!', 'info')).catch(() => showToast('Resumo pronto.', 'info'));
    else showToast('Resumo pronto.', 'info');
}

function createKitFromQuickCalc() {
    const preco = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(_calcEl('calc-preco')?.value || 0) || 0);
    const com = Math.max(0, Number(_calcEl('calc-comissao')?.value || 0) || 0);
    const extraVal = getCalcExtraCostValue();
    switchTab('kits');
    if (typeof openKitBuilderModal === 'function') {
        openKitBuilderModal();
        const kitPreco = _calcEl('kit-preco-venda') || _calcEl('kit-preco'), kitCom = _calcEl('kit-comissao-val') || _calcEl('kit-comissao'), kitExtra = _calcEl('kit-custo-extra');
        if (kitPreco) kitPreco.value = preco.toFixed(2);
        if (kitCom) kitCom.value = com;
        if (kitExtra) kitExtra.value = extraVal > 0 ? extraVal.toFixed(2) : '0.00';
        if (typeof setKitComissaoType === 'function') setKitComissaoType(calcComissaoType);
        if (typeof calculateKitBuilderPreview === 'function') calculateKitBuilderPreview();
    }
    showToast(`Preço (${formatCurrency(preco)}) e comissão transferidos! Adicione os insumos da ficha técnica.`, 'success');
}
