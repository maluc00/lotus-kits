/**
 * ============================================================================
 * Sistema Lótus - Single Source of Truth Matemático & Calculadora de Bancada
 * Consolida o cálculo unitário de Kits e Simulações (Zero dupla soma de custo_extra)
 * ============================================================================
 */

var calcMode = 'A'; // 'A' = Descobrir Margem | 'B' = Formar Preço
var calcComissaoType = 'percentual';
var lastCalculatedSuggestedPrice = 45.00;

/**
 * 1. Calcula estritamente a soma dos insumos do snapshot (sem mão de obra)
 */
function computeKitItemsCMV(itensSnapshot = []) {
    if (!Array.isArray(itensSnapshot)) return 0;
    return itensSnapshot.reduce((acc, item) => {
        const custo = Math.max(0, Number(item.custo_unitario_snapshot) || 0);
        const qtd = Math.max(0, Number(item.quantidade) || 0);
        return acc + (custo * qtd);
    }, 0);
}

/**
 * 2. Calcula todas as métricas financeiras unitárias de um Kit ou Produto
 * Aceita tanto objeto nomeado { precoVenda, cmvInsumos, custoExtra, tipoComissao, valorComissao, aliquotaImposto }
 * quanto assinatura posicional legada (precoVenda, cmvInsumos, tipoComissao, valorComissao, custoExtra).
 */
function calculateKitMetrics(arg1, cmvInsumosArg, tipoComissaoArg, valorComissaoArg, custoExtraArg = 0) {
    let precoVenda, cmvInsumos, custoExtra, tipoComissao, valorComissao, aliquotaImposto;

    if (arg1 && typeof arg1 === 'object') {
        precoVenda = arg1.precoVenda;
        cmvInsumos = arg1.cmvInsumos;
        custoExtra = arg1.custoExtra ?? 0;
        tipoComissao = arg1.tipoComissao || 'percentual';
        valorComissao = arg1.valorComissao ?? 0;
        aliquotaImposto = arg1.aliquotaImposto;
    } else {
        precoVenda = arg1;
        cmvInsumos = cmvInsumosArg;
        tipoComissao = tipoComissaoArg || 'percentual';
        valorComissao = valorComissaoArg ?? 0;
        custoExtra = custoExtraArg ?? 0;
    }

    const pv = Math.max(0, Number(precoVenda) || 0);
    const rawInsumos = Math.max(0, Number(cmvInsumos) || 0);
    const extra = Math.max(0, Number(custoExtra) || 0);
    const cmv = rawInsumos + extra; // ÚNICO PONTO DE SOMA DO CUSTO EXTRA

    const impPct = aliquotaImposto !== undefined
        ? Math.max(0, Number(aliquotaImposto) || 0)
        : Math.max(0, Number(appState?.config?.aliquota_imposto) || 0);

    const impostoReais = pv * (impPct / 100);
    const comVal = Math.max(0, Number(valorComissao) || 0);
    const comissaoReais = tipoComissao === 'percentual' ? pv * (comVal / 100) : comVal;

    const lucro = pv - cmv - impostoReais - comissaoReais;
    const margem = pv > 0 ? (lucro / pv) * 100 : 0;
    const markupPct = cmv > 0 ? ((pv - cmv) / cmv) * 100 : 0;
    const markupMult = cmv > 0 ? (pv / cmv) : 0;

    return { pv, cmvInsumos: rawInsumos, custoExtra: extra, cmv, impostoReais, comissaoReais, lucro, margem, markupPct, markupMult };
}

/**
 * 3. Retorna as métricas de um Kit salvo recalculando sempre a partir de itens_snapshot + custo_extra
 * Elimina definitivamente o bug de dupla soma sobre custo_total_gravado.
 */
function getSavedKitMetrics(kit) {
    if (!kit) return calculateKitMetrics({ precoVenda: 0, cmvInsumos: 0 });
    const cmvInsumos = computeKitItemsCMV(kit.itens_snapshot);
    return calculateKitMetrics({
        precoVenda: kit.preco_venda,
        cmvInsumos,
        custoExtra: kit.custo_extra || 0,
        tipoComissao: kit.tipo_comissao || 'percentual',
        valorComissao: kit.valor_comissao || 0
    });
}

/**
 * 4. Calcula o Preço de Venda reverso necessário para atingir uma Margem Líquida Alvo (%)
 */
function suggestPriceByTargetMargin({ cmvTotal, targetMarginPct, tipoComissao = 'percentual', valorComissao = 0, aliquotaImposto }) {
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const impPct = aliquotaImposto !== undefined ? Number(aliquotaImposto) : (Number(appState?.config?.aliquota_imposto) || 0);
    const comVal = Math.max(0, Number(valorComissao) || 0);
    const marginPct = Math.max(0, Number(targetMarginPct) || 0);

    const taxasPctTotal = impPct + (tipoComissao === 'percentual' ? comVal : 0) + marginPct;
    const custoFixoTotal = cmv + (tipoComissao === 'fixo' ? comVal : 0);

    if (taxasPctTotal >= 99.9) {
        return { feasible: false, precoSugerido: 0, taxasPctTotal };
    }
    const precoSugerido = custoFixoTotal / (1 - (taxasPctTotal / 100));
    return { feasible: true, precoSugerido, taxasPctTotal };
}

if (typeof window !== 'undefined') {
    window.computeKitItemsCMV = computeKitItemsCMV;
    window.calculateKitMetrics = calculateKitMetrics;
    window.getSavedKitMetrics = getSavedKitMetrics;
    window.suggestPriceByTargetMargin = suggestPriceByTargetMargin;
}

// ============================================================================
// ABA 1: Controladores da Calculadora de Bancada
// ============================================================================

function setCalcMode(mode) {
    const prevMode = calcMode;
    calcMode = mode;
    const btnA = document.getElementById('btn-calc-mode-a');
    const btnB = document.getElementById('btn-calc-mode-b');
    const wrapPreco = document.getElementById('calc-field-preco-wrapper');
    const wrapMargem = document.getElementById('calc-field-margem-wrapper') || document.getElementById('calc-field-alvo-wrapper');
    const resultLabel = document.getElementById('calc-main-result-label') || document.getElementById('calc-kpi-margem-title');
    const roundWrap = document.getElementById('calc-psychological-round-wrap');

    // Se estava formando preço (Modo B) e voltou para Modo A, aproveita o preço recém-formado
    if (prevMode === 'B' && mode === 'A' && lastCalculatedSuggestedPrice > 0) {
        const elPreco = document.getElementById('calc-preco');
        if (elPreco) elPreco.value = lastCalculatedSuggestedPrice.toFixed(2);
    }

    if (mode === 'A') {
        if (btnA) btnA.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
        if (btnB) btnB.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
        if (wrapPreco) wrapPreco.classList.remove('hidden');
        if (wrapMargem) wrapMargem.classList.add('hidden');
        if (roundWrap) roundWrap.classList.add('hidden');
        if (resultLabel) resultLabel.textContent = 'Margem Líquida Real';
    } else {
        if (btnB) btnB.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
        if (btnA) btnA.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
        if (wrapPreco) wrapPreco.classList.add('hidden');
        if (wrapMargem) wrapMargem.classList.remove('hidden');
        if (roundWrap) roundWrap.classList.remove('hidden');
        if (resultLabel) resultLabel.textContent = 'Preço de Venda Sugerido';
    }
    runQuickCalc();
}

function setCalcComissaoType(type) {
    const isPercent = type === 'percent' || type === 'percentual';
    calcComissaoType = isPercent ? 'percentual' : 'fixo';

    const pctBtn = document.getElementById('calc-com-pct-btn') || document.getElementById('btn-calc-com-pct');
    const fixBtn = document.getElementById('calc-com-fix-btn') || document.getElementById('btn-calc-com-fix');
    const suffix = document.getElementById('calc-comissao-suffix') || document.getElementById('calc-comissao-unit-label');

    if (isPercent) {
        if (pctBtn) pctBtn.className = 'px-2.5 py-1 text-xs font-bold rounded bg-lotus-accent text-white btn-press';
        if (fixBtn) fixBtn.className = 'px-2.5 py-1 text-xs font-medium text-slate-400 rounded btn-press';
        if (suffix) suffix.textContent = '%';
    } else {
        if (fixBtn) fixBtn.className = 'px-2.5 py-1 text-xs font-bold rounded bg-lotus-accent text-white btn-press';
        if (pctBtn) pctBtn.className = 'px-2.5 py-1 text-xs font-medium text-slate-400 rounded btn-press';
        if (suffix) suffix.textContent = 'R$';
    }
    runQuickCalc();
}

function setQuickCalcMargemPreset(pct) {
    const input = document.getElementById('calc-margem-alvo');
    if (input) {
        input.value = Number(pct).toFixed(1);
        runQuickCalc();
    }
}
function setCalcMargemPreset(pct) {
    return setQuickCalcMargemPreset(pct);
}

function applyPsychologicalPriceInCalc(ending) {
    const elPreco = document.getElementById('calc-preco');
    const basePrice = calcMode === 'B'
        ? lastCalculatedSuggestedPrice
        : (Number(elPreco ? elPreco.value : 0) || 0);
    if (basePrice <= 0) return;
    const baseInt = Math.floor(basePrice);
    let rounded = baseInt + ending;
    if (rounded < basePrice) rounded += 1;
    if (elPreco) elPreco.value = rounded.toFixed(2);
    lastCalculatedSuggestedPrice = rounded;
    if (calcMode === 'B') setCalcMode('A');
    else runQuickCalc();
    showToast(`Preço ajustado para ${formatCurrency(rounded)}!`, 'info');
}

function useDefaultTaxInCalc() {
    const input = document.getElementById('calc-imposto');
    if (input) {
        input.value = appState.config.aliquota_imposto;
        runQuickCalc();
        showToast('Alíquota padrão aplicada à simulação.', 'info');
    }
}
function useDefaultTaxRate() {
    return useDefaultTaxInCalc();
}

function resetQuickCalc() {
    const elCusto = document.getElementById('calc-custo');
    const elPreco = document.getElementById('calc-preco');
    const elMargem = document.getElementById('calc-margem-alvo');
    const elImposto = document.getElementById('calc-imposto');
    const elComissao = document.getElementById('calc-comissao');

    if (elCusto) elCusto.value = '15.00';
    if (elPreco) elPreco.value = '45.00';
    if (elMargem) elMargem.value = '45.0';
    if (elImposto) elImposto.value = appState.config.aliquota_imposto;
    if (elComissao) elComissao.value = '5.0';

    setCalcComissaoType('percentual');
    runQuickCalc();
}

function runQuickCalc() {
    const elCusto = document.getElementById('calc-custo');
    const elImposto = document.getElementById('calc-imposto');
    const elComissao = document.getElementById('calc-comissao');
    const alertBox = document.getElementById('calc-error-alert');

    if (!elCusto || !elImposto || !elComissao) return;

    const custo = Math.max(0, Number(elCusto.value) || 0);
    const impostoPct = Math.max(0, Number(elImposto.value) || 0);
    const comissaoInput = Math.max(0, Number(elComissao.value) || 0);

    if (alertBox) alertBox.classList.add('hidden');

    let precoVenda = 0;
    const mainResultEl = document.getElementById('calc-main-result-value');

    if (calcMode === 'A') {
        const elPreco = document.getElementById('calc-preco');
        precoVenda = Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    } else {
        const elMargemAlvo = document.getElementById('calc-margem-alvo');
        const margemAlvo = Math.max(0, Number(elMargemAlvo ? elMargemAlvo.value : 0) || 0);

        // Destaca botão de atalho correspondente
        document.querySelectorAll('[data-calc-preset]').forEach(btn => {
            const val = Number(btn.getAttribute('data-calc-preset'));
            btn.className = Math.abs(val - margemAlvo) < 0.05
                ? 'px-2 py-0.5 rounded bg-lotus-soft border font-bold text-[11px] transition'
                : 'px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:opacity-80 text-[11px] font-semibold transition';
        });

        const sug = suggestPriceByTargetMargin({
            cmvTotal: custo,
            targetMarginPct: margemAlvo,
            tipoComissao: calcComissaoType,
            valorComissao: comissaoInput,
            aliquotaImposto: impostoPct
        });

        if (!sug.feasible) {
            if (alertBox) alertBox.classList.remove('hidden');
            precoVenda = 0;
        } else {
            precoVenda = sug.precoSugerido;
            lastCalculatedSuggestedPrice = precoVenda;
        }
    }

    const m = calculateKitMetrics({
        precoVenda,
        cmvInsumos: custo,
        custoExtra: 0,
        tipoComissao: calcComissaoType,
        valorComissao: comissaoInput,
        aliquotaImposto: impostoPct
    });

    // 1. Card Margem Líquida / Preço Sugerido
    const cardMargemVal = document.getElementById('calc-kpi-margem-val');
    const cardMargemTitle = document.getElementById('calc-kpi-margem-title');
    if (cardMargemTitle) cardMargemTitle.textContent = calcMode === 'A' ? 'Margem Líquida Real' : 'Preço de Venda Sugerido';
    if (cardMargemVal) {
        cardMargemVal.textContent = calcMode === 'A' ? formatPercent(m.margem) : formatCurrency(m.pv);
    }
    const semaforoEl = document.getElementById('calc-semaphore-badge');
    if (semaforoEl) semaforoEl.innerHTML = getSemaphoreBadgeHTML(m.margem);

    // 2. Card Lucro Líquido
    const cardLucroVal = document.getElementById('calc-kpi-lucro-val');
    const cardLucroSub = document.getElementById('calc-kpi-lucro-sub');
    if (cardLucroVal) {
        cardLucroVal.textContent = formatCurrency(m.lucro);
        cardLucroVal.className = `text-2xl font-bold tracking-tight ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    if (cardLucroSub) {
        cardLucroSub.textContent = calcMode === 'A' ? `Preço: ${formatCurrency(m.pv)}` : `Custo: ${formatCurrency(m.cmv)}`;
    }

    // 3. Card Markup Multiplicador
    const cardMarkupVal = document.getElementById('calc-kpi-markup-val');
    const cardMarkupSub = document.getElementById('calc-kpi-markup-sub');
    if (cardMarkupVal) cardMarkupVal.textContent = `${m.markupMult.toFixed(2)}x`;
    if (cardMarkupSub) cardMarkupSub.textContent = `${formatPercent(m.markupPct)} sobre o CMV`;

    // 4. Card Deduções Totais
    const totalDeducoes = m.impostoReais + m.comissaoReais;
    const cardDeducVal = document.getElementById('calc-kpi-deducoes-val');
    const cardDeducSub = document.getElementById('calc-kpi-deducoes-sub');
    if (cardDeducVal) cardDeducVal.textContent = formatCurrency(totalDeducoes);
    if (cardDeducSub) cardDeducSub.textContent = `Imposto: ${formatCurrency(m.impostoReais)} | Com: ${formatCurrency(m.comissaoReais)}`;

    // 5. Barra Visual Empilhada de Composição do Preço
    const pvSafe = m.pv > 0 ? m.pv : 0;
    const cmvPct = pvSafe > 0 ? Math.min(100, (m.cmv / pvSafe) * 100) : 0;
    const impPctBar = pvSafe > 0 ? Math.min(Math.max(0, 100 - cmvPct), (m.impostoReais / pvSafe) * 100) : 0;
    const comPctBar = pvSafe > 0 ? Math.min(Math.max(0, 100 - cmvPct - impPctBar), (m.comissaoReais / pvSafe) * 100) : 0;
    const lucPctBar = pvSafe > 0 && m.lucro > 0 ? Math.max(0, 100 - cmvPct - impPctBar - comPctBar) : 0;

    const barCmv = document.getElementById('calc-comp-cmv');
    const barImp = document.getElementById('calc-comp-imp');
    const barCom = document.getElementById('calc-comp-com');
    const barLuc = document.getElementById('calc-comp-lucro');
    const legendEl = document.getElementById('calc-comp-legend');

    if (barCmv) barCmv.style.width = `${cmvPct.toFixed(1)}%`;
    if (barImp) barImp.style.width = `${impPctBar.toFixed(1)}%`;
    if (barCom) barCom.style.width = `${comPctBar.toFixed(1)}%`;
    if (barLuc) barLuc.style.width = `${lucPctBar.toFixed(1)}%`;
    if (legendEl) {
        const dedPct = pvSafe > 0 ? ((totalDeducoes / pvSafe) * 100) : 0;
        legendEl.textContent = `CMV ${cmvPct.toFixed(0)}% • Deduções ${dedPct.toFixed(0)}% • Lucro ${lucPctBar.toFixed(0)}%`;
    }
}

function copyCalcPrice() {
    const elPreco = document.getElementById('calc-preco');
    const price = calcMode === 'B'
        ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0)
        : Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    if (price <= 0) return showToast('Informe um valor válido para copiar.', 'error');
    const txt = formatCurrency(price);
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast(`Preço ${txt} copiado!`, 'info')).catch(() => showToast(`Preço: ${txt}`, 'info'));
    } else {
        showToast(`Preço: ${txt}`, 'info');
    }
}

/**
 * Salva o insumo simulado usando Modal Assíncrono (sem window.prompt)
 */
async function saveSimulatedAsInsumo() {
    const elCusto = document.getElementById('calc-custo');
    const custo = Math.max(0, Number(elCusto ? elCusto.value : 0) || 0);

    const formValues = await openPromptModal({
        title: 'Salvar Custo como Insumo',
        subtitle: `Custo unitário simulado: ${formatCurrency(custo)}`,
        icon: 'package-plus',
        confirmText: 'Cadastrar no Catálogo',
        fields: [
            { name: 'nome', label: 'Nome do Insumo *', type: 'text', defaultValue: '', placeholder: 'Ex: Vela Aromática 100g', required: true },
            { name: 'categoria', label: 'Categoria', type: 'select', defaultValue: 'Produto', options: [
                { value: 'Produto', label: 'Produto' },
                { value: 'Embalagem', label: 'Embalagem' },
                { value: 'Brinde', label: 'Brinde' },
                { value: 'Etiqueta', label: 'Etiqueta' },
                { value: 'Outro', label: 'Outro' }
            ]},
            { name: 'estoque_atual', label: 'Estoque Inicial (un)', type: 'number', defaultValue: 10, min: 0, step: 1 },
            { name: 'estoque_minimo', label: 'Estoque Mínimo de Alerta', type: 'number', defaultValue: 5, min: 0, step: 1 }
        ]
    });

    if (!formValues || !formValues.nome) return;

    const newItem = {
        id: generateId('item'),
        nome: formValues.nome,
        categoria: formValues.categoria || 'Produto',
        unidade: 'un',
        custo: custo,
        estoque_atual: Math.max(0, Number(formValues.estoque_atual) || 0),
        estoque_minimo: Math.max(0, Number(formValues.estoque_minimo) || 5)
    };

    appState.itens.unshift(newItem);
    saveState(true);
    showToast(`"${newItem.nome}" adicionado ao Catálogo!`);
    switchTab('itens');
}

/**
 * Ponte de Fluxo: Cria um Kit diretamente dos valores simulados na Calculadora
 */
function createKitFromQuickCalc() {
    const elPreco = document.getElementById('calc-preco');
    const elCom = document.getElementById('calc-comissao');

    const preco = calcMode === 'B'
        ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0)
        : Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    const com = Math.max(0, Number(elCom ? elCom.value : 0) || 0);

    switchTab('kits');
    if (typeof openKitBuilderModal === 'function') {
        openKitBuilderModal();
        const kitPreco = document.getElementById('kit-preco-venda') || document.getElementById('kit-preco');
        const kitCom = document.getElementById('kit-comissao-val') || document.getElementById('kit-comissao');
        const kitExtra = document.getElementById('kit-custo-extra');

        if (kitPreco) kitPreco.value = preco.toFixed(2);
        if (kitCom) kitCom.value = com;
        if (kitExtra) kitExtra.value = '0.00';

        if (typeof setKitComissaoType === 'function') {
            setKitComissaoType(calcComissaoType);
        }
        if (typeof calculateKitBuilderPreview === 'function') {
            calculateKitBuilderPreview();
        }
    }
    showToast(`Preço (${formatCurrency(preco)}) e comissão transferidos! Adicione os insumos da ficha técnica.`, 'success');
}
