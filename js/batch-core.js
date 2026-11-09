/**
 * ============================================================================
 * Sistema Lótus - Aba 4 (Core): Motor MRP de Bancada (Kits + Insumos Avulsos)
 * Consolidação de demanda, explosão BOM, saldo a repor e baixa física
 * ============================================================================
 */

var pickingFilterMode = 'todos'; // 'todos' | 'faltantes'
var batchSelectorMode = 'kits';  // 'kits' | 'itens'

function getBatchState() {
    if (!appState.lote_atual) {
        appState.lote_atual = {
            quantidades_kits: {},
            quantidades_itens: {},
            picking_checked: {},
            ordem_titulo: 'Lote de Bancada'
        };
    }
    if (!appState.lote_atual.quantidades_kits) {
        appState.lote_atual.quantidades_kits = appState.lote_atual.quantidades || {};
    }
    if (!appState.lote_atual.quantidades_itens) {
        appState.lote_atual.quantidades_itens = {};
    }
    return appState.lote_atual;
}

/**
 * Consolida a explosão de materiais somando kits e insumos avulsos diretamente
 */
function computeBatchData() {
    const lote = getBatchState();
    const batchKits = lote.quantidades_kits || {};
    const batchItens = lote.quantidades_itens || {};

    let totalKitsQtd = 0;
    let totalItensAvulsosQtd = 0;
    let cmvTotalKits = 0;
    let cmvTotalItens = 0;
    let faturamentoProjetado = 0;
    let impostosTotais = 0;
    let comissoesTotais = 0;

    const pickingMap = {};
    const selectedKitsList = [];
    const selectedItensList = [];

    // 1. Explosão dos Kits
    appState.kits.forEach(kit => {
        const qtd = Math.max(0, parseInt(batchKits[kit.id], 10) || 0);
        if (qtd > 0) {
            const m = getSavedKitMetrics(kit);
            totalKitsQtd += qtd;
            faturamentoProjetado += m.pv * qtd;
            cmvTotalKits += m.cmv * qtd;
            impostosTotais += m.impostoReais * qtd;
            comissoesTotais += m.comissaoReais * qtd;

            selectedKitsList.push({
                kit,
                qtd,
                precoUnit: m.pv,
                cmvUnit: m.cmv,
                lucroUnit: m.lucro,
                subtotalVenda: m.pv * qtd,
                subtotalCMV: m.cmv * qtd
            });

            (kit.itens_snapshot || []).forEach(ins => {
                const key = ins.item_id || `${ins.nome_snapshot}_${ins.unidade}`;
                if (!pickingMap[key]) {
                    const catalogItem = appState.itens.find(i => i.id === ins.item_id) ||
                        appState.itens.find(i => i.nome === ins.nome_snapshot);
                    const estoqueAtual = Number(catalogItem?.estoque_atual ?? 0);

                    pickingMap[key] = {
                        key,
                        id: ins.item_id,
                        nome: ins.nome_snapshot,
                        unidade: ins.unidade || 'un',
                        quantidade: 0,
                        custo_unit: Number(ins.custo_unitario_snapshot) || 0,
                        estoque_atual: estoqueAtual,
                        catalogItem: catalogItem || null,
                        origem_kits: 0,
                        origem_avulso: 0
                    };
                }
                const demand = Number((ins.quantidade * qtd).toFixed(2));
                pickingMap[key].quantidade = Number((pickingMap[key].quantidade + demand).toFixed(2));
                pickingMap[key].origem_kits = Number((pickingMap[key].origem_kits + demand).toFixed(2));
            });
        }
    });

    // 2. Soma da Demanda dos Insumos Avulsos
    appState.itens.forEach(item => {
        const qtd = Math.max(0, Number(batchItens[item.id]) || 0);
        if (qtd > 0) {
            totalItensAvulsosQtd += qtd;
            const itemCusto = Number(item.custo) || 0;
            cmvTotalItens += itemCusto * qtd;

            selectedItensList.push({
                item,
                qtd,
                custoUnit: itemCusto,
                subtotalCMV: itemCusto * qtd
            });

            const key = item.id;
            if (!pickingMap[key]) {
                const estoqueAtual = Number(item.estoque_atual ?? 0);
                pickingMap[key] = {
                    key,
                    id: item.id,
                    nome: item.nome,
                    unidade: item.unidade || 'un',
                    quantidade: 0,
                    custo_unit: itemCusto,
                    estoque_atual: estoqueAtual,
                    catalogItem: item,
                    origem_kits: 0,
                    origem_avulso: 0
                };
            }
            pickingMap[key].quantidade = Number((pickingMap[key].quantidade + qtd).toFixed(2));
            pickingMap[key].origem_avulso = Number((pickingMap[key].origem_avulso + qtd).toFixed(2));
        }
    });

    let totalCustoAComprar = 0;
    let totalItensFaltantes = 0;

    Object.values(pickingMap).forEach(item => {
        item.falta = Math.max(0, Number((item.quantidade - item.estoque_atual).toFixed(2)));
        item.sobra = Math.max(0, Number((item.estoque_atual - item.quantidade).toFixed(2)));
        item.custo_a_comprar = item.falta * item.custo_unit;
        item.temEstoque = item.falta === 0;

        if (item.falta > 0) {
            totalItensFaltantes++;
            totalCustoAComprar += item.custo_a_comprar;
        }
    });

    const cmvTotal = cmvTotalKits + cmvTotalItens;
    const totalPecas = totalKitsQtd + totalItensAvulsosQtd;
    const deducoesTotais = impostosTotais + comissoesTotais;
    const lucroLiquidoTotal = faturamentoProjetado - cmvTotalKits - deducoesTotais;
    const margemPonderada = faturamentoProjetado > 0 ? (lucroLiquidoTotal / faturamentoProjetado) * 100 : 0;

    return {
        totalKits: totalKitsQtd,
        totalItensAvulsos: totalItensAvulsosQtd,
        totalPecas,
        cmvTotal,
        cmvTotalKits,
        cmvTotalItens,
        faturamentoProjetado,
        lucroLiquidoTotal,
        margemPonderada,
        impostosTotais,
        comissoesTotais,
        totalItensFaltantes,
        totalCustoAComprar,
        pickingList: Object.values(pickingMap).sort((a, b) => {
            if (a.falta > 0 && b.falta === 0) return -1;
            if (b.falta > 0 && a.falta === 0) return 1;
            return b.quantidade - a.quantidade;
        }),
        selectedKitsList,
        selectedItensList
    };
}

/**
 * Realiza a baixa das matérias-primas no estoque real do catálogo
 */
function darBaixaEstoqueLote() {
    const batch = computeBatchData();
    if (batch.totalPecas === 0) {
        showToast('Nenhum kit ou insumo selecionado no lote para dar baixa.', 'error');
        return;
    }

    openCustomModal(
        'Confirmar Baixa de Produção no Estoque?',
        `Esta ação deduzirá as matérias-primas de ${batch.totalKits} kit(s) e ${batch.totalItensAvulsos} insumo(s) avulso(s) do saldo atual do catálogo. Deseja confirmar?`,
        () => {
            let updatedItems = 0;
            const itensBaixados = [];

            batch.pickingList.forEach(pItem => {
                const catalogItem = appState.itens.find(i => i.id === pItem.id) ||
                    appState.itens.find(i => i.nome === pItem.nome);
                if (catalogItem) {
                    catalogItem.estoque_atual = Math.max(0, Number(((catalogItem.estoque_atual || 0) - pItem.quantidade).toFixed(2)));
                    updatedItems++;
                    itensBaixados.push({
                        item_id: catalogItem.id,
                        nome: catalogItem.nome,
                        unidade: catalogItem.unidade || 'un',
                        quantidade: pItem.quantidade,
                        custo_unitario: pItem.custo_unit,
                        subtotal: Number((pItem.quantidade * pItem.custo_unit).toFixed(2))
                    });
                }
            });

            // Registra no histórico de baixas
            if (!Array.isArray(appState.historico_baixas)) {
                appState.historico_baixas = [];
            }
            appState.historico_baixas.unshift({
                id: generateId('baixa'),
                data: new Date().toISOString(),
                tipo: 'lote',
                motivo: 'Produção de Lote',
                descricao: `Produção de ${batch.totalKits} kit(s) e ${batch.totalItensAvulsos} insumo(s) avulso(s)`,
                itens: itensBaixados,
                estornado: false
            });

            saveState(true);
            if (typeof renderBatchPlanner === 'function') renderBatchPlanner();
            if (typeof renderItensList === 'function') renderItensList();
            if (typeof renderKitsCards === 'function') renderKitsCards();
            showToast(`Baixa concluída em ${updatedItems} insumo(s) e gravada no Histórico!`, 'success');
            return true;
        }
    );
}

/**
 * Abre o modal de compras pré-preenchido com os faltantes ou lança reposição direta
 */
function reporEstoqueFaltantesLote() {
    const batch = computeBatchData();
    const faltantes = batch.pickingList.filter(i => i.falta > 0);
    if (faltantes.length === 0) {
        showToast('Todos os insumos do lote já possuem estoque suficiente!', 'info');
        return;
    }

    if (typeof openNovaCompraModal === 'function') {
        const itensParaCompra = faltantes.map(f => ({
            item_id: f.id,
            quantidade: f.falta,
            custo_unitario: f.custo_unit
        }));
        openNovaCompraModal(itensParaCompra);
        showToast(`Compra pré-preenchida com ${faltantes.length} insumo(s) faltantes!`, 'info');
    }
}

function generateWhatsAppDispatchText() {
    const batch = computeBatchData();
    if (batch.totalPecas === 0) return null;

    let text = `🌸 *LÓTUS — PLANEJAMENTO OPERACIONAL DE BANCADA*\n`;
    text += `📅 Data: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}\n\n`;

    text += `📦 *ITENS PLANEJADOS:*\n`;
    batch.selectedKitsList.forEach(k => {
        const kitName = (k.kit.nome || '').startsWith('Kit') ? k.kit.nome : `Kit ${k.kit.nome}`;
        text += `• ${k.qtd}x ${kitName} (${formatCurrency(k.subtotalVenda)})\n`;
    });
    batch.selectedItensList.forEach(i => {
        text += `• ${i.qtd}x ${i.item.nome} (${formatCurrency(i.subtotalCMV)})\n`;
    });

    text += `\n📊 *MÉTRICAS DO LOTE:*\n`;
    text += `• Total de Peças: ${batch.totalPecas} un\n`;
    text += `• Custo Produção (CMV): ${formatCurrency(batch.cmvTotal)}\n`;
    text += `• Faturamento Previsto: ${formatCurrency(batch.faturamentoProjetado)}\n`;
    text += `• Lucro Líquido Estimado: ${formatCurrency(batch.lucroLiquidoTotal)} (${formatPercent(batch.margemPonderada)})\n`;

    const faltantes = batch.pickingList.filter(i => i.falta > 0);
    if (faltantes.length > 0) {
        text += `\n⚠️ *NECESSIDADE DE REPOSIÇÃO / COMPRAS (${faltantes.length} itens):*\n`;
        faltantes.forEach(f => {
            text += `• Faltam ${formatQty(f.falta, f.unidade)} ${f.unidade} de *${f.nome}* (Est.: ${formatCurrency(f.custo_a_comprar)})\n`;
        });
        text += `💰 Custo Total a Comprar: ${formatCurrency(batch.totalCustoAComprar)}\n`;
    } else {
        text += `\n✅ *Estoque 100% abastecido para produção imediata!*\n`;
    }

    return text;
}

function dispatchBatchWhatsApp() {
    const text = generateWhatsAppDispatchText();
    if (!text) {
        showToast('Selecione kits ou insumos no lote para despachar.', 'error');
        return;
    }
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
    showToast('Despacho gerado! Abra o WhatsApp para enviar.', 'info');
}

function copyBatchFaltantesToClipboard() {
    const batch = computeBatchData();
    const faltantes = batch.pickingList.filter(i => i.falta > 0);
    if (faltantes.length === 0) {
        showToast('Nenhum insumo faltante para copiar!', 'info');
        return;
    }
    let txt = `🌸 Lótus - Insumos Faltantes para Compra (${faltantes.length} itens):\n`;
    faltantes.forEach(f => {
        txt += `• ${formatQty(f.falta, f.unidade)} ${f.unidade} de ${f.nome} (Est.: ${formatCurrency(f.custo_a_comprar)})\n`;
    });
    txt += `Total estimado: ${formatCurrency(batch.totalCustoAComprar)}`;

    navigator.clipboard.writeText(txt).then(() => {
        showToast('Lista de compras copiada para a área de transferência!', 'success');
    }).catch(() => {
        showToast('Erro ao copiar lista.', 'error');
    });
}

/**
 * Exporta o romaneio de separação do lote para planilha CSV
 */
function exportPickingCSV() {
    const batch = computeBatchData();
    if (batch.pickingList.length === 0) {
        showToast('Nenhum insumo a exportar no lote.', 'error');
        return;
    }

    const headers = ['Insumo', 'Unidade', 'Qtd Necessária', 'Estoque Atual', 'Falta / Comprar', 'Sobra em Estoque', 'Custo Unitário (R$)', 'Custo a Repor (R$)', 'Status'];
    const rows = batch.pickingList.map(item => [
        `"${(item.nome || '').replace(/"/g, '""')}"`,
        `"${item.unidade || 'un'}"`,
        item.quantidade,
        item.estoque_atual,
        item.falta,
        item.sobra,
        item.custo_unit.toFixed(2).replace('.', ','),
        item.custo_a_comprar.toFixed(2).replace('.', ','),
        `"${item.falta > 0 ? 'COMPRAR' : 'DISPONIVEL'}"`
    ].join(';'));

    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `lotus_mrp_lote_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Romaneio MRP exportado (.CSV)!', 'success');
}
