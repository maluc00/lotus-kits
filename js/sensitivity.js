/**
 * ============================================================================
 * Sistema Lótus - Killer Feature: Raio-X de Sensibilidade (Grafo de Dependências)
 * Projeta o impacto em cascata de alterações de custo de insumos nos Kits salvos
 * ============================================================================
 */

const SEMAPHORE_RANK = {
    critica: 0,
    atencao: 1,
    ideal: 2,
    excelente: 3
};

/**
 * Cruza um insumo alterado com todos os kits dependentes e projeta o impacto
 * @param {string} itemId - ID do insumo editado
 * @param {number} novoCusto - Novo custo unitário proposto (R$)
 * @param {string} [novoNome] - Nome atualizado do insumo
 * @param {string} [novaUnidade] - Unidade atualizada do insumo
 * @returns {Object|null} Relatório de sensibilidade ou null se nenhum kit for afetado
 */
function analyzeItemCostSensitivity(itemId, novoCusto, novoNome, novaUnidade) {
    const itemOriginal = appState.itens.find(i => i.id === itemId);
    if (!itemOriginal) return null;

    const custoAntigoCatalogo = Number(itemOriginal.custo) || 0;
    const custoNovoNum = Math.max(0, Number(novoCusto) || 0);

    const affectedKits = [];

    appState.kits.forEach(kit => {
        const snapList = Array.isArray(kit.itens_snapshot) ? kit.itens_snapshot : [];
        const targetSnap = snapList.find(s => s.item_id === itemId);
        if (!targetSnap) return;

        const custoSnapAntigo = Number(targetSnap.custo_unitario_snapshot) || 0;
        // Se o novo custo é idêntico ao snapshot já gravado no kit, não há impacto financeiro
        if (Math.abs(custoSnapAntigo - custoNovoNum) < 0.001) return;

        const qtdNoKit = Math.max(0, Number(targetSnap.quantidade) || 0);
        const mAntiga = getSavedKitMetrics(kit);

        // Soma dos demais insumos do kit (excluindo o insumo alterado)
        const cmvOutrosInsumos = snapList.reduce((acc, s) => {
            if (s.item_id === itemId) return acc;
            return acc + ((Number(s.custo_unitario_snapshot) || 0) * (Number(s.quantidade) || 0));
        }, 0);

        const novoCmvInsumos = cmvOutrosInsumos + (qtdNoKit * custoNovoNum);
        const mProjetada = calculateKitMetrics({
            precoVenda: kit.preco_venda,
            cmvInsumos: novoCmvInsumos,
            custoExtra: kit.custo_extra || 0,
            tipoComissao: kit.tipo_comissao || 'percentual',
            valorComissao: kit.valor_comissao || 0
        });

        const faixaAntiga = getSemaphoreClassKey(mAntiga.margem);
        const faixaProjetada = getSemaphoreClassKey(mProjetada.margem);
        const caiuDeFaixa = SEMAPHORE_RANK[faixaProjetada] < SEMAPHORE_RANK[faixaAntiga];

        const sug = suggestPriceByTargetMargin({
            cmvTotal: mProjetada.cmv,
            targetMarginPct: mAntiga.margem,
            tipoComissao: kit.tipo_comissao || 'percentual',
            valorComissao: kit.valor_comissao || 0
        });

        affectedKits.push({
            kitId: kit.id,
            kitNome: kit.nome,
            precoVendaAtual: mAntiga.pv,
            quantidadeInsumoNoKit: qtdNoKit,
            unidade: novaUnidade || targetSnap.unidade || 'un',
            custoInsumoSnapshotAntigo: custoSnapAntigo,
            custoInsumoNovo: custoNovoNum,
            cmvAntigo: mAntiga.cmv,
            cmvProjetado: mProjetada.cmv,
            deltaCMV: mProjetada.cmv - mAntiga.cmv,
            lucroAntigo: mAntiga.lucro,
            lucroProjetado: mProjetada.lucro,
            margemAntiga: mAntiga.margem,
            margemProjetada: mProjetada.margem,
            deltaMargemPontos: mProjetada.margem - mAntiga.margem,
            faixaAntiga,
            faixaProjetada,
            caiuDeFaixa,
            precoSugeridoManterMargem: sug.feasible ? sug.precoSugerido : mAntiga.pv
        });
    });

    if (affectedKits.length === 0) return null;

    const variacaoPct = custoAntigoCatalogo > 0
        ? ((custoNovoNum - custoAntigoCatalogo) / custoAntigoCatalogo) * 100
        : 0;

    return {
        itemId,
        itemNome: novoNome || itemOriginal.nome,
        novaUnidade: novaUnidade || itemOriginal.unidade || 'un',
        custoCatalogoAntigo: custoAntigoCatalogo,
        custoCatalogoNovo: custoNovoNum,
        variacaoPercentualInsumo: variacaoPct,
        affectedKits
    };
}

/**
 * Aplica a atualização de snapshot em massa nos kits selecionados pelo usuário
 */
function applyMassSnapshotUpdate(report, selectedKitIds, updateSalePrices = false) {
    if (!report || !Array.isArray(selectedKitIds) || selectedKitIds.length === 0) return 0;

    const idSet = new Set(selectedKitIds);
    let updatedKitsCount = 0;

    appState.kits.forEach(kit => {
        if (!idSet.has(kit.id)) return;
        const sim = report.affectedKits.find(a => a.kitId === kit.id);
        if (!sim) return;

        (kit.itens_snapshot || []).forEach(snap => {
            if (snap.item_id === report.itemId) {
                snap.custo_unitario_snapshot = report.custoCatalogoNovo;
                snap.nome_snapshot = report.itemNome;
                snap.unidade = report.novaUnidade;
            }
        });

        kit.custo_total_gravado = computeKitItemsCMV(kit.itens_snapshot) + (Number(kit.custo_extra) || 0);

        if (updateSalePrices && sim.precoSugeridoManterMargem > 0) {
            kit.preco_venda = Number(sim.precoSugeridoManterMargem.toFixed(2));
        }
        updatedKitsCount++;
    });

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return updatedKitsCount;
}

/**
 * Abre o Modal Interativo do Raio-X de Sensibilidade
 */
function openSensitivityModal(report) {
    return new Promise((resolve) => {
        activePromptResolve = resolve;
        const backdrop = document.getElementById('prompt-modal-backdrop');
        const container = document.getElementById('prompt-modal-content');
        if (!backdrop || !container || !report) {
            resolve({ action: 'catalog_only', selectedIds: [] });
            return;
        }

        container.classList.remove('max-w-md');
        container.classList.add('max-w-2xl');

        const isIncrease = report.custoCatalogoNovo > report.custoCatalogoAntigo;
        const diffSign = isIncrease ? '+' : '';
        const downgradedCount = report.affectedKits.filter(k => k.caiuDeFaixa).length;

        const rowsHtml = report.affectedKits.map(k => {
            const deltaCmvSign = k.deltaCMV >= 0 ? '+' : '';
            const deltaMargemSign = k.deltaMargemPontos >= 0 ? '+' : '';
            return `
                <label class="block p-3.5 rounded-xl border ${k.caiuDeFaixa ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'} cursor-pointer hover:border-pink-500/40 transition space-y-2">
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <input type="checkbox" name="sens-kit-check" value="${escapeHtml(k.kitId)}" checked
                                class="rounded border-slate-300 text-pink-600 focus:ring-pink-500 w-4 h-4 shrink-0">
                            <div class="min-w-0">
                                <p class="font-bold text-xs sm:text-sm truncate">${escapeHtml(k.kitNome)}</p>
                                <span class="text-[11px] text-slate-400">Usa ${formatQty(k.quantidadeInsumoNoKit, k.unidade)} ${escapeHtml(k.unidade)} deste insumo</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${k.caiuDeFaixa ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 whitespace-nowrap">⚠️ Caiu de Faixa</span>` : ''}
                            ${getSemaphoreBadgeHTML(k.margemProjetada)}
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px]">
                        <div>
                            <span class="text-slate-400 block">CMV do Kit</span>
                            <span class="font-semibold">${formatCurrency(k.cmvAntigo)} &rarr; <strong>${formatCurrency(k.cmvProjetado)}</strong> (${deltaCmvSign}${formatCurrency(k.deltaCMV)})</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">Margem (PV ${formatCurrency(k.precoVendaAtual)})</span>
                            <span class="font-semibold">${formatPercent(k.margemAntiga)} &rarr; <strong class="${k.deltaMargemPontos < 0 ? 'text-rose-500' : 'text-emerald-500'}">${formatPercent(k.margemProjetada)}</strong> (${deltaMargemSign}${k.deltaMargemPontos.toFixed(1)} p.p.)</span>
                        </div>
                        <div class="text-right">
                            <span class="text-slate-400 block">PV Sugerido (Manter ${formatPercent(k.margemAntiga)})</span>
                            <span class="font-bold text-lotus-accent">${formatCurrency(k.precoSugeridoManterMargem)}</span>
                        </div>
                    </div>
                </label>
            `;
        }).join('');

        container.innerHTML = `
            <div class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="w-10 h-10 rounded-xl bg-lotus-soft border flex items-center justify-center shrink-0">
                        <i data-lucide="activity" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0 flex-1">
                        <h4 class="font-bold text-base">Raio-X de Sensibilidade — Impacto em Cascata</h4>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            O insumo <strong>${escapeHtml(report.itemNome)}</strong> mudou de <strong>${formatCurrency(report.custoCatalogoAntigo)}</strong> para <strong>${formatCurrency(report.custoCatalogoNovo)}</strong> (${diffSign}${report.variacaoPercentualInsumo.toFixed(1)}%) e afeta <strong>${report.affectedKits.length} kit(s)</strong>${downgradedCount > 0 ? `, sendo que <strong>${downgradedCount}</strong> sofre(m) queda de faixa no semáforo` : ''}.
                        </p>
                    </div>
                </div>

                <div class="max-h-64 overflow-y-auto space-y-2.5 pr-1">
                    ${rowsHtml}
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onclick="resolveSensitivityAction('catalog_only')" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition">
                        Apenas Catálogo (Congelar Kits)
                    </button>
                    <button type="button" onclick="resolveSensitivityAction('update_snapshots')" class="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 hover:opacity-90 text-white text-xs font-semibold transition">
                        Atualizar Custos nos Kits
                    </button>
                    <button type="button" onclick="resolveSensitivityAction('update_both')" class="px-3.5 py-2 rounded-xl bg-lotus-accent text-xs font-bold shadow-sm transition">
                        Atualizar Custos + Reajustar Preços
                    </button>
                </div>
            </div>
        `;

        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
        if (window.lucide) window.lucide.createIcons();
    });
}

function resolveSensitivityAction(actionType) {
    const checks = Array.from(document.querySelectorAll('input[name="sens-kit-check"]:checked'));
    const selectedIds = checks.map(c => c.value);
    closePromptModal({ action: actionType, selectedIds });
}

/**
 * Processa em fila os relatórios de sensibilidade gerados por compras ou edições em lote
 */
async function runSensitivityQueue(reports = []) {
    if (!Array.isArray(reports) || reports.length === 0) return;

    for (const report of reports) {
        const decision = await openSensitivityModal(report);
        if (!decision) continue;

        if (decision.action === 'update_snapshots') {
            const count = applyMassSnapshotUpdate(report, decision.selectedIds, false);
            if (typeof showToast === 'function') {
                showToast(`Custos congelados atualizados em ${count} kit(s) para "${report.itemNome}"!`);
            }
        } else if (decision.action === 'update_both') {
            const count = applyMassSnapshotUpdate(report, decision.selectedIds, true);
            if (typeof showToast === 'function') {
                showToast(`Custos e preços sugeridos aplicados em ${count} kit(s) para "${report.itemNome}"!`);
            }
        } else if (typeof showToast === 'function') {
            showToast(`Custo de "${report.itemNome}" atualizado no catálogo (snapshots mantidos congelados).`, 'info');
        }
    }
}

