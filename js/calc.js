/**
 * ============================================================================
 * Sistema Lótus - Single Source of Truth Matemático (Motor Puro sem DOM)
 * Consolida o cálculo unitário de Kits, Produtos Avulsos e Simulações
 * ============================================================================
 */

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
 * Aceita objeto nomeado { precoVenda, cmvInsumos, custoExtra, tipoComissao, valorComissao, aliquotaImposto }
 * ou assinatura posicional legada.
 */
function calculateKitMetrics(arg1, cmvInsumosArg, tipoComissaoArg, valorComissaoArg, custoExtraArg = 0) {
    let precoVenda, cmvInsumos, custoExtra, tipoComissao, valorComissao, aliquotaImposto, taxaFixa;

    if (arg1 && typeof arg1 === 'object') {
        precoVenda = arg1.precoVenda;
        cmvInsumos = arg1.cmvInsumos;
        custoExtra = arg1.custoExtra ?? 0;
        tipoComissao = arg1.tipoComissao || 'percentual';
        valorComissao = arg1.valorComissao ?? 0;
        aliquotaImposto = arg1.aliquotaImposto;
        taxaFixa = arg1.taxaFixa ?? 0;
    } else {
        precoVenda = arg1;
        cmvInsumos = cmvInsumosArg;
        tipoComissao = tipoComissaoArg || 'percentual';
        valorComissao = valorComissaoArg ?? 0;
        custoExtra = custoExtraArg ?? 0;
        taxaFixa = 0;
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
    const fixoExtra = Math.max(0, Number(taxaFixa) || 0);
    const isPct = tipoComissao === 'percentual' || tipoComissao === 'percent';
    const comissaoReais = (isPct ? pv * (comVal / 100) : comVal) + fixoExtra;

    const lucro = pv - cmv - impostoReais - comissaoReais;
    const margem = pv > 0 ? (lucro / pv) * 100 : 0;
    const markupPct = cmv > 0 ? ((pv - cmv) / cmv) * 100 : 0;
    const markupMult = cmv > 0 ? (pv / cmv) : 0;

    return { pv, cmvInsumos: rawInsumos, custoExtra: extra, cmv, impostoReais, comissaoReais, taxaFixa: fixoExtra, lucro, margem, markupPct, markupMult };
}

/**
 * 3. Retorna as métricas de um Kit salvo recalculando sempre a partir de itens_snapshot + custo_extra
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

function getItemSaleMetrics(item) {
    if (!item) return calculateKitMetrics({ precoVenda: 0, cmvInsumos: 0 });
    return calculateKitMetrics({
        precoVenda: item.preco_venda || 0,
        cmvInsumos: item.custo || 0,
        custoExtra: 0,
        tipoComissao: item.tipo_comissao || 'percentual',
        valorComissao: item.valor_comissao || 0
    });
}

/**
 * 4. Calcula o Preço de Venda reverso necessário para atingir uma Margem Líquida Alvo (%)
 */
function suggestPriceByTargetMargin({ cmvTotal, targetMarginPct, tipoComissao = 'percentual', valorComissao = 0, taxaFixa = 0, aliquotaImposto }) {
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const impPct = aliquotaImposto !== undefined ? Math.max(0, Number(aliquotaImposto) || 0) : Math.max(0, Number(appState?.config?.aliquota_imposto) || 0);
    const comVal = Math.max(0, Number(valorComissao) || 0);
    const fixoExtra = Math.max(0, Number(taxaFixa) || 0);
    const marginPct = Math.max(0, Number(targetMarginPct) || 0);

    const isPct = tipoComissao === 'percentual' || tipoComissao === 'percent';
    const taxasPctTotal = impPct + (isPct ? comVal : 0) + marginPct;
    const custoFixoTotal = cmv + (!isPct ? comVal : 0) + fixoExtra;

    if (taxasPctTotal >= 99.9) {
        return { feasible: false, precoSugerido: 0, taxasPctTotal };
    }
    const precoSugerido = custoFixoTotal / (1 - (taxasPctTotal / 100));
    return { feasible: true, precoSugerido, taxasPctTotal };
}

/**
 * 5. Calcula o Preço de Venda necessário para atingir um Lucro Líquido Alvo (R$)
 */
function suggestPriceByTargetProfit({ cmvTotal, targetProfitReais, tipoComissao = 'percentual', valorComissao = 0, taxaFixa = 0, aliquotaImposto }) {
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const impPct = aliquotaImposto !== undefined ? Math.max(0, Number(aliquotaImposto) || 0) : Math.max(0, Number(appState?.config?.aliquota_imposto) || 0);
    const comVal = Math.max(0, Number(valorComissao) || 0);
    const fixoExtra = Math.max(0, Number(taxaFixa) || 0);
    const profitTarget = Math.max(0, Number(targetProfitReais) || 0);

    const isPct = tipoComissao === 'percentual' || tipoComissao === 'percent';
    const taxasPctTotal = impPct + (isPct ? comVal : 0);
    if (taxasPctTotal >= 99.9) {
        return { feasible: false, precoSugerido: 0, taxasPctTotal };
    }
    const custoFixoTotal = cmv + (!isPct ? comVal : 0) + fixoExtra + profitTarget;
    const precoSugerido = custoFixoTotal / (1 - (taxasPctTotal / 100));
    return { feasible: true, precoSugerido, taxasPctTotal };
}

/**
 * 6. Calcula o Preço de Venda a partir de um Markup Multiplicador sobre o CMV total
 */
function suggestPriceByMarkup({ cmvTotal, markupMult }) {
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const mult = Math.max(0, Number(markupMult) || 0);
    if (cmv <= 0 || mult <= 0) {
        return { feasible: false, precoSugerido: 0 };
    }
    return { feasible: true, precoSugerido: cmv * mult };
}

/**
 * 7. Calcula o Ponto de Equilíbrio unitário (Break-even: lucro = R$ 0,00)
 */
function computeBreakEvenPrice({ cmvTotal, tipoComissao = 'percentual', valorComissao = 0, taxaFixa = 0, aliquotaImposto }) {
    const res = suggestPriceByTargetMargin({
        cmvTotal,
        targetMarginPct: 0,
        tipoComissao,
        valorComissao,
        taxaFixa,
        aliquotaImposto
    });
    return {
        feasible: res.feasible,
        breakEvenPrice: res.feasible ? res.precoSugerido : 0
    };
}

/**
 * 8. Arredondamento psicológico para terminação (,90 / ,99 / ,00) sempre >= preço base
 */
function roundPsychologicalPrice(basePrice, ending = 0.90) {
    const base = Number(basePrice) || 0;
    if (base <= 0) return 0;
    const end = Number(ending) || 0;
    let rounded = Math.floor(base) + end;
    if (rounded < base) rounded += 1;
    return Number(rounded.toFixed(2));
}

/**
 * 9. Simula tabela de parcelamento no cartão (Lojista absorve vs. Repassar ao cliente)
 */
function computeInstallmentTable({ precoVenda = 0, cmvTotal = 0, aliquotaImposto, taxasParcelas = [] }) {
    const pv = Math.max(0, Number(precoVenda) || 0);
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const baseAvista = calculateKitMetrics({ precoVenda: pv, cmvInsumos: cmv, valorComissao: 0, aliquotaImposto });
    const targetProfit = Math.max(0, baseAvista.lucro);

    return (Array.isArray(taxasParcelas) ? taxasParcelas : []).map(row => {
        const parcelas = Math.max(1, Math.floor(Number(row.parcelas) || 1));
        const taxa = Math.max(0, Number(row.taxa) || 0);
        const abs = calculateKitMetrics({ precoVenda: pv, cmvInsumos: cmv, tipoComissao: 'percentual', valorComissao: taxa, aliquotaImposto });
        const repSug = suggestPriceByTargetProfit({ cmvTotal: cmv, targetProfitReais: targetProfit, tipoComissao: 'percentual', valorComissao: taxa, aliquotaImposto });
        const precoRepasse = repSug.feasible ? Number(repSug.precoSugerido.toFixed(2)) : 0;
        const rep = calculateKitMetrics({ precoVenda: precoRepasse, cmvInsumos: cmv, tipoComissao: 'percentual', valorComissao: taxa, aliquotaImposto });
        return {
            parcelas,
            taxa,
            absorve: { total: pv, parcela: Number((pv / parcelas).toFixed(2)), lucro: abs.lucro, margem: abs.margem },
            repasse: { feasible: repSug.feasible, total: precoRepasse, parcela: Number((precoRepasse / parcelas).toFixed(2)), lucro: rep.lucro, margem: rep.margem }
        };
    });
}

/**
 * 10. Simula faixas de Atacado (quantidade) ou Combos promocionais (Leve X Pague Y)
 */
function computeWholesaleTiers({ cmvTotal = 0, precoUnit = 0, aliquotaImposto, tipoComissao = 'percentual', valorComissao = 0, taxaFixa = 0, mode = 'tiers', tiers = null }) {
    const pv = Math.max(0, Number(precoUnit) || 0);
    const cmv = Math.max(0, Number(cmvTotal) || 0);
    const rows = Array.isArray(tiers) && tiers.length > 0
        ? tiers
        : (mode === 'promo'
            ? [
                { label: 'Leve 2 (2ª 50% off)', takeQty: 2, payQty: 1.5 },
                { label: 'Leve 3 Pague 2', takeQty: 3, payQty: 2 },
                { label: 'Leve 4 Pague 3', takeQty: 4, payQty: 3 },
                { label: 'Leve 5 Pague 4', takeQty: 5, payQty: 4 }
            ]
            : [
                { label: '1 un', qty: 1, discountPct: 0 },
                { label: '3 un (-5%)', qty: 3, discountPct: 5 },
                { label: '5 un (-10%)', qty: 5, discountPct: 10 },
                { label: '10 un (-15%)', qty: 10, discountPct: 15 }
            ]);

    return rows.map(r => {
        const takeQty = Math.max(1, Number(r.takeQty ?? r.qty) || 1);
        const totalVenda = r.payQty !== undefined
            ? Number((pv * Math.max(0, Number(r.payQty) || 0)).toFixed(2))
            : Number((pv * takeQty * (1 - Math.min(99, Math.max(0, Number(r.discountPct) || 0)) / 100)).toFixed(2));
        const totalCmv = Number((cmv * takeQty).toFixed(2));
        const precoUnitEfetivo = Number((totalVenda / takeQty).toFixed(2));
        const descontoEfetivoPct = pv > 0 ? Number(Math.max(0, (1 - (precoUnitEfetivo / pv)) * 100).toFixed(1)) : 0;
        const metrics = calculateKitMetrics({ precoVenda: totalVenda, cmvInsumos: totalCmv, tipoComissao, valorComissao, taxaFixa, aliquotaImposto });
        return {
            label: r.label,
            takeQty,
            totalVenda,
            precoUnitEfetivo,
            descontoEfetivoPct,
            totalCmv,
            lucroTotal: metrics.lucro,
            lucroUnit: Number((metrics.lucro / takeQty).toFixed(2)),
            margem: metrics.margem
        };
    });
}

if (typeof window !== 'undefined') {
    window.computeKitItemsCMV = computeKitItemsCMV;
    window.calculateKitMetrics = calculateKitMetrics;
    window.getSavedKitMetrics = getSavedKitMetrics;
    window.getItemSaleMetrics = getItemSaleMetrics;
    window.suggestPriceByTargetMargin = suggestPriceByTargetMargin;
    window.suggestPriceByTargetProfit = suggestPriceByTargetProfit;
    window.suggestPriceByMarkup = suggestPriceByMarkup;
    window.computeBreakEvenPrice = computeBreakEvenPrice;
    window.roundPsychologicalPrice = roundPsychologicalPrice;
    window.computeInstallmentTable = computeInstallmentTable;
    window.computeWholesaleTiers = computeWholesaleTiers;
}
