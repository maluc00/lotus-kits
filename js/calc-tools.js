/**
 * ============================================================================
 * Sistema Lótus - Ferramentas Avançadas da Calculadora (Camada Avançado)
 * Matriz de Canais, Desconto %/R$, Meta + Estoque & Controlador das 4 Abas
 * ============================================================================
 */

var calcAdvancedActiveTab = 'channels'; // 'channels' | 'discount' | 'goal' | 'compare'
var lastCalcToolSnapshot = {
    metrics: null,
    params: { cmv: 15, pv: 45, impPct: 6, tipoComissao: 'percentual', valorComissao: 5, taxaFixa: 0, loadedContext: null }
};

function _getCalcChannelPresets() {
    if (typeof getSalesChannels === 'function') return getSalesChannels();
    return (typeof COMMISSION_PRESETS !== 'undefined' && Array.isArray(COMMISSION_PRESETS))
        ? COMMISSION_PRESETS.map((p, i) => ({ id: `ch_${i}`, taxa_fixa: 0, ...p }))
        : [
            { id: 'ch_1', label: 'Balcão 0%', tipo: 'percentual', valor: 0, taxa_fixa: 0 },
            { id: 'ch_2', label: 'Cartão 4%', tipo: 'percentual', valor: 4, taxa_fixa: 0 },
            { id: 'ch_3', label: 'Loja 10%', tipo: 'percentual', valor: 10, taxa_fixa: 0 },
            { id: 'ch_4', label: 'Mkt 18%', tipo: 'percentual', valor: 18, taxa_fixa: 0 }
        ];
}

function computeChannelComparison({ cmv = 0, pv = 0, impPct, targetMarginPct = null }) {
    const baseMetrics = calculateKitMetrics({ precoVenda: pv, cmvInsumos: cmv, taxaFixa: 0, valorComissao: 0, aliquotaImposto: impPct });
    const goalMargin = targetMarginPct !== null && targetMarginPct !== undefined
        ? Math.max(0, Number(targetMarginPct) || 0)
        : Math.max(0, Number(lastCalcToolSnapshot?.metrics?.margem ?? baseMetrics.margem) || 0);

    return _getCalcChannelPresets().map(p => {
        const taxaFixa = Math.max(0, Number(p.taxa_fixa) || 0);
        const m = calculateKitMetrics({
            precoVenda: pv,
            cmvInsumos: cmv,
            custoExtra: 0,
            tipoComissao: p.tipo || 'percentual',
            valorComissao: p.valor || 0,
            taxaFixa,
            aliquotaImposto: impPct
        });
        const sug = suggestPriceByTargetMargin({
            cmvTotal: cmv,
            targetMarginPct: goalMargin,
            tipoComissao: p.tipo || 'percentual',
            valorComissao: p.valor || 0,
            taxaFixa,
            aliquotaImposto: impPct
        });
        const precoMesmaMargem = sug.feasible ? Number(sug.precoSugerido.toFixed(2)) : 0;
        const mSameMargin = sug.feasible
            ? calculateKitMetrics({ precoVenda: precoMesmaMargem, cmvInsumos: cmv, tipoComissao: p.tipo || 'percentual', valorComissao: p.valor || 0, taxaFixa, aliquotaImposto: impPct })
            : { lucro: 0, margem: 0 };

        return {
            id: p.id || '',
            label: p.label,
            tipo: p.tipo || 'percentual',
            valor: Number(p.valor) || 0,
            taxaFixa,
            rateLabel: typeof formatChannelRateLabel === 'function' ? formatChannelRateLabel(p) : `${p.valor}%`,
            lucro: m.lucro,
            margem: m.margem,
            markupMult: m.markupMult,
            feasible: sug.feasible,
            precoMesmaMargem,
            lucroMesmaMargem: mSameMargin.lucro
        };
    });
}

function computeDiscountSimulation({ cmv = 0, pv = 0, impPct, tipoComissao = 'percentual', valorComissao = 0, taxaFixa = 0 }, discountVal = 10, discountMode = 'percentual') {
    const basePv = Math.max(0, Number(pv) || 0);
    const rawVal = Math.max(0, Number(discountVal) || 0);
    const isFixo = discountMode === 'fixo' || discountMode === 'fixed';
    const discountReais = isFixo ? Math.min(basePv, Number(rawVal.toFixed(2))) : Number(((basePv * Math.min(99, rawVal)) / 100).toFixed(2));
    const discPct = basePv > 0 ? (isFixo ? Number(((discountReais / basePv) * 100).toFixed(1)) : Math.min(99, rawVal)) : 0;
    const discountedPrice = Number(Math.max(0, basePv - discountReais).toFixed(2));

    const afterDiscount = calculateKitMetrics({
        precoVenda: discountedPrice,
        cmvInsumos: cmv,
        custoExtra: 0,
        tipoComissao,
        valorComissao,
        taxaFixa,
        aliquotaImposto: impPct
    });

    const criticalMargin = Number(appState?.config?.faixas_margem?.critica ?? 25);
    const minCritical = suggestPriceByTargetMargin({ cmvTotal: cmv, targetMarginPct: criticalMargin, tipoComissao, valorComissao, taxaFixa, aliquotaImposto: impPct });
    const breakEven = suggestPriceByTargetMargin({ cmvTotal: cmv, targetMarginPct: 0, tipoComissao, valorComissao, taxaFixa, aliquotaImposto: impPct });

    const minPriceCritical = minCritical.feasible ? minCritical.precoSugerido : basePv;
    const breakEvenPrice = breakEven.feasible ? breakEven.precoSugerido : basePv;
    const maxSafeDiscountReais = (basePv > 0 && minCritical.feasible) ? Math.max(0, Number((basePv - minPriceCritical).toFixed(2))) : 0;
    const maxSafeDiscountPct = (basePv > 0 && minCritical.feasible) ? Math.max(0, Number((((basePv - minPriceCritical) / basePv) * 100).toFixed(1))) : 0;
    const breakEvenDiscountPct = (basePv > 0 && breakEven.feasible) ? Math.max(0, Number((((basePv - breakEvenPrice) / basePv) * 100).toFixed(1))) : 0;

    return {
        discountPct: discPct,
        discountReais,
        discountedPrice,
        lucro: afterDiscount.lucro,
        margem: afterDiscount.margem,
        criticalMargin,
        minPriceCritical,
        maxSafeDiscountPct,
        maxSafeDiscountReais,
        breakEvenPrice,
        breakEvenDiscountPct,
        breaksCritical: afterDiscount.margem < criticalMargin,
        belowBreakEven: afterDiscount.lucro < 0
    };
}

function computeProfitGoalSimulation(metrics, goalReais = 1000, loadedContext = null) {
    const goal = Math.max(0, Number(goalReais) || 0);
    const unitProfit = Number(metrics?.lucro || 0);
    const unitPrice = Number(metrics?.pv || 0);
    const unitCmv = Number(metrics?.cmv || 0);
    if (unitProfit <= 0 || goal <= 0) {
        return { feasible: false, goalReais: goal, units: 0, revenue: 0, cmvTotal: 0, hasStockContext: false, availableUnits: 0, deficitUnits: 0, deficitInvestment: 0, availableLabel: '' };
    }
    const units = Math.ceil(goal / unitProfit);
    let hasStockContext = false, availableUnits = 0, availableLabel = '';
    if (loadedContext && loadedContext.id) {
        if (loadedContext.tipo === 'kit') {
            const kit = (appState.kits || []).find(k => k.id === loadedContext.id);
            if (kit) {
                const pronto = Math.max(0, Number(kit.estoque_pronto || 0));
                const cap = typeof getKitProductionCapacity === 'function' ? getKitProductionCapacity(kit).maxKits : 0;
                hasStockContext = true;
                availableUnits = pronto + Math.max(0, cap);
                availableLabel = `${pronto} pronto(s) + ${cap} montável(is)`;
            }
        } else {
            const item = (appState.itens || []).find(i => i.id === loadedContext.id);
            if (item) {
                hasStockContext = true;
                availableUnits = Math.max(0, Number(item.estoque_atual) || 0);
                availableLabel = `${formatQty(availableUnits, item.unidade)} ${item.unidade || 'un'} em estoque`;
            }
        }
    }
    const deficitUnits = hasStockContext ? Math.max(0, units - Math.floor(availableUnits)) : 0;
    const deficitInvestment = Number((deficitUnits * unitCmv).toFixed(2));
    return {
        feasible: true,
        goalReais: goal,
        units,
        revenue: units * unitPrice,
        cmvTotal: units * unitCmv,
        hasStockContext,
        availableUnits,
        availableLabel,
        deficitUnits,
        deficitInvestment
    };
}

function setCalcAdvancedTab(tab) {
    const allTabs = ['channels', 'discount', 'goal', 'compare', 'sandbox', 'audit'];
    calcAdvancedActiveTab = allTabs.includes(tab) ? tab : 'channels';
    allTabs.forEach(key => {
        const btn = document.getElementById(`btn-calc-adv-${key}`);
        const panel = document.getElementById(`calc-tool-panel-${key}`);
        const active = key === calcAdvancedActiveTab;
        if (btn) {
            btn.className = `lotus-tab-underline${active ? ' is-active' : ''}`;
            if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-selected', active ? 'true' : 'false');
        }
        if (panel) panel.classList.toggle('hidden', !active);
    });
    if (calcAdvancedActiveTab === 'sandbox') {
        if (typeof populateCalcSandboxSelect === 'function') populateCalcSandboxSelect(document.getElementById('calc-sb-search')?.value || '');
        if (typeof refreshCalcSandboxUI === 'function') refreshCalcSandboxUI();
    } else if (calcAdvancedActiveTab === 'audit') {
        if (typeof refreshCalcAuditUI === 'function') refreshCalcAuditUI();
    }
}

function initCalcAdvancedTools() {
    const root = document.getElementById('calc-advanced-tools');
    if (!root || root.dataset.ready === '1') return;
    root.dataset.ready = '1';
    const channelsShell = typeof buildCalcChannelsShellHtml === 'function' ? buildCalcChannelsShellHtml() : '<div id="calc-tool-channels-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>';
    const discountExtraShell = typeof buildCalcDiscountExtrasHtml === 'function' ? buildCalcDiscountExtrasHtml() : '';
    const compareShell = typeof buildCalcCompareShellHtml === 'function' ? buildCalcCompareShellHtml() : '';
    const sandboxShell = typeof buildCalcSandboxShellHtml === 'function' ? buildCalcSandboxShellHtml() : '';
    const auditShell = typeof buildCalcAuditShellHtml === 'function' ? buildCalcAuditShellHtml() : '';

    root.innerHTML = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 class="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-300 flex items-center gap-1.5"><i data-lucide="sliders" class="w-3.5 h-3.5 text-lotus-accent"></i> Simulações Avançadas</h4>
                <div class="lotus-tabs-bar" role="tablist" aria-label="Ferramentas avançadas da calculadora">
                    <button type="button" role="tab" aria-selected="true" id="btn-calc-adv-channels" onclick="setCalcAdvancedTab('channels')" class="lotus-tab-underline is-active">Canais &amp; Parcelas</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-discount" onclick="setCalcAdvancedTab('discount')" class="lotus-tab-underline">Descontos &amp; Combos</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-goal" onclick="setCalcAdvancedTab('goal')" class="lotus-tab-underline">Meta &amp; Estoque</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-compare" onclick="setCalcAdvancedTab('compare')" class="lotus-tab-underline">Comparar (A vs. B)</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-sandbox" onclick="setCalcAdvancedTab('sandbox')" class="lotus-tab-underline">Montar Kit (Sandbox)</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-audit" onclick="setCalcAdvancedTab('audit')" class="lotus-tab-underline">Auditoria &amp; Reajuste</button>
                </div>
            </div>
            <div id="calc-tool-panel-channels" class="space-y-4">${channelsShell}</div>
            <div id="calc-tool-panel-discount" class="hidden space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs text-slate-400">Simule desconto (% ou R$) até a zona crítica e ponto de equilíbrio.</span>
                    <div class="flex gap-1"><button type="button" onclick="setCalcDiscountPreset(5)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">5%</button><button type="button" onclick="setCalcDiscountPreset(10)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">10%</button><button type="button" onclick="setCalcDiscountPreset(15)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">15%</button></div>
                </div>
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
                    <div class="flex items-center gap-1.5 shrink-0">
                        <div class="relative w-28"><input type="number" id="calc-tool-discount-pct" value="10" min="0" step="0.5" onfocus="this.select()" oninput="refreshCalcDiscountOutput()" class="w-full pl-3 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus-lotus"><span id="calc-tool-discount-unit" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">%</span></div>
                        <button type="button" id="btn-calc-disc-mode" onclick="toggleCalcDiscountMode()" class="lotus-btn-secondary px-2 py-2 text-[11px]" title="Alternar desconto entre % e R$">%/R$</button>
                    </div>
                    <div class="flex-1 min-w-0 text-xs"><span class="text-slate-400 block text-[11px]">Com desconto:</span><strong id="calc-tool-discount-pv" class="font-bold text-sm text-slate-900 dark:text-white">R$ 40,50</strong></div>
                    <div class="text-right text-xs"><span class="text-slate-400 block text-[11px]">Nova Margem</span><strong id="calc-tool-discount-margin" class="font-bold text-sm text-emerald-500">50,8%</strong></div>
                </div>
                <div id="calc-tool-discount-safe" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-300"></div>
                ${discountExtraShell}
            </div>
            <div id="calc-tool-panel-goal" class="hidden space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs text-slate-400">Quantas unidades vender para bater sua meta (cruzado com o estoque atual).</span>
                    <div class="flex gap-1"><button type="button" onclick="setCalcProfitGoalPreset(500)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 500</button><button type="button" onclick="setCalcProfitGoalPreset(1000)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 1k</button><button type="button" onclick="setCalcProfitGoalPreset(3000)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 3k</button></div>
                </div>
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
                    <div class="relative w-32 shrink-0"><span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">R$</span><input type="number" id="calc-tool-profit-goal" value="1000" min="1" step="50" onfocus="this.select()" oninput="refreshCalcGoalOutput()" class="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus-lotus"></div>
                    <div class="flex-1 min-w-0 text-right"><span class="text-[11px] text-slate-400 block">Unidades necessárias</span><strong id="calc-tool-goal-units" class="text-xl font-bold text-lotus-accent">0 un</strong></div>
                </div>
                <div id="calc-tool-goal-sub" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-300"></div>
                <div id="calc-tool-goal-stock" class="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-300"></div>
            </div>
            <div id="calc-tool-panel-compare" class="hidden space-y-3">${compareShell}</div>
            <div id="calc-tool-panel-sandbox" class="hidden space-y-3">${sandboxShell}</div>
            <div id="calc-tool-panel-audit" class="hidden space-y-3">${auditShell}</div>
        </div>`;
    setCalcAdvancedTab(calcAdvancedActiveTab);
    if (window.lucide) window.lucide.createIcons();
}

function refreshCalcDiscountOutput() {
    const p = lastCalcToolSnapshot.params;
    const discVal = document.getElementById('calc-tool-discount-pct')?.value ?? 10;
    const mode = typeof calcDiscountMode !== 'undefined' ? calcDiscountMode : 'percentual';
    const sim = computeDiscountSimulation(p, discVal, mode);
    const pvEl = document.getElementById('calc-tool-discount-pv');
    const margEl = document.getElementById('calc-tool-discount-margin');
    const safeEl = document.getElementById('calc-tool-discount-safe');
    if (pvEl) pvEl.textContent = `${formatCurrency(sim.discountedPrice)} (Lucro ${formatCurrency(sim.lucro)})`;
    if (margEl) { margEl.textContent = formatPercent(sim.margem); margEl.className = `font-bold text-sm ${sim.breaksCritical ? 'text-rose-500' : 'text-emerald-500'}`; }
    if (safeEl) {
        const beTxt = ` • Equilíbrio (0%): <strong>${sim.breakEvenDiscountPct.toFixed(1)}%</strong> (${formatCurrency(sim.breakEvenPrice)})`;
        safeEl.innerHTML = sim.breaksCritical
            ? `<strong class="text-rose-500">Abaixo da crítica (${sim.criticalMargin}%)!</strong> Teto seguro: <strong>${sim.maxSafeDiscountPct.toFixed(1)}%</strong> (${formatCurrency(sim.minPriceCritical)})${beTxt}`
            : `Desconto máximo seguro (&ge;${sim.criticalMargin}%): <strong class="text-emerald-500">${sim.maxSafeDiscountPct.toFixed(1)}%</strong> / ${formatCurrency(sim.maxSafeDiscountReais)} (mín. ${formatCurrency(sim.minPriceCritical)})${beTxt}`;
    }
    if (typeof refreshCalcDiscountZoneBar === 'function') refreshCalcDiscountZoneBar(sim);
}

function refreshCalcGoalOutput() {
    const goalVal = document.getElementById('calc-tool-profit-goal')?.value ?? 1000;
    const ctx = lastCalcToolSnapshot.params?.loadedContext || (typeof calcLoadedContext !== 'undefined' ? calcLoadedContext : null);
    const res = computeProfitGoalSimulation(lastCalcToolSnapshot.metrics, goalVal, ctx);
    const unitsEl = document.getElementById('calc-tool-goal-units');
    const subEl = document.getElementById('calc-tool-goal-sub');
    const stockEl = document.getElementById('calc-tool-goal-stock');
    if (unitsEl) unitsEl.textContent = res.feasible ? `${res.units} un` : 'Inviável';
    if (subEl) subEl.textContent = res.feasible ? `Faturamento: ${formatCurrency(res.revenue)} • Investimento CMV: ${formatCurrency(res.cmvTotal)}` : 'Ajuste custo ou preço para gerar lucro unitário positivo.';
    if (stockEl) {
        if (!res.feasible || !res.hasStockContext) {
            stockEl.innerHTML = '<span class="text-slate-400">Carregue um Kit ou Produto Avulso acima para cruzar esta meta com seu estoque atual.</span>';
        } else if (res.deficitUnits === 0) {
            stockEl.innerHTML = `<strong class="text-emerald-500">Estoque suficiente!</strong> Você já possui <strong>${escapeHtml(res.availableLabel)}</strong> para atender as ${res.units} un da meta.`;
        } else {
            stockEl.innerHTML = `<strong class="text-amber-500">Faltam ${res.deficitUnits} un</strong> (disponível: ${escapeHtml(res.availableLabel)}). Investimento extra em CMV: <strong>${formatCurrency(res.deficitInvestment)}</strong>.`;
        }
    }
}

function updateCalcAdvancedTools(metrics, params) {
    lastCalcToolSnapshot = { metrics, params };
    initCalcAdvancedTools();
    if (typeof refreshCalcChannelsGrid === 'function') refreshCalcChannelsGrid(false);
    refreshCalcDiscountOutput();
    refreshCalcGoalOutput();
    if (typeof refreshCalcInstallmentsUI === 'function') refreshCalcInstallmentsUI();
    if (typeof refreshCalcWholesaleUI === 'function') refreshCalcWholesaleUI();
    if (typeof refreshCalcCompareUI === 'function') refreshCalcCompareUI();
}

function setCalcDiscountPreset(pct) {
    if (typeof calcDiscountMode !== 'undefined' && calcDiscountMode !== 'percentual' && typeof toggleCalcDiscountMode === 'function') toggleCalcDiscountMode('percentual');
    const inp = document.getElementById('calc-tool-discount-pct');
    if (inp) inp.value = String(pct);
    refreshCalcDiscountOutput();
}

function setCalcProfitGoalPreset(val) {
    const inp = document.getElementById('calc-tool-profit-goal');
    if (inp) inp.value = String(val);
    refreshCalcGoalOutput();
}

async function saveSimulatedAsInsumo() {
    const custoBase = Math.max(0, Number(document.getElementById('calc-custo')?.value || 0) || 0);
    const extraVal = typeof getCalcExtraCostValue === 'function' ? getCalcExtraCostValue() : 0;
    const custo = Number((custoBase + extraVal).toFixed(2));
    const pvSim = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(document.getElementById('calc-preco')?.value || 0) || 0);
    const comSim = Math.max(0, Number(document.getElementById('calc-comissao')?.value || 0) || 0);
    const catOptions = typeof getCategorySelectOptions === 'function' ? getCategorySelectOptions(false) : [{ value: 'Géis & Lubrificantes', label: 'Géis & Lubrificantes' }, { value: 'Embalagem', label: 'Embalagem' }, { value: 'Outro', label: 'Outro' }];

    const formValues = await openPromptModal({
        title: 'Salvar Simulação no Estoque',
        subtitle: `CMV: ${formatCurrency(custo)} • Preço simulado: ${formatCurrency(pvSim)}`,
        icon: 'package-plus',
        confirmText: 'Cadastrar Item',
        size: 'lg',
        twoColumns: true,
        fields: [
            { name: 'nome', label: 'Nome do Produto / Insumo *', type: 'text', defaultValue: '', placeholder: 'Ex: Gel Beijável Morango 60g', required: true, fullWidth: true },
            { name: 'categoria', label: 'Categoria', type: 'select', defaultValue: 'Géis & Lubrificantes', options: catOptions, allowCustomNew: true },
            { name: 'vendavel_avulso', label: 'Vender Avulso?', type: 'select', defaultValue: pvSim > 0 ? 'sim' : 'nao', options: [{ value: 'sim', label: 'Sim (Vender avulso com este preço)' }, { value: 'nao', label: 'Não (Apenas insumo de composição)' }] },
            { name: 'estoque_atual', label: 'Estoque Inicial (un)', type: 'number', defaultValue: 10, min: 0, step: 1 },
            { name: 'estoque_minimo', label: 'Estoque Mínimo', type: 'number', defaultValue: 5, min: 0, step: 1 }
        ]
    });
    if (!formValues || !formValues.nome) return;
    const isAvulso = formValues.vendavel_avulso === 'sim';
    if (isAvulso && pvSim <= 0) return showToast('Informe um preço de venda maior que R$ 0,00 antes de salvar como Produto Avulso.', 'error');

    const newItem = {
        id: generateId('item'), nome: formValues.nome, categoria: formValues.categoria || 'Géis & Lubrificantes', unidade: 'un', custo,
        estoque_atual: Math.max(0, Number(formValues.estoque_atual) || 0), estoque_minimo: Math.max(0, Number(formValues.estoque_minimo) || 5),
        vendavel_avulso: isAvulso, preco_venda: isAvulso ? Number(pvSim.toFixed(2)) : 0, tipo_comissao: calcComissaoType, valor_comissao: isAvulso ? comSim : 0
    };
    appState.itens.unshift(newItem);
    saveState(true);
    showToast(`"${newItem.nome}" cadastrado${isAvulso ? ' como Produto Avulso' : ' no Estoque'}!`);
    switchTab(isAvulso ? 'kits' : 'itens');
}

if (typeof window !== 'undefined') window.saveSimulatedAsInsumo = saveSimulatedAsInsumo;
