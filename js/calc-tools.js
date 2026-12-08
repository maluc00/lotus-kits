/**
 * ============================================================================
 * Sistema Lótus - Ferramentas Avançadas da Calculadora Cockpit
 * Comparador de Canais, Simulador de Desconto Máximo & Meta de Lucro
 * Arquivo: js/calc-tools.js (< 240 linhas)
 * ============================================================================
 */

var calcAdvancedActiveTab = 'channels'; // 'channels' | 'discount' | 'goal'
var lastCalcToolSnapshot = {
    metrics: null,
    params: { cmv: 15, pv: 45, impPct: 6, tipoComissao: 'percentual', valorComissao: 5 }
};

function computeChannelComparison({ cmv = 0, pv = 0, impPct }) {
    const presets = (typeof COMMISSION_PRESETS !== 'undefined' && Array.isArray(COMMISSION_PRESETS))
        ? COMMISSION_PRESETS
        : [
            { label: 'Balcão 0%', tipo: 'percentual', valor: 0 },
            { label: 'Cartão 4%', tipo: 'percentual', valor: 4 },
            { label: 'Loja 10%', tipo: 'percentual', valor: 10 },
            { label: 'Mkt 18%', tipo: 'percentual', valor: 18 }
        ];
    return presets.map(p => {
        const m = calculateKitMetrics({
            precoVenda: pv,
            cmvInsumos: cmv,
            custoExtra: 0,
            tipoComissao: p.tipo || 'percentual',
            valorComissao: p.valor || 0,
            aliquotaImposto: impPct
        });
        return { label: p.label, tipo: p.tipo, valor: p.valor, lucro: m.lucro, margem: m.margem, markupMult: m.markupMult };
    });
}

function computeDiscountSimulation({ cmv = 0, pv = 0, impPct, tipoComissao = 'percentual', valorComissao = 0 }, discountPct = 10) {
    const basePv = Math.max(0, Number(pv) || 0);
    const disc = Math.max(0, Math.min(99, Number(discountPct) || 0));
    const discountedPrice = Number((basePv * (1 - disc / 100)).toFixed(2));
    const afterDiscount = calculateKitMetrics({
        precoVenda: discountedPrice,
        cmvInsumos: cmv,
        custoExtra: 0,
        tipoComissao,
        valorComissao,
        aliquotaImposto: impPct
    });

    const criticalMargin = Number(appState?.config?.faixas_margem?.critica ?? 25);
    const minCritical = suggestPriceByTargetMargin({ cmvTotal: cmv, targetMarginPct: criticalMargin, tipoComissao, valorComissao, aliquotaImposto: impPct });
    const breakEven = suggestPriceByTargetMargin({ cmvTotal: cmv, targetMarginPct: 0, tipoComissao, valorComissao, aliquotaImposto: impPct });

    const minPriceCritical = minCritical.feasible ? minCritical.precoSugerido : basePv;
    const breakEvenPrice = breakEven.feasible ? breakEven.precoSugerido : basePv;

    const maxSafeDiscountPct = (basePv > 0 && minCritical.feasible)
        ? Math.max(0, Number((((basePv - minPriceCritical) / basePv) * 100).toFixed(1)))
        : 0;
    const breakEvenDiscountPct = (basePv > 0 && breakEven.feasible)
        ? Math.max(0, Number((((basePv - breakEvenPrice) / basePv) * 100).toFixed(1)))
        : 0;

    return {
        discountPct: disc,
        discountedPrice,
        lucro: afterDiscount.lucro,
        margem: afterDiscount.margem,
        criticalMargin,
        minPriceCritical,
        maxSafeDiscountPct,
        breakEvenPrice,
        breakEvenDiscountPct,
        breaksCritical: afterDiscount.margem < criticalMargin
    };
}

function computeProfitGoalSimulation(metrics, goalReais = 1000) {
    const goal = Math.max(0, Number(goalReais) || 0);
    const unitProfit = Number(metrics?.lucro || 0);
    const unitPrice = Number(metrics?.pv || 0);
    const unitCmv = Number(metrics?.cmv || 0);
    if (unitProfit <= 0 || goal <= 0) {
        return { feasible: false, goalReais: goal, units: 0, revenue: 0, cmvTotal: 0 };
    }
    const units = Math.ceil(goal / unitProfit);
    return {
        feasible: true,
        goalReais: goal,
        units,
        revenue: units * unitPrice,
        cmvTotal: units * unitCmv
    };
}

function setCalcAdvancedTab(tab) {
    calcAdvancedActiveTab = ['channels', 'discount', 'goal'].includes(tab) ? tab : 'channels';
    ['channels', 'discount', 'goal'].forEach(key => {
        const btn = document.getElementById(`btn-calc-adv-${key}`);
        const panel = document.getElementById(`calc-tool-panel-${key}`);
        const active = key === calcAdvancedActiveTab;
        if (btn) {
            btn.className = `lotus-tab-underline${active ? ' is-active' : ''}`;
            if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-selected', active ? 'true' : 'false');
        }
        if (panel) panel.classList.toggle('hidden', !active);
    });
}

function initCalcAdvancedTools() {
    const root = document.getElementById('calc-advanced-tools');
    if (!root || root.dataset.ready === '1') return;
    root.dataset.ready = '1';
    root.innerHTML = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 class="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-300 flex items-center gap-1.5"><i data-lucide="sliders" class="w-3.5 h-3.5 text-lotus-accent"></i> Simulações Avançadas</h4>
                <div class="lotus-tabs-bar" role="tablist" aria-label="Ferramentas avançadas da calculadora">
                    <button type="button" role="tab" aria-selected="true" id="btn-calc-adv-channels" onclick="setCalcAdvancedTab('channels')" class="lotus-tab-underline is-active">Comparar Canais</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-discount" onclick="setCalcAdvancedTab('discount')" class="lotus-tab-underline">Desconto Máximo</button>
                    <button type="button" role="tab" aria-selected="false" id="btn-calc-adv-goal" onclick="setCalcAdvancedTab('goal')" class="lotus-tab-underline">Meta de Lucro</button>
                </div>
            </div>

            <div id="calc-tool-panel-channels" class="space-y-2.5">
                <p class="text-[11px] text-slate-400">Mesmo preço em diferentes canais — clique em um canal para aplicar na simulação.</p>
                <div id="calc-tool-channels-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>
            </div>

            <div id="calc-tool-panel-discount" class="hidden space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs text-slate-400">Teste quanto desconto o preço atual aguenta antes de atingir a margem crítica.</span>
                    <div class="flex gap-1"><button type="button" onclick="setCalcDiscountPreset(5)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">5%</button><button type="button" onclick="setCalcDiscountPreset(10)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">10%</button><button type="button" onclick="setCalcDiscountPreset(15)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">15%</button></div>
                </div>
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
                    <div class="relative w-28 shrink-0"><input type="number" id="calc-tool-discount-pct" value="10" min="0" max="90" step="1" onfocus="this.select()" oninput="refreshCalcDiscountOutput()" class="w-full pl-3 pr-7 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus-lotus"><span class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">%</span></div>
                    <div class="flex-1 min-w-0 text-xs"><span class="text-slate-400 block text-[11px]">Com desconto:</span><strong id="calc-tool-discount-pv" class="font-bold text-sm text-slate-900 dark:text-white">R$ 40,50</strong></div>
                    <div class="text-right text-xs"><span class="text-slate-400 block text-[11px]">Nova Margem</span><strong id="calc-tool-discount-margin" class="font-bold text-sm text-emerald-500">50,8%</strong></div>
                </div>
                <div id="calc-tool-discount-safe" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-300"></div>
            </div>

            <div id="calc-tool-panel-goal" class="hidden space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs text-slate-400">Calcule quantas unidades vender para atingir sua meta de lucro líquido.</span>
                    <div class="flex gap-1"><button type="button" onclick="setCalcProfitGoalPreset(500)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 500</button><button type="button" onclick="setCalcProfitGoalPreset(1000)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 1k</button><button type="button" onclick="setCalcProfitGoalPreset(3000)" class="lotus-btn-secondary px-2.5 py-1 text-[11px]">R$ 3k</button></div>
                </div>
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
                    <div class="relative w-32 shrink-0"><span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">R$</span><input type="number" id="calc-tool-profit-goal" value="1000" min="1" step="50" onfocus="this.select()" oninput="refreshCalcGoalOutput()" class="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus-lotus"></div>
                    <div class="flex-1 min-w-0 text-right"><span class="text-[11px] text-slate-400 block">Unidades necessárias</span><strong id="calc-tool-goal-units" class="text-xl font-bold text-lotus-accent">0 un</strong></div>
                </div>
                <div id="calc-tool-goal-sub" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-300"></div>
            </div>
        </div>`;
    setCalcAdvancedTab(calcAdvancedActiveTab);
    if (window.lucide) window.lucide.createIcons();
}

function refreshCalcDiscountOutput() {
    const p = lastCalcToolSnapshot.params;
    const discVal = document.getElementById('calc-tool-discount-pct')?.value ?? 10;
    const sim = computeDiscountSimulation(p, discVal);
    const pvEl = document.getElementById('calc-tool-discount-pv');
    const margEl = document.getElementById('calc-tool-discount-margin');
    const safeEl = document.getElementById('calc-tool-discount-safe');
    if (pvEl) pvEl.textContent = `${formatCurrency(sim.discountedPrice)} (Lucro ${formatCurrency(sim.lucro)})`;
    if (margEl) {
        margEl.textContent = formatPercent(sim.margem);
        margEl.className = `font-bold text-sm ${sim.breaksCritical ? 'text-rose-500' : 'text-emerald-500'}`;
    }
    if (safeEl) {
        safeEl.innerHTML = sim.breaksCritical
            ? `<strong class="text-rose-500">Abaixo da crítica (${sim.criticalMargin}%)!</strong> Teto seguro: <strong>${sim.maxSafeDiscountPct.toFixed(1)}%</strong> (${formatCurrency(sim.minPriceCritical)})`
            : `Desconto máximo seguro (&ge;${sim.criticalMargin}%): <strong class="text-emerald-500">${sim.maxSafeDiscountPct.toFixed(1)}%</strong> (mín. ${formatCurrency(sim.minPriceCritical)})`;
    }
}

function refreshCalcGoalOutput() {
    const goalVal = document.getElementById('calc-tool-profit-goal')?.value ?? 1000;
    const res = computeProfitGoalSimulation(lastCalcToolSnapshot.metrics, goalVal);
    const unitsEl = document.getElementById('calc-tool-goal-units');
    const subEl = document.getElementById('calc-tool-goal-sub');
    if (unitsEl) unitsEl.textContent = res.feasible ? `${res.units} un` : 'Inviável';
    if (subEl) {
        subEl.textContent = res.feasible
            ? `Faturamento: ${formatCurrency(res.revenue)} • Investimento CMV: ${formatCurrency(res.cmvTotal)}`
            : 'Ajuste custo ou preço para gerar lucro unitário positivo.';
    }
}

function updateCalcAdvancedTools(metrics, params) {
    lastCalcToolSnapshot = { metrics, params };
    initCalcAdvancedTools();
    const grid = document.getElementById('calc-tool-channels-grid');
    if (grid) {
        const list = computeChannelComparison(params);
        grid.innerHTML = list.map(ch => `
            <button type="button" onclick="applyCommissionPreset('calc', '${ch.tipo}', ${ch.valor})" class="btn-press p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 hover:border-lotus-accent/60 text-left transition">
                <span class="text-[11px] text-slate-400 block truncate">${escapeHtml(ch.label)}</span>
                <strong class="text-xs font-bold ${ch.lucro > 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'} block">${formatCurrency(ch.lucro)}</strong>
                <span class="text-[10px] font-semibold ${ch.margem < (appState?.config?.faixas_margem?.critica ?? 25) ? 'text-rose-500' : 'text-emerald-500'}">${formatPercent(ch.margem)}</span>
            </button>
        `).join('');
    }
    refreshCalcDiscountOutput();
    refreshCalcGoalOutput();
}

function setCalcDiscountPreset(pct) {
    const inp = document.getElementById('calc-tool-discount-pct');
    if (inp) inp.value = String(pct);
    refreshCalcDiscountOutput();
}

function setCalcProfitGoalPreset(val) {
    const inp = document.getElementById('calc-tool-profit-goal');
    if (inp) inp.value = String(val);
    refreshCalcGoalOutput();
}

function loadItemIntoQuickCalc(itemId) {
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) return;
    const elCusto = document.getElementById('calc-custo');
    const elPreco = document.getElementById('calc-preco');
    const elCom = document.getElementById('calc-comissao');
    const pv = Number(item.preco_venda || 0);
    if (elCusto) elCusto.value = Number(item.custo || 0).toFixed(2);
    if (elPreco) elPreco.value = pv > 0 ? pv.toFixed(2) : '0.00';
    if (elCom) elCom.value = Number(item.valor_comissao || 0);
    setCalcComissaoType(item.tipo_comissao || 'percentual');
    if (typeof switchTab === 'function') switchTab('calc');
    setCalcMode(pv > 0 ? 'A' : 'B');
    if (typeof showToast === 'function') {
        showToast(pv > 0 ? `"${item.nome}" carregado na Calculadora!` : `"${item.nome}" sem preço definido — modo Formar Preço ativado.`, 'info');
    }
}

async function saveSimulatedAsInsumo() {
    const elCusto = document.getElementById('calc-custo');
    const elPreco = document.getElementById('calc-preco');
    const elCom = document.getElementById('calc-comissao');
    const custo = Math.max(0, Number(elCusto ? elCusto.value : 0) || 0);
    const pvSim = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    const comSim = Math.max(0, Number(elCom ? elCom.value : 0) || 0);

    const catOptions = typeof getCategorySelectOptions === 'function'
        ? getCategorySelectOptions(false)
        : [{ value: 'Géis & Lubrificantes', label: 'Géis & Lubrificantes' }, { value: 'Embalagem', label: 'Embalagem' }, { value: 'Outro', label: 'Outro' }];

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
            { name: 'vendavel_avulso', label: 'Vender Avulso?', type: 'select', defaultValue: pvSim > 0 ? 'sim' : 'nao', options: [
                { value: 'sim', label: 'Sim (Vender avulso com este preço)' },
                { value: 'nao', label: 'Não (Apenas insumo de composição)' }
            ]},
            { name: 'estoque_atual', label: 'Estoque Inicial (un)', type: 'number', defaultValue: 10, min: 0, step: 1 },
            { name: 'estoque_minimo', label: 'Estoque Mínimo', type: 'number', defaultValue: 5, min: 0, step: 1 }
        ]
    });

    if (!formValues || !formValues.nome) return;
    const isAvulso = formValues.vendavel_avulso === 'sim';
    if (isAvulso && pvSim <= 0) {
        showToast('Informe um preço de venda maior que R$ 0,00 antes de salvar como Produto Avulso.', 'error');
        return;
    }
    const newItem = {
        id: generateId('item'),
        nome: formValues.nome,
        categoria: formValues.categoria || 'Géis & Lubrificantes',
        unidade: 'un',
        custo,
        estoque_atual: Math.max(0, Number(formValues.estoque_atual) || 0),
        estoque_minimo: Math.max(0, Number(formValues.estoque_minimo) || 5),
        vendavel_avulso: isAvulso,
        preco_venda: isAvulso ? Number(pvSim.toFixed(2)) : 0,
        tipo_comissao: calcComissaoType,
        valor_comissao: isAvulso ? comSim : 0
    };

    appState.itens.unshift(newItem);
    saveState(true);
    showToast(`"${newItem.nome}" cadastrado${isAvulso ? ' como Produto Avulso' : ' no Estoque'}!`);
    switchTab(isAvulso ? 'kits' : 'itens');
}

if (typeof window !== 'undefined') {
    window.loadItemIntoQuickCalc = loadItemIntoQuickCalc;
    window.saveSimulatedAsInsumo = saveSimulatedAsInsumo;
}
