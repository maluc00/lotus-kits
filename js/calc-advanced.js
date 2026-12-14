/**
 * ============================================================================
 * Sistema Lótus - Ferramentas Avançadas II (Parcelamento, Combos & A vs B)
 * Complementa js/calc-tools.js mantendo todos os módulos leves (< 320 linhas)
 * ============================================================================
 */

var calcChannelViewMode = 'same_price'; // 'same_price' | 'same_margin'
var calcInstallmentMode = 'absorve'; // 'absorve' | 'repasse'
var calcDiscountMode = 'percentual'; // 'percentual' | 'fixo'
var calcWholesaleMode = 'tiers'; // 'tiers' | 'promo'
var calcPinnedScenarioA = null;

function buildCalcChannelsShellHtml() {
    const chCards = _getCalcChannelPresets().map((ch, i) => `
        <button type="button" id="calc-ch-card-${i}" onclick="handleCalcChannelCardClick(${i})" class="btn-press p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 hover:border-lotus-accent/60 text-left transition">
            <div class="flex items-center justify-between gap-1"><span id="calc-ch-label-${i}" class="text-[11px] font-semibold text-slate-500 dark:text-slate-300 truncate">${escapeHtml(ch.label)}</span><span id="calc-ch-rate-${i}" class="text-[10px] text-slate-400 shrink-0">${escapeHtml(typeof formatChannelRateLabel === 'function' ? formatChannelRateLabel(ch) : `${ch.valor}%`)}</span></div>
            <strong id="calc-ch-lucro-${i}" class="text-xs font-bold text-slate-900 dark:text-white block mt-1">R$ 0,00</strong>
            <span id="calc-ch-margem-${i}" class="text-[10px] font-semibold text-emerald-500">0,0%</span>
        </button>`).join('');

    return `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                <button type="button" id="btn-calc-ch-same-price" onclick="setCalcChannelViewMode('same_price')" class="btn-press px-2.5 py-1 rounded-lg font-bold bg-lotus-accent text-white shadow-sm">Mesmo Preço</button>
                <button type="button" id="btn-calc-ch-same-margin" onclick="setCalcChannelViewMode('same_margin')" class="btn-press px-2.5 py-1 rounded-lg font-semibold text-slate-500 dark:text-slate-400">Mesma Margem</button>
            </div>
            <button type="button" onclick="if(typeof openChannelsManagerModal==='function') openChannelsManagerModal()" class="lotus-btn-ghost px-2 py-1 text-[11px] text-lotus-accent"><i data-lucide="settings-2" class="w-3.5 h-3.5"></i> Gerenciar canais</button>
        </div>
        <p id="calc-ch-helper" class="text-[11px] text-slate-400">Mesmo preço em diferentes canais — clique em um canal para aplicar na simulação.</p>
        <div id="calc-tool-channels-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">${chCards}</div>
        <details class="rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 p-3">
            <summary class="cursor-pointer select-none flex items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span class="flex items-center gap-1.5"><i data-lucide="credit-card" class="w-3.5 h-3.5 text-lotus-accent"></i> Simulador de Parcelamento no Cartão (1x–12x)</span>
                <span class="text-[11px] font-normal text-slate-400">Expandir</span>
            </summary>
            <div class="mt-3 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="inline-flex p-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]">
                        <button type="button" id="btn-calc-inst-absorve" onclick="setCalcInstallmentMode('absorve')" class="btn-press px-2.5 py-1 rounded-md font-bold bg-lotus-accent text-white">Lojista absorve</button>
                        <button type="button" id="btn-calc-inst-repasse" onclick="setCalcInstallmentMode('repasse')" class="btn-press px-2.5 py-1 rounded-md font-semibold text-slate-500 dark:text-slate-400">Repassar ao cliente</button>
                    </div>
                    <button type="button" onclick="if(typeof openInstallmentRatesModal==='function') openInstallmentRatesModal()" class="lotus-btn-ghost px-2 py-1 text-[11px] text-lotus-accent">Editar taxas</button>
                </div>
                <div id="calc-installments-table" class="overflow-x-auto"></div>
            </div>
        </details>`;
}

function buildCalcDiscountExtrasHtml() {
    return `
        <div class="space-y-1.5">
            <div class="flex justify-between text-[10px] text-slate-400"><span>Régua de desconto</span><span id="calc-disc-zone-label">Zona saudável</span></div>
            <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div id="calc-disc-zone-bar" class="h-full bg-emerald-500 transition-all duration-150" style="width:15%"></div></div>
        </div>
        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                    <button type="button" id="btn-calc-wh-tiers" onclick="setCalcWholesaleMode('tiers')" class="btn-press px-2.5 py-1 rounded-lg font-bold bg-lotus-accent text-white">Atacado (1/3/5/10)</button>
                    <button type="button" id="btn-calc-wh-promo" onclick="setCalcWholesaleMode('promo')" class="btn-press px-2.5 py-1 rounded-lg font-semibold text-slate-500 dark:text-slate-400">Combos (Leve X Pague Y)</button>
                </div>
                <button type="button" onclick="copyCalcPromoOffer()" class="lotus-btn-secondary px-2.5 py-1 text-[11px]"><i data-lucide="copy" class="w-3 h-3 text-lotus-accent"></i> Copiar oferta WhatsApp</button>
            </div>
            <div id="calc-wholesale-table" class="overflow-x-auto"></div>
        </div>`;
}

function buildCalcCompareShellHtml() {
    return `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-slate-400">Fixe uma simulação como Cenário A e edite os campos acima para comparar lado a lado.</p>
            <div class="flex items-center gap-1.5">
                <button type="button" onclick="pinCalcScenarioA()" class="lotus-btn-primary text-xs"><i data-lucide="pin" class="w-3.5 h-3.5"></i> Fixar Cenário A</button>
                <button type="button" id="btn-calc-clear-a" onclick="clearCalcScenarioA()" class="hidden lotus-btn-ghost text-xs">Limpar A</button>
            </div>
        </div>
        <div id="calc-compare-board"></div>`;
}

function setCalcChannelViewMode(mode) {
    calcChannelViewMode = mode === 'same_margin' ? 'same_margin' : 'same_price';
    const bPrice = document.getElementById('btn-calc-ch-same-price'), bMarg = document.getElementById('btn-calc-ch-same-margin');
    const on = 'btn-press px-2.5 py-1 rounded-lg font-bold bg-lotus-accent text-white shadow-sm';
    const off = 'btn-press px-2.5 py-1 rounded-lg font-semibold text-slate-500 dark:text-slate-400';
    if (bPrice) bPrice.className = calcChannelViewMode === 'same_price' ? on : off;
    if (bMarg) bMarg.className = calcChannelViewMode === 'same_margin' ? on : off;
    const h = document.getElementById('calc-ch-helper');
    if (h) h.textContent = calcChannelViewMode === 'same_margin'
        ? 'Quanto cobrar em cada canal para manter a mesma margem líquida — clique para aplicar.'
        : 'Mesmo preço em diferentes canais — clique em um canal para aplicar na simulação.';
    refreshCalcChannelsGrid(false);
}

function handleCalcChannelCardClick(idx) {
    const list = computeChannelComparison(lastCalcToolSnapshot.params);
    const ch = list[idx];
    if (!ch) return;
    if (calcChannelViewMode === 'same_margin' && ch.feasible && ch.precoMesmaMargem > 0) {
        const elP = document.getElementById('calc-preco');
        if (elP) elP.value = ch.precoMesmaMargem.toFixed(2);
        if (typeof calcMode !== 'undefined' && calcMode === 'B' && typeof setCalcMode === 'function') setCalcMode('A', { skipTransfer: true });
    }
    if (typeof applyCommissionPreset === 'function') applyCommissionPreset('calc', ch.tipo, ch.valor, ch.taxaFixa);
}

function refreshCalcChannelsGrid(forceRebuild = false) {
    const grid = document.getElementById('calc-tool-channels-grid');
    const list = computeChannelComparison(lastCalcToolSnapshot.params);
    const crit = appState?.config?.faixas_margem?.critica ?? 25;

    if (forceRebuild && grid) {
        grid.innerHTML = list.map((ch, i) => `
            <button type="button" id="calc-ch-card-${i}" onclick="handleCalcChannelCardClick(${i})" class="btn-press p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 hover:border-lotus-accent/60 text-left transition">
                <div class="flex items-center justify-between gap-1"><span id="calc-ch-label-${i}" class="text-[11px] font-semibold text-slate-500 dark:text-slate-300 truncate">${escapeHtml(ch.label)}</span><span id="calc-ch-rate-${i}" class="text-[10px] text-slate-400 shrink-0">${escapeHtml(ch.rateLabel)}</span></div>
                <strong id="calc-ch-lucro-${i}" class="text-xs font-bold block mt-1"></strong>
                <span id="calc-ch-margem-${i}" class="text-[10px] font-semibold"></span>
            </button>`).join('');
    }

    list.forEach((ch, i) => {
        const lblEl = document.getElementById(`calc-ch-label-${i}`), rateEl = document.getElementById(`calc-ch-rate-${i}`);
        const lucEl = document.getElementById(`calc-ch-lucro-${i}`), marEl = document.getElementById(`calc-ch-margem-${i}`);
        if (lblEl) lblEl.textContent = ch.label;
        if (rateEl) rateEl.textContent = ch.rateLabel;
        if (calcChannelViewMode === 'same_margin') {
            if (lucEl) { lucEl.textContent = ch.feasible ? `Cobrar ${formatCurrency(ch.precoMesmaMargem)}` : 'Inviável'; lucEl.className = `text-xs font-bold ${ch.feasible ? 'text-lotus-accent' : 'text-rose-500'} block mt-1`; }
            if (marEl) { marEl.textContent = ch.feasible ? `Lucro: ${formatCurrency(ch.lucroMesmaMargem)}` : 'Taxas >= 100%'; marEl.className = 'text-[10px] font-semibold text-slate-400'; }
        } else {
            if (lucEl) { lucEl.textContent = formatCurrency(ch.lucro); lucEl.className = `text-xs font-bold ${ch.lucro > 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'} block mt-1`; }
            if (marEl) { marEl.textContent = formatPercent(ch.margem); marEl.className = `text-[10px] font-semibold ${ch.margem < crit ? 'text-rose-500' : 'text-emerald-500'}`; }
        }
    });
}

function setCalcInstallmentMode(mode) {
    calcInstallmentMode = mode === 'repasse' ? 'repasse' : 'absorve';
    const bA = document.getElementById('btn-calc-inst-absorve'), bR = document.getElementById('btn-calc-inst-repasse');
    const on = 'btn-press px-2.5 py-1 rounded-md font-bold bg-lotus-accent text-white', off = 'btn-press px-2.5 py-1 rounded-md font-semibold text-slate-500 dark:text-slate-400';
    if (bA) bA.className = calcInstallmentMode === 'absorve' ? on : off;
    if (bR) bR.className = calcInstallmentMode === 'repasse' ? on : off;
    refreshCalcInstallmentsUI();
}

function refreshCalcInstallmentsUI() {
    const slot = document.getElementById('calc-installments-table');
    if (!slot || typeof computeInstallmentTable !== 'function') return;
    const p = lastCalcToolSnapshot.params;
    const rates = typeof getInstallmentRates === 'function' ? getInstallmentRates() : [];
    const rows = computeInstallmentTable({ precoVenda: p.pv, cmvTotal: p.cmv, aliquotaImposto: p.impPct, taxasParcelas: rates });
    const crit = appState?.config?.faixas_margem?.critica ?? 25;

    slot.innerHTML = `
        <table class="w-full text-left border-collapse text-[11px] min-w-[440px]">
            <thead><tr class="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase"><th class="py-1.5 pr-2">Parc.</th><th class="py-1.5 px-2">Taxa</th><th class="py-1.5 px-2 text-right">Parcela</th><th class="py-1.5 px-2 text-right">Total</th><th class="py-1.5 pl-2 text-right">Seu Lucro / Margem</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                ${rows.map(r => {
                    const view = calcInstallmentMode === 'repasse' ? r.repasse : r.absorve;
                    return `<tr><td class="py-1.5 pr-2 font-bold">${r.parcelas}x</td><td class="py-1.5 px-2 text-slate-400">${r.taxa.toFixed(1)}%</td><td class="py-1.5 px-2 text-right font-semibold">${formatCurrency(view.parcela)}</td><td class="py-1.5 px-2 text-right">${formatCurrency(view.total)}</td><td class="py-1.5 pl-2 text-right font-bold ${view.margem < crit ? 'text-rose-500' : 'text-emerald-500'}">${formatCurrency(view.lucro)} (${formatPercent(view.margem)})</td></tr>`;
                }).join('')}
            </tbody>
        </table>`;
}

function toggleCalcDiscountMode(forceMode = null) {
    calcDiscountMode = forceMode ? (forceMode === 'fixo' ? 'fixo' : 'percentual') : (calcDiscountMode === 'percentual' ? 'fixo' : 'percentual');
    const unitEl = document.getElementById('calc-tool-discount-unit');
    if (unitEl) unitEl.textContent = calcDiscountMode === 'fixo' ? 'R$' : '%';
    refreshCalcDiscountOutput();
}

function refreshCalcDiscountZoneBar(sim) {
    const bar = document.getElementById('calc-disc-zone-bar'), lbl = document.getElementById('calc-disc-zone-label');
    if (!bar || !sim) return;
    const maxRef = Math.max(10, sim.breakEvenDiscountPct || 50);
    const wPct = Math.min(100, Math.max(4, (sim.discountPct / maxRef) * 100));
    bar.style.width = `${wPct.toFixed(0)}%`;
    if (sim.belowBreakEven) {
        bar.className = 'h-full bg-rose-600 transition-all duration-150';
        if (lbl) lbl.textContent = 'Prejuízo (abaixo do equilíbrio)';
    } else if (sim.breaksCritical) {
        bar.className = 'h-full bg-amber-500 transition-all duration-150';
        if (lbl) lbl.textContent = `Zona crítica (< ${sim.criticalMargin}%)`;
    } else {
        bar.className = 'h-full bg-emerald-500 transition-all duration-150';
        if (lbl) lbl.textContent = 'Zona saudável';
    }
}

function setCalcWholesaleMode(mode) {
    calcWholesaleMode = mode === 'promo' ? 'promo' : 'tiers';
    const bT = document.getElementById('btn-calc-wh-tiers'), bP = document.getElementById('btn-calc-wh-promo');
    const on = 'btn-press px-2.5 py-1 rounded-lg font-bold bg-lotus-accent text-white', off = 'btn-press px-2.5 py-1 rounded-lg font-semibold text-slate-500 dark:text-slate-400';
    if (bT) bT.className = calcWholesaleMode === 'tiers' ? on : off;
    if (bP) bP.className = calcWholesaleMode === 'promo' ? on : off;
    refreshCalcWholesaleUI();
}

function refreshCalcWholesaleUI() {
    const slot = document.getElementById('calc-wholesale-table');
    if (!slot || typeof computeWholesaleTiers !== 'function') return;
    const p = lastCalcToolSnapshot.params;
    const rows = computeWholesaleTiers({ cmvTotal: p.cmv, precoUnit: p.pv, aliquotaImposto: p.impPct, tipoComissao: p.tipoComissao, valorComissao: p.valorComissao, taxaFixa: p.taxaFixa || 0, mode: calcWholesaleMode });
    const crit = appState?.config?.faixas_margem?.critica ?? 25;
    slot.innerHTML = `
        <table class="w-full text-left border-collapse text-[11px] min-w-[440px]">
            <thead><tr class="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase"><th class="py-1.5 pr-2">Combo / Faixa</th><th class="py-1.5 px-2 text-right">Unit.</th><th class="py-1.5 px-2 text-right">Total Pacote</th><th class="py-1.5 pl-2 text-right">Lucro Total / Margem</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                ${rows.map(r => `<tr><td class="py-1.5 pr-2 font-bold">${escapeHtml(r.label)}</td><td class="py-1.5 px-2 text-right">${formatCurrency(r.precoUnitEfetivo)}</td><td class="py-1.5 px-2 text-right font-semibold">${formatCurrency(r.totalVenda)}</td><td class="py-1.5 pl-2 text-right font-bold ${r.margem < crit ? 'text-rose-500' : 'text-emerald-500'}">${formatCurrency(r.lucroTotal)} (${formatPercent(r.margem)})</td></tr>`).join('')}
            </tbody>
        </table>`;
}

function copyCalcPromoOffer() {
    const p = lastCalcToolSnapshot.params;
    if (!p || p.pv <= 0 || typeof computeWholesaleTiers !== 'function') return showToast('Simule um preço válido antes de copiar a oferta.', 'error');
    const rows = computeWholesaleTiers({ cmvTotal: p.cmv, precoUnit: p.pv, aliquotaImposto: p.impPct, tipoComissao: p.tipoComissao, valorComissao: p.valorComissao, taxaFixa: p.taxaFixa || 0, mode: calcWholesaleMode });
    const nome = (typeof calcLoadedContext !== 'undefined' && calcLoadedContext) ? calcLoadedContext.nome : 'Oferta Especial Lótus';
    const txt = `${nome}:\n` + rows.map(r => `• ${r.label}: ${formatCurrency(r.totalVenda)} (${formatCurrency(r.precoUnitEfetivo)}/un)`).join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => showToast('Oferta copiada para WhatsApp!', 'info')).catch(() => showToast('Oferta pronta.', 'info'));
    else showToast('Oferta pronta.', 'info');
}

function pinCalcScenarioA() {
    const m = lastCalcToolSnapshot.metrics;
    if (!m) return;
    const nome = (typeof calcLoadedContext !== 'undefined' && calcLoadedContext) ? calcLoadedContext.nome : 'Cenário A';
    calcPinnedScenarioA = { nome, pv: m.pv, cmv: m.cmv, lucro: m.lucro, margem: m.margem, markupMult: m.markupMult };
    const btnClr = document.getElementById('btn-calc-clear-a');
    if (btnClr) btnClr.classList.remove('hidden');
    refreshCalcCompareUI();
    if (typeof showToast === 'function') showToast('Cenário A fixado! Altere os valores acima para comparar.', 'info');
}

function clearCalcScenarioA() {
    calcPinnedScenarioA = null;
    const btnClr = document.getElementById('btn-calc-clear-a');
    if (btnClr) btnClr.classList.add('hidden');
    refreshCalcCompareUI();
}

function refreshCalcCompareUI() {
    const board = document.getElementById('calc-compare-board');
    if (!board) return;
    if (!calcPinnedScenarioA) {
        board.innerHTML = `<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-400">Nenhum cenário fixado. Clique em <strong>Fixar Cenário A</strong> para comparar duas precificações ou fornecedores.</div>`;
        return;
    }
    const a = calcPinnedScenarioA, b = lastCalcToolSnapshot.metrics || { pv: 0, cmv: 0, lucro: 0, margem: 0, markupMult: 0 };
    const dPv = b.pv - a.pv, dLuc = b.lucro - a.lucro, dMarg = b.margem - a.margem;
    const card = (title, s, badge = '') => `
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
            <div class="flex items-center justify-between gap-2"><strong class="truncate">${escapeHtml(title)}</strong>${badge}</div>
            <div class="flex justify-between"><span class="text-slate-400">Preço / CMV:</span><span><strong>${formatCurrency(s.pv)}</strong> / ${formatCurrency(s.cmv)}</span></div>
            <div class="flex justify-between"><span class="text-slate-400">Lucro / Margem:</span><strong class="${s.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(s.lucro)} (${formatPercent(s.margem)})</strong></div>
        </div>`;
    const deltaHtml = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${dLuc >= 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}">${dLuc >= 0 ? '+' : ''}${formatCurrency(dLuc)} (${dMarg >= 0 ? '+' : ''}${dMarg.toFixed(1)} p.p.)</span>`;
    board.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${card(`Cenário A (${a.nome})`, a, `<span class="text-[10px] text-slate-400">${a.markupMult.toFixed(2)}x</span>`)}${card('Cenário B (Simulação Atual)', b, deltaHtml)}</div><p class="text-[11px] text-slate-400 mt-2">Diferença no preço: <strong>${dPv >= 0 ? '+' : ''}${formatCurrency(dPv)}</strong> • Diferença no lucro/un: <strong class="${dLuc >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${dLuc >= 0 ? '+' : ''}${formatCurrency(dLuc)}</strong></p>`;
}

// ==========================================
// Calculadora Lateral Acoplável (Ao Lado de Formulários)
// ==========================================
var sideCalcDocked = false;

function _getActiveSideCalcFormType() {
    if (typeof document === 'undefined') return null;
    const promptBd = document.getElementById('prompt-modal-backdrop');
    if (promptBd && !promptBd.classList.contains('hidden') && document.getElementById('lotus-prompt-field-custo')) {
        return 'insumo';
    }
    const kitBd = document.getElementById('kit-builder-modal-backdrop');
    if (kitBd && !kitBd.classList.contains('hidden')) return 'kit';
    return null;
}

function syncSideCalcToggleButtons() {
    if (typeof document === 'undefined') return;
    const quickBd = document.getElementById('quick-menu-backdrop');
    const isOpen = Boolean(quickBd && !quickBd.classList.contains('hidden'));
    const activeDock = isOpen && sideCalcDocked;

    document.querySelectorAll('[data-side-calc-toggle]').forEach(btn => {
        btn.className = activeDock
            ? 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border border-lotus-accent bg-lotus-accent text-white shadow-sm transition'
            : 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-lotus-accent hover:text-lotus-accent transition';
    });

    const headerToggle = document.getElementById('btn-quick-dock-toggle');
    if (headerToggle) {
        headerToggle.innerHTML = sideCalcDocked
            ? `<i data-lucide="minimize-2" class="w-3.5 h-3.5"></i><span>Centralizar</span>`
            : `<i data-lucide="panel-right" class="w-3.5 h-3.5"></i><span>Ao lado</span>`;
    }
    const syncBar = document.getElementById('pop-form-sync-bar');
    if (syncBar) syncBar.classList.toggle('hidden', !_getActiveSideCalcFormType());
}

function setSideCalcDocked(docked, persist = true) {
    sideCalcDocked = Boolean(docked);
    if (persist && typeof setLotusUiPref === 'function') setLotusUiPref('side_calc_dock', sideCalcDocked);
    if (typeof document === 'undefined') return;

    const bd = document.getElementById('quick-menu-backdrop');
    const panel = document.getElementById('quick-menu-panel');
    const isVisible = Boolean(bd && !bd.classList.contains('hidden'));
    const visCls = isVisible ? 'flex' : 'hidden';

    if (bd) {
        bd.className = sideCalcDocked
            ? `${visCls} fixed right-3 top-3 bottom-3 z-[70] pointer-events-none items-center justify-end no-print`
            : `${visCls} fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm items-end sm:items-center justify-center p-0 sm:p-4 no-print`;
    }
    if (panel) {
        panel.className = sideCalcDocked
            ? 'bg-white dark:bg-slate-900 border border-lotus-accent/40 rounded-2xl w-[360px] max-w-[calc(100vw-1.5rem)] max-h-[92vh] flex flex-col shadow-2xl animate-modal-in overflow-hidden pointer-events-auto'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[86vh] flex flex-col shadow-2xl animate-modal-in overflow-hidden';
    }
    ['prompt-modal-backdrop', 'kit-builder-modal-backdrop'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('lg:pr-[390px]', sideCalcDocked && isVisible);
    });
    syncSideCalcToggleButtons();
    if (window.lucide) window.lucide.createIcons();
}

function syncSideCalcOnQuickMenuOpen() {
    if (!_getActiveSideCalcFormType()) {
        setSideCalcDocked(false, false);
    } else {
        setSideCalcDocked(Boolean(sideCalcDocked), false);
    }
}

function toggleSideCalcDock() {
    const bd = document.getElementById('quick-menu-backdrop');
    const isOpen = Boolean(bd && !bd.classList.contains('hidden'));
    if (isOpen && sideCalcDocked) {
        if (typeof setLotusUiPref === 'function') setLotusUiPref('side_calc_dock', false);
        if (typeof closeQuickMenu === 'function') closeQuickMenu();
        return;
    }
    if (typeof openQuickMenu === 'function') openQuickMenu('calc');
    setSideCalcDocked(true, true);
    if (_getActiveSideCalcFormType()) pullFormToSideCalc(true);
}

function toggleSideCalcDockMode() {
    setSideCalcDocked(!sideCalcDocked, true);
    if (sideCalcDocked && _getActiveSideCalcFormType()) pullFormToSideCalc(true);
}

function syncSideCalcWithActiveForm(isOpening = false) {
    const formType = _getActiveSideCalcFormType();
    if (!formType) {
        const bd = document.getElementById('quick-menu-backdrop');
        if (bd && !bd.classList.contains('hidden') && sideCalcDocked && typeof closeQuickMenu === 'function') {
            closeQuickMenu();
        }
        return;
    }
    const wantsDock = typeof getLotusUiPref === 'function' ? Boolean(getLotusUiPref('side_calc_dock', false)) : false;
    const isDesktop = typeof window === 'undefined' || !window.innerWidth || window.innerWidth >= 1024;
    if (isOpening && wantsDock && isDesktop) {
        if (typeof openQuickMenu === 'function') openQuickMenu('calc');
        setSideCalcDocked(true, false);
        pullFormToSideCalc(true);
    } else {
        syncSideCalcToggleButtons();
    }
}

function pullFormToSideCalc(silent = false) {
    const formType = _getActiveSideCalcFormType();
    if (!formType) return false;
    const cEl = document.getElementById('pop-calc-custo');
    const pEl = document.getElementById('pop-calc-preco');
    if (formType === 'insumo') {
        const fc = Number(document.getElementById('lotus-prompt-field-custo')?.value) || 0;
        const fp = Number(document.getElementById('lotus-prompt-field-preco_venda')?.value) || 0;
        if (cEl) cEl.value = fc.toFixed(2);
        if (pEl && fp > 0) pEl.value = fp.toFixed(2);
    } else if (formType === 'kit') {
        const itemsCmv = typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(typeof draftKitItems !== 'undefined' ? draftKitItems : []) : 0;
        const extra = Number(document.getElementById('kit-custo-extra')?.value) || 0;
        const kp = Number((document.getElementById('kit-preco-venda') || document.getElementById('kit-preco'))?.value) || 0;
        if (cEl) cEl.value = (itemsCmv + extra).toFixed(2);
        if (pEl && kp > 0) pEl.value = kp.toFixed(2);
    }
    if (typeof setPopupCalcMode === 'function') setPopupCalcMode('A');
    else if (typeof runPopupCalc === 'function') runPopupCalc();
    if (!silent && typeof showToast === 'function') showToast('Custo e preço do formulário carregados na calculadora!', 'info');
    return true;
}

function applySideCalcPriceToForm() {
    const formType = _getActiveSideCalcFormType();
    if (!formType) return false;
    const pEl = document.getElementById('pop-calc-preco');
    const price = (typeof popupCalcMode !== 'undefined' && popupCalcMode === 'B')
        ? Number(typeof lastPopupSuggestedPrice !== 'undefined' ? lastPopupSuggestedPrice : 0)
        : (Number(pEl?.value) || 0);
    if (!(price > 0)) return false;

    if (formType === 'insumo') {
        const fpEl = document.getElementById('lotus-prompt-field-preco_venda');
        const avEl = document.getElementById('lotus-prompt-field-vendavel_avulso');
        if (fpEl) fpEl.value = price.toFixed(2);
        if (avEl && avEl.value !== 'sim') avEl.value = 'sim';
    } else if (formType === 'kit') {
        const kpEl = document.getElementById('kit-preco-venda') || document.getElementById('kit-preco');
        if (kpEl) kpEl.value = price.toFixed(2);
        if (typeof calculateKitBuilderPreview === 'function') calculateKitBuilderPreview();
    }
    if (typeof showToast === 'function') showToast(`Preço ${formatCurrency(price)} aplicado no formulário!`);
    return true;
}
