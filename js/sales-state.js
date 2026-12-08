/**
 * ============================================================================
 * Sistema Lótus - Motor de Vendas Multi-Item & Pagamento Simples
 * Arquivo: js/sales-state.js (< 260 linhas)
 * ============================================================================
 */

const PAYMENT_METHODS = ['Pix', 'Cartão Crédito', 'Cartão Débito', 'Dinheiro', 'Link / Transf.', 'Outro'];
const PAYMENT_STATUS_LABELS = { pago: 'Pago', pendente: 'Pendente' };

function normalizeSaleDateISO(raw) {
    if (!raw) return new Date().toISOString();
    const dt = new Date(raw);
    return Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
}

function registrarVenda(payload = {}) {
    const itensInput = Array.isArray(payload.itens) ? payload.itens : [];
    if (itensInput.length === 0) throw new Error('Adicione ao menos 1 Kit ou Produto Avulso na venda.');

    const simItens = new Map();
    const simKitsProntos = new Map();
    const getSimItem = (item) => simItens.has(item.id) ? simItens.get(item.id) : Math.max(0, Number(item.estoque_atual) || 0);
    const getSimKit = (kit) => simKitsProntos.has(kit.id) ? simKitsProntos.get(kit.id) : Math.max(0, Number(kit.estoque_pronto) || 0);

    const plannedItems = [];
    let valorBruto = 0;
    let cmvTotal = 0;

    // Fase 1: Validação atômica + planejamento de consumo de estoque
    for (const entry of itensInput) {
        const tipo = entry.tipo === 'kit' ? 'kit' : 'avulso';

        if (tipo === 'avulso') {
            const catItem = (appState.itens || []).find(i => i.id === entry.ref_id);
            if (!catItem) throw new Error('Produto avulso não encontrado no catálogo.');
            const qtd = Math.max(0.01, Number(entry.quantidade) || 0);
            const disp = getSimItem(catItem);
            if (disp < qtd) {
                throw new Error(`Estoque insuficiente para "${catItem.nome}": disponível ${formatQty(disp, catItem.unidade)}.`);
            }
            simItens.set(catItem.id, Number((disp - qtd).toFixed(2)));

            const precoUnit = Math.max(0, Number(entry.preco_unitario ?? catItem.preco_venda ?? 0) || 0);
            const custoUnit = Math.max(0, Number(catItem.custo) || 0);
            const subtotalVenda = Number((qtd * precoUnit).toFixed(2));
            const subtotalCmv = Number((qtd * custoUnit).toFixed(2));
            valorBruto += subtotalVenda;
            cmvTotal += subtotalCmv;

            plannedItems.push({
                tipo: 'avulso',
                ref_id: catItem.id,
                nome: catItem.nome,
                unidade: catItem.unidade || 'un',
                quantidade: qtd,
                preco_unitario: precoUnit,
                custo_unitario: custoUnit,
                subtotal_venda: subtotalVenda,
                subtotal_cmv: subtotalCmv,
                origem_estoque: { prateleira_usada: 0, insumos_baixados: [{ item_id: catItem.id, quantidade: qtd }] }
            });
        } else {
            const kit = (appState.kits || []).find(k => k.id === entry.ref_id);
            if (!kit) throw new Error('Kit não encontrado no portfólio.');
            const qtd = Math.max(1, Math.floor(Number(entry.quantidade) || 1));
            const prontoDisp = getSimKit(kit);
            const prateleiraUsada = Math.min(prontoDisp, qtd);
            const faltamMontar = qtd - prateleiraUsada;
            simKitsProntos.set(kit.id, prontoDisp - prateleiraUsada);

            const insumosBaixados = [];
            if (faltamMontar > 0) {
                const snaps = kit.itens_snapshot || [];
                if (snaps.length === 0) throw new Error(`Kit "${kit.nome}" sem ficha técnica para montar unidades faltantes.`);
                for (const snap of snaps) {
                    const catItem = (appState.itens || []).find(i => i.id === snap.item_id) ||
                        (appState.itens || []).find(i => i.nome === snap.nome_snapshot);
                    const nec = Number((Number(snap.quantidade) * faltamMontar).toFixed(2));
                    const disp = catItem ? getSimItem(catItem) : 0;
                    if (!catItem || disp < nec) {
                        throw new Error(`Estoque insuficiente de "${snap.nome_snapshot}" para montar "${kit.nome}": necessário ${formatQty(nec)}, disponível ${formatQty(disp)}.`);
                    }
                    simItens.set(catItem.id, Number((disp - nec).toFixed(2)));
                    insumosBaixados.push({ item_id: catItem.id, quantidade: nec });
                }
            }

            const precoUnit = Math.max(0, Number(entry.preco_unitario ?? kit.preco_venda ?? 0) || 0);
            const cmvSnap = typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(kit.itens_snapshot) : Number(kit.custo_total_gravado || 0);
            const custoUnit = Number((cmvSnap + Math.max(0, Number(kit.custo_extra) || 0)).toFixed(2));
            const subtotalVenda = Number((qtd * precoUnit).toFixed(2));
            const subtotalCmv = Number((qtd * custoUnit).toFixed(2));
            valorBruto += subtotalVenda;
            cmvTotal += subtotalCmv;

            plannedItems.push({
                tipo: 'kit',
                ref_id: kit.id,
                nome: kit.nome,
                unidade: 'un',
                quantidade: qtd,
                preco_unitario: precoUnit,
                custo_unitario: custoUnit,
                subtotal_venda: subtotalVenda,
                subtotal_cmv: subtotalCmv,
                origem_estoque: { prateleira_usada: prateleiraUsada, insumos_baixados: insumosBaixados }
            });
        }
    }

    // Fase 2: Efetivação física dos saldos simulados
    simKitsProntos.forEach((saldoFinal, kitId) => {
        const kit = appState.kits.find(k => k.id === kitId);
        if (kit) kit.estoque_pronto = saldoFinal;
    });
    simItens.forEach((saldoFinal, itemId) => {
        const item = appState.itens.find(i => i.id === itemId);
        if (item) item.estoque_atual = saldoFinal;
    });

    // Fase 3: Congelamento financeiro e registro de pagamento
    const brutoRound = Number(valorBruto.toFixed(2));
    const tipoDesconto = payload.tipo_desconto === 'percentual' ? 'percentual' : 'fixo';
    const descontoRaw = payload.desconto_valor !== undefined ? payload.desconto_valor : payload.desconto;
    const descontoCalc = tipoDesconto === 'percentual'
        ? (brutoRound * Math.min(100, Math.max(0, Number(descontoRaw) || 0))) / 100
        : (Number(payload.desconto ?? descontoRaw) || 0);
    const desconto = Math.min(brutoRound, Math.max(0, Number(descontoCalc.toFixed(2))));
    const valorTotal = Number((brutoRound - desconto).toFixed(2));
    const cmvRound = Number(cmvTotal.toFixed(2));
    const impPct = payload.aliquota_imposto !== undefined
        ? Math.max(0, Number(payload.aliquota_imposto) || 0)
        : Math.max(0, Number(appState?.config?.aliquota_imposto) || 0);
    const impostoTotal = Number((valorTotal * (impPct / 100)).toFixed(2));

    const tipoComissao = payload.tipo_comissao === 'fixo' ? 'fixo' : 'percentual';
    const valCom = Math.max(0, Number(payload.valor_comissao) || 0);
    const taxaFixa = Math.max(0, Number(payload.taxa_fixa) || 0);
    const comissaoTotal = Number(((tipoComissao === 'percentual' ? valorTotal * (valCom / 100) : valCom) + taxaFixa).toFixed(2));
    const lucroLiquido = Number((valorTotal - cmvRound - impostoTotal - comissaoTotal).toFixed(2));
    const margemReal = valorTotal > 0 ? Number(((lucroLiquido / valorTotal) * 100).toFixed(2)) : 0;

    const pagIn = payload.pagamento || {};
    const status = pagIn.status === 'pendente' ? 'pendente' : 'pago';
    const metodo = PAYMENT_METHODS.includes(pagIn.metodo) ? pagIn.metodo : (pagIn.metodo || 'Pix');
    const dataCriacao = normalizeSaleDateISO(pagIn.data_criacao || payload.data_criacao);
    const dataPagamento = status === 'pago' ? normalizeSaleDateISO(pagIn.data_pagamento || dataCriacao) : null;

    const venda = {
        id: generateId('venda'),
        data_criacao: dataCriacao,
        cliente_id: payload.cliente_id || null,
        cliente_nome: (payload.cliente_nome || '').trim() || 'Cliente Balcão',
        canal: payload.canal || 'Balcão 0%',
        tipo_comissao: tipoComissao,
        valor_comissao: valCom,
        taxa_fixa: taxaFixa,
        aliquota_imposto: impPct,
        tipo_desconto: tipoDesconto,
        desconto,
        valor_bruto: brutoRound,
        valor_total: valorTotal,
        cmv_total: cmvRound,
        imposto_total: impostoTotal,
        comissao_total: comissaoTotal,
        lucro_liquido: lucroLiquido,
        margem_real: margemReal,
        itens: plannedItems,
        pagamento: { status, metodo, data_criacao: dataCriacao, data_pagamento: dataPagamento },
        observacoes: (payload.observacoes || '').trim(),
        estornado: false
    };

    if (!Array.isArray(appState.vendas)) appState.vendas = [];
    appState.vendas.unshift(venda);
    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return venda;
}

function atualizarPagamentoVenda(vendaId, { status, metodo, data_pagamento } = {}) {
    const venda = (appState.vendas || []).find(v => v.id === vendaId);
    if (!venda) throw new Error('Venda não localizada.');
    if (venda.estornado) throw new Error('Não é possível alterar pagamento de venda estornada.');

    const pag = venda.pagamento || { status: 'pendente', metodo: 'Pix', data_criacao: venda.data_criacao };
    const nextStatus = status === 'pago' || status === 'pendente' ? status : pag.status;
    pag.status = nextStatus;
    if (metodo) pag.metodo = metodo;
    pag.data_pagamento = nextStatus === 'pago'
        ? (data_pagamento ? normalizeSaleDateISO(data_pagamento) : (pag.data_pagamento || new Date().toISOString()))
        : null;
    venda.pagamento = pag;

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return venda;
}

function estornarVenda(vendaId) {
    const venda = (appState.vendas || []).find(v => v.id === vendaId);
    if (!venda) throw new Error('Venda não localizada.');
    if (venda.estornado) throw new Error('Esta venda já foi estornada anteriormente.');

    const missingRefs = [];
    (venda.itens || []).forEach(entry => {
        const orig = entry.origem_estoque || {};
        if (entry.tipo === 'kit' && Number(orig.prateleira_usada) > 0) {
            const kit = (appState.kits || []).find(k => k.id === entry.ref_id);
            if (kit) kit.estoque_pronto = Number(kit.estoque_pronto || 0) + Number(orig.prateleira_usada);
            else missingRefs.push(entry.nome || entry.ref_id);
        }
        (orig.insumos_baixados || []).forEach(ins => {
            const catItem = (appState.itens || []).find(i => i.id === ins.item_id);
            if (catItem) catItem.estoque_atual = Number((Number(catItem.estoque_atual || 0) + Number(ins.quantidade || 0)).toFixed(2));
            else missingRefs.push(entry.nome || ins.item_id);
        });
    });

    venda.estornado = true;
    venda.data_estorno = new Date().toISOString();
    venda.itens_nao_restaurados = missingRefs;
    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return venda;
}

function getSalesSummaryStats(vendasList = null) {
    const list = (Array.isArray(vendasList) ? vendasList : (appState.vendas || [])).filter(v => v && !v.estornado);
    const porMetodo = {};
    let totalFaturado = 0, totalRecebido = 0, totalPendente = 0, pendentesCount = 0, totalCmv = 0, totalLucro = 0;

    list.forEach(v => {
        const val = Number(v.valor_total || 0);
        const pag = v.pagamento || {};
        const isPago = pag.status === 'pago';
        const metodo = pag.metodo || 'Outro';

        totalFaturado += val;
        totalCmv += Number(v.cmv_total || 0);
        totalLucro += Number(v.lucro_liquido || 0);
        if (isPago) totalRecebido += val;
        else { totalPendente += val; pendentesCount++; }

        if (!porMetodo[metodo]) porMetodo[metodo] = { count: 0, total: 0, recebido: 0 };
        porMetodo[metodo].count++;
        porMetodo[metodo].total += val;
        if (isPago) porMetodo[metodo].recebido += val;
    });

    const count = list.length;
    return {
        count,
        totalFaturado: Number(totalFaturado.toFixed(2)),
        totalRecebido: Number(totalRecebido.toFixed(2)),
        totalPendente: Number(totalPendente.toFixed(2)),
        pendentesCount,
        totalCmv: Number(totalCmv.toFixed(2)),
        totalLucro: Number(totalLucro.toFixed(2)),
        margemMedia: totalFaturado > 0 ? Number(((totalLucro / totalFaturado) * 100).toFixed(2)) : 0,
        ticketMedio: count > 0 ? Number((totalFaturado / count).toFixed(2)) : 0,
        porMetodo
    };
}
