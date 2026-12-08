/**
 * ============================================================================
 * Sistema Lótus - Histórico de Movimentações (Estado & Operações)
 * Arquivo: js/history-state.js (< 450 linhas)
 * ============================================================================
 */

var historyActiveTab = 'vendas'; // 'vendas' | 'entradas' | 'saidas'

/**
 * Registra uma entrada de compra de matérias-primas no estoque
 */
function registrarEntradaCompra({ fornecedor, itens, data, modo_custo = 'ultimo' }) {
    if (!fornecedor || !fornecedor.trim()) {
        throw new Error('Informe o nome do fornecedor da compra.');
    }
    if (!Array.isArray(itens) || itens.length === 0) {
        throw new Error('A compra deve conter ao menos um insumo.');
    }

    const compraId = generateId('compra');
    const regItens = [];
    const sensitivityReports = [];
    let totalCompra = 0;

    itens.forEach(entry => {
        const catItem = appState.itens.find(i => i.id === entry.item_id);
        if (!catItem) return;

        const qtd = Math.max(0.01, Number(entry.quantidade) || 0);
        const custoUnit = Math.max(0, Number(entry.custo_unitario ?? catItem.custo) || 0);
        const subtotal = Number((qtd * custoUnit).toFixed(2));
        totalCompra += subtotal;

        const estoqueAntes = Math.max(0, Number(catItem.estoque_atual) || 0);
        const oldCusto = Math.max(0, Number(catItem.custo) || 0);

        // Atualiza estoque físico no catálogo
        catItem.estoque_atual = Number((estoqueAntes + qtd).toFixed(2));

        let novoCustoCatalogo = oldCusto;
        if (modo_custo === 'medio' && (estoqueAntes + qtd) > 0) {
            novoCustoCatalogo = Number((((estoqueAntes * oldCusto) + (qtd * custoUnit)) / (estoqueAntes + qtd)).toFixed(2));
        } else if (modo_custo !== 'manter' && custoUnit > 0) {
            novoCustoCatalogo = custoUnit;
        }

        const changed = novoCustoCatalogo > 0 && Math.abs(novoCustoCatalogo - oldCusto) > 0.001;
        if (changed) {
            if (typeof analyzeItemCostSensitivity === 'function') {
                const report = analyzeItemCostSensitivity(catItem.id, novoCustoCatalogo, catItem.nome, catItem.unidade);
                if (report) sensitivityReports.push(report);
            }
            if (typeof recordItemCostHistory === 'function') {
                const origemTxt = modo_custo === 'medio' ? 'Compra (Média Ponderada)' : 'Compra (Último Custo)';
                recordItemCostHistory(catItem, novoCustoCatalogo, origemTxt, compraId);
            }
            catItem.custo = novoCustoCatalogo;
        }

        regItens.push({
            item_id: catItem.id,
            nome: catItem.nome,
            unidade: catItem.unidade || 'un',
            quantidade: qtd,
            custo_unitario: custoUnit,
            custo_anterior: oldCusto,
            custo_aplicado: novoCustoCatalogo,
            alterou_custo: changed,
            subtotal: subtotal
        });
    });

    const novoRegistro = {
        id: compraId,
        data: data || new Date().toISOString(),
        fornecedor: fornecedor.trim(),
        valor_total: Number(totalCompra.toFixed(2)),
        itens: regItens
    };

    if (!Array.isArray(appState.historico_compras)) {
        appState.historico_compras = [];
    }
    appState.historico_compras.unshift(novoRegistro);

    if (typeof window !== 'undefined') {
        window.__pendingSensitivityReports = sensitivityReports;
    }

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return novoRegistro;
}

/**
 * Registra uma saída/baixa avulsa de insumo (Venda Direta, Avaria, Consumo Interno)
 */
function registrarBaixaInsumo({ item_id, quantidade, motivo, descricao }) {
    const catItem = appState.itens.find(i => i.id === item_id);
    if (!catItem) throw new Error('Insumo não encontrado no catálogo.');

    const qtd = Math.max(0.01, Number(quantidade) || 0);
    if (catItem.estoque_atual < qtd) {
        throw new Error(`Estoque insuficiente! Saldo atual: ${formatQty(catItem.estoque_atual, catItem.unidade)}.`);
    }

    catItem.estoque_atual = Number((catItem.estoque_atual - qtd).toFixed(2));

    const registro = {
        id: generateId('baixa'),
        data: new Date().toISOString(),
        tipo: 'insumo',
        motivo: motivo || 'Consumo Interno',
        descricao: descricao || `Baixa de ${formatQty(qtd, catItem.unidade)} de ${catItem.nome}`,
        itens: [
            {
                item_id: catItem.id,
                nome: catItem.nome,
                unidade: catItem.unidade || 'un',
                quantidade: qtd,
                custo_unitario: Number(catItem.custo),
                subtotal: Number((qtd * catItem.custo).toFixed(2))
            }
        ],
        estornado: false
    };

    if (!Array.isArray(appState.historico_baixas)) {
        appState.historico_baixas = [];
    }
    appState.historico_baixas.unshift(registro);

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return registro;
}

/**
 * Desconta os insumos do catálogo e credita kits montados prontos em prateleira
 */
function montarKitsProntos(kitId, quantidade) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) throw new Error('Kit não encontrado.');

    const qtdMontar = Math.max(1, Math.floor(Number(quantidade) || 1));
    const items = kit.itens_snapshot || [];
    if (items.length === 0) throw new Error('Este kit não possui insumos em sua ficha técnica.');

    // 1. Validação estrita de saldo de todos os insumos
    for (const snap of items) {
        const catItem = appState.itens.find(i => i.id === snap.item_id) ||
            appState.itens.find(i => i.nome === snap.nome_snapshot);
        const nec = Number(snap.quantidade) * qtdMontar;
        const disp = Number(catItem?.estoque_atual || 0);
        if (disp < nec) {
            throw new Error(`Estoque insuficiente de "${snap.nome_snapshot}": Necessário ${formatQty(nec)}, disponível ${formatQty(disp)}.`);
        }
    }

    // 2. Desconto físico no catálogo
    const insumosConsumidos = [];
    items.forEach(snap => {
        const catItem = appState.itens.find(i => i.id === snap.item_id) ||
            appState.itens.find(i => i.nome === snap.nome_snapshot);
        const nec = Number(snap.quantidade) * qtdMontar;
        catItem.estoque_atual = Number((catItem.estoque_atual - nec).toFixed(2));

        insumosConsumidos.push({
            item_id: catItem.id,
            nome: catItem.nome,
            unidade: catItem.unidade || 'un',
            quantidade: nec,
            custo_unitario: Number(catItem.custo),
            subtotal: Number((nec * catItem.custo).toFixed(2))
        });
    });

    // 3. Credita no saldo pronto do kit
    kit.estoque_pronto = Number(((kit.estoque_pronto || 0) + qtdMontar).toFixed(0));

    // 4. Grava no histórico
    const registro = {
        id: generateId('baixa'),
        data: new Date().toISOString(),
        tipo: 'montagem_kit',
        motivo: 'Montagem de Bancada',
        descricao: `Montagem de ${qtdMontar}x Kit "${kit.nome}"`,
        kit_id: kit.id,
        kit_nome: kit.nome,
        quantidade_kit: qtdMontar,
        itens: insumosConsumidos,
        estornado: false
    };

    if (!Array.isArray(appState.historico_baixas)) {
        appState.historico_baixas = [];
    }
    appState.historico_baixas.unshift(registro);

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return registro;
}

/**
 * Desconta kits prontos diretamente do saldo montado
 */
function baixarKitsProntos(kitId, quantidade, motivo, descricao) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) throw new Error('Kit não encontrado.');

    const qtdBaixa = Math.max(1, Math.floor(Number(quantidade) || 1));
    const saldoAtual = Number(kit.estoque_pronto || 0);
    if (saldoAtual < qtdBaixa) {
        throw new Error(`Saldo de kits prontos insuficiente! Disponível: ${saldoAtual} un.`);
    }

    kit.estoque_pronto = saldoAtual - qtdBaixa;

    const registro = {
        id: generateId('baixa'),
        data: new Date().toISOString(),
        tipo: 'venda_kit',
        motivo: motivo || 'Venda Direta',
        descricao: descricao || `Saída de ${qtdBaixa}x Kit "${kit.nome}" montado`,
        kit_id: kit.id,
        kit_nome: kit.nome,
        quantidade_kit: qtdBaixa,
        itens: [
            {
                item_id: kit.id,
                nome: kit.nome,
                unidade: 'un',
                quantidade: qtdBaixa,
                custo_unitario: Number(kit.custo_total_gravado || 0),
                subtotal: Number((qtdBaixa * (kit.custo_total_gravado || 0)).toFixed(2))
            }
        ],
        estornado: false
    };

    if (!Array.isArray(appState.historico_baixas)) {
        appState.historico_baixas = [];
    }
    appState.historico_baixas.unshift(registro);

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return registro;
}

/**
 * Estorna com segurança uma saída/baixa e reverte estoques físicos
 */
function estornarBaixa(baixaId) {
    const baixa = (appState.historico_baixas || []).find(b => b.id === baixaId);
    if (!baixa) throw new Error('Registro de baixa não localizado.');
    if (baixa.estornado) throw new Error('Esta movimentação já foi estornada anteriormente.');

    if (baixa.tipo === 'insumo') {
        baixa.itens.forEach(entry => {
            const catItem = appState.itens.find(i => i.id === entry.item_id);
            if (catItem) {
                catItem.estoque_atual = Number((catItem.estoque_atual + entry.quantidade).toFixed(2));
            }
        });
    } else if (baixa.tipo === 'venda_kit') {
        const kit = appState.kits.find(k => k.id === baixa.kit_id);
        if (kit) {
            kit.estoque_pronto = (kit.estoque_pronto || 0) + (baixa.quantidade_kit || 1);
        }
    } else if (baixa.tipo === 'montagem_kit') {
        const kit = appState.kits.find(k => k.id === baixa.kit_id);
        if (kit) {
            kit.estoque_pronto = Math.max(0, (kit.estoque_pronto || 0) - (baixa.quantidade_kit || 1));
        }
        baixa.itens.forEach(entry => {
            const catItem = appState.itens.find(i => i.id === entry.item_id);
            if (catItem) {
                catItem.estoque_atual = Number((catItem.estoque_atual + entry.quantidade).toFixed(2));
            }
        });
    } else if (baixa.tipo === 'lote') {
        baixa.itens.forEach(entry => {
            const catItem = appState.itens.find(i => i.id === entry.item_id);
            if (catItem) {
                catItem.estoque_atual = Number((catItem.estoque_atual + entry.quantidade).toFixed(2));
            }
        });
        (baixa.kits_creditados || []).forEach(kc => {
            const kit = appState.kits.find(k => k.id === kc.kit_id);
            if (kit) kit.estoque_pronto = Math.max(0, Number(kit.estoque_pronto || 0) - (Number(kc.quantidade) || 0));
        });
        (baixa.kits_prateleira_usados || []).forEach(kp => {
            const kit = appState.kits.find(k => k.id === kp.kit_id);
            if (kit) kit.estoque_pronto = Number(kit.estoque_pronto || 0) + (Number(kp.quantidade) || 0);
        });
    } else if (baixa.tipo === 'ajuste_estoque') {
        const catItem = appState.itens.find(i => i.id === baixa.item_id);
        if (catItem) {
            catItem.estoque_atual = Math.max(0, Number(((Number(catItem.estoque_atual) || 0) - Number(baixa.delta || 0)).toFixed(2)));
        }
    }

    baixa.estornado = true;
    baixa.data_estorno = new Date().toISOString();

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return baixa;
}

/**
 * Estorna com segurança uma entrada de compra e subtrai o saldo do catálogo (piso 0)
 */
function estornarCompra(compraId) {
    const compra = (appState.historico_compras || []).find(c => c.id === compraId);
    if (!compra) throw new Error('Registro de compra não localizado.');
    if (compra.estornado) throw new Error('Esta compra já foi estornada anteriormente.');

    (compra.itens || []).forEach(entry => {
        const catItem = appState.itens.find(i => i.id === entry.item_id);
        if (catItem) {
            catItem.estoque_atual = Math.max(0, Number(((Number(catItem.estoque_atual) || 0) - (Number(entry.quantidade) || 0)).toFixed(2)));
            if (entry.alterou_custo && typeof entry.custo_anterior === 'number') {
                if (Math.abs(Number(catItem.custo) - Number(entry.custo_aplicado)) < 0.01) {
                    catItem.custo = entry.custo_anterior;
                }
            }
            if (Array.isArray(catItem.historico_custos)) {
                catItem.historico_custos = catItem.historico_custos.filter(h => h.compra_id !== compra.id);
            }
        }
    });

    compra.estornado = true;
    compra.data_estorno = new Date().toISOString();

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return compra;
}

