/**
 * ============================================================================
 * Sistema Lótus - Aba 3 (Core): Domínio de Kits, Capacidade & Divergência BOM
 * ============================================================================
 */

var draftKitItems = []; // [{ item_id, nome_snapshot, custo_unitario_snapshot, quantidade, unidade }]
var kitComissaoType = 'percentual';
var kitFilterSearch = '';
var kitFilterStatus = 'todas';
var kitSortOrder = 'nome-asc';
var expandedKitCards = new Set();

/**
 * Calcula quantos kits completos podem ser montados hoje com o estoque atual do catálogo
 * @returns {{ maxKits: number, bottleneckItem: string|null }}
 */
function getKitProductionCapacity(kit) {
    const items = kit?.itens_snapshot || [];
    if (items.length === 0) return { maxKits: 0, bottleneckItem: null };

    let minPossible = Infinity;
    let bottleneck = null;

    items.forEach(snap => {
        const qtdReq = Number(snap.quantidade) || 0;
        if (qtdReq <= 0) return;

        const catItem = appState.itens.find(i => i.id === snap.item_id) ||
            appState.itens.find(i => i.nome === snap.nome_snapshot);
        const estDisp = Number(catItem?.estoque_atual ?? 0);
        const possible = Math.floor(estDisp / qtdReq);

        if (possible < minPossible) {
            minPossible = possible;
            bottleneck = {
                nome: snap.nome_snapshot || catItem?.nome || 'Insumo',
                estoque: estDisp,
                consumo: qtdReq,
                unidade: snap.unidade || catItem?.unidade || 'un'
            };
        }
    });

    return {
        maxKits: minPossible === Infinity ? 0 : Math.max(0, minPossible),
        bottleneckItem: bottleneck
    };
}

/**
 * Verifica se o snapshot congelado de um kit salvo diverge dos custos vigentes no catálogo
 * @returns {{ isOutdated: boolean, deltaCMV: number, outdatedCount: number }}
 */
function checkKitSnapshotDivergence(kit) {
    const items = kit?.itens_snapshot || [];
    let deltaCMV = 0;
    let outdatedCount = 0;

    items.forEach(snap => {
        const catItem = appState.itens.find(i => i.id === snap.item_id);
        if (!catItem) return;
        const catCost = Number(catItem.custo) || 0;
        const snapCost = Number(snap.custo_unitario_snapshot) || 0;
        const diff = catCost - snapCost;
        if (Math.abs(diff) >= 0.005) {
            outdatedCount++;
            deltaCMV += diff * (Number(snap.quantidade) || 0);
        }
    });

    return {
        isOutdated: outdatedCount > 0,
        deltaCMV,
        outdatedCount
    };
}

/**
 * Sincroniza diretamente o snapshot de um kit salvo com os custos atuais do catálogo (1-Click)
 */
function syncSavedKitWithCatalog(kitId) {
    const kit = appState.kits.find(k => k.id === kitId);
    if (!kit) return;

    let count = 0;
    (kit.itens_snapshot || []).forEach(snap => {
        const catItem = appState.itens.find(i => i.id === snap.item_id);
        if (catItem) {
            snap.custo_unitario_snapshot = Number(catItem.custo);
            snap.nome_snapshot = catItem.nome;
            snap.unidade = catItem.unidade || 'un';
            count++;
        }
    });

    kit.custo_total_gravado = computeKitItemsCMV(kit.itens_snapshot) + (Number(kit.custo_extra) || 0);
    saveState(true);
    if (typeof renderKitsCards === 'function') renderKitsCards();
    showToast(`Ficha técnica de "${kit.nome}" atualizada com os custos vigentes!`, 'info');
}

/**
 * Retorna o CMV total do rascunho atual no Construtor (insumos + custo extra)
 */
function getDraftKitCMV() {
    const rawCMV = computeKitItemsCMV(draftKitItems);
    const custoExtraInput = document.getElementById('kit-custo-extra');
    const custoExtra = Math.max(0, Number(custoExtraInput ? custoExtraInput.value : 0) || 0);
    return rawCMV + custoExtra;
}

/**
 * Atualiza todos os itens do rascunho com os preços mais recentes do catálogo
 */
function syncDraftWithCurrentCatalog() {
    if (draftKitItems.length === 0) {
        showToast('Nenhum insumo no rascunho para sincronizar.', 'info');
        return;
    }

    let updatedCount = 0;
    draftKitItems.forEach(draft => {
        const catItem = appState.itens.find(i => i.id === draft.item_id);
        if (catItem) {
            draft.custo_unitario_snapshot = Number(catItem.custo);
            draft.nome_snapshot = catItem.nome;
            draft.unidade = catItem.unidade || 'un';
            updatedCount++;
        }
    });

    if (typeof renderDraftKitTable === 'function') renderDraftKitTable();
    if (typeof updateKitPreview === 'function') updateKitPreview();
    showToast(`${updatedCount} insumo(s) sincronizado(s) com o catálogo!`, 'info');
}

/**
 * Exporta os Kits cadastrados com métricas para planilha Excel / CSV (UTF-8 BOM)
 */
function exportKitsCSV() {
    if (appState.kits.length === 0) {
        showToast('Nenhum kit cadastrado para exportar.', 'error');
        return;
    }

    const headers = ['ID', 'Nome do Kit', 'Preço de Venda (R$)', 'CMV Insumos (R$)', 'Mão de Obra / Extra (R$)', 'CMV Total (R$)', 'Tipo Comissão', 'Comissão (R$)', 'Imposto (R$)', 'Lucro Líquido (R$)', 'Margem Real (%)', 'Markup (%)', 'Capacidade Estoque Atual'];
    const rows = appState.kits.map(kit => {
        const m = getSavedKitMetrics(kit);
        const cap = getKitProductionCapacity(kit);

        return [
            `"${kit.id}"`,
            `"${(kit.nome || '').replace(/"/g, '""')}"`,
            m.pv.toFixed(2).replace('.', ','),
            m.cmvInsumos.toFixed(2).replace('.', ','),
            m.custoExtra.toFixed(2).replace('.', ','),
            m.cmv.toFixed(2).replace('.', ','),
            `"${kit.tipo_comissao || 'percentual'}"`,
            m.comissaoReais.toFixed(2).replace('.', ','),
            m.impostoReais.toFixed(2).replace('.', ','),
            m.lucro.toFixed(2).replace('.', ','),
            m.margem.toFixed(1).replace('.', ','),
            m.markupPct.toFixed(1).replace('.', ','),
            cap.maxKits
        ].join(';');
    });

    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const filename = `lotus_kits_${new Date().toISOString().slice(0, 10)}.csv`;
    if (typeof saveOrShareTextFile === 'function') {
        saveOrShareTextFile({ filename, content: csvContent, mimeType: 'text/csv;charset=utf-8;', title: 'Kits Comerciais Lótus' });
    } else {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }
    showToast('Planilha de kits exportada (.CSV)!', 'success');
}

/**
 * Calcula o capital imobilizado total (Insumos soltos + Kits prontos em prateleira)
 */
function computeInventoryCapitalBreakdown() {
    const itens = Array.isArray(appState.itens) ? appState.itens : [];
    const kits = Array.isArray(appState.kits) ? appState.kits : [];
    const insumos = itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * Math.max(0, Number(i.estoque_atual) || 0)), 0);
    const kitsProntos = kits.reduce((acc, k) => {
        const qty = Math.max(0, Number(k.estoque_pronto) || 0);
        if (qty <= 0) return acc;
        const unitCmv = (typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(k.itens_snapshot) : Number(k.custo_total_gravado || 0)) + Math.max(0, Number(k.custo_extra) || 0);
        return acc + (unitCmv * qty);
    }, 0);
    return {
        insumos: Number(insumos.toFixed(2)),
        kitsProntos: Number(kitsProntos.toFixed(2)),
        total: Number((insumos + kitsProntos).toFixed(2))
    };
}

