/**
 * ============================================================================
 * Sistema Lótus - Galeria de Cards & Gestão de Kits Salvos
 * Arquivo: js/kits-ui.js (< 450 linhas)
 * ============================================================================
 */

function renderKitsCards() {
    const container = document.getElementById('kits-cards-container');
    if (!container) return;

    const searchInput = document.getElementById('filter-kit-search');
    const statusSelect = document.getElementById('filter-kit-status');
    const search = normalizeSearch(searchInput?.value || '');
    const status = statusSelect?.value || 'todas';

    let filtered = appState.kits.filter(kit => {
        if (search && !normalizeSearch(kit.nome).includes(search)) return false;
        if (status !== 'todas') {
            const m = getSavedKitMetrics(kit);
            if (getSemaphoreClassKey(m.margem) !== status) return false;
        }
        return true;
    });

    if (appState.kits.length === 0) {
        container.innerHTML = `
            <div class="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <div class="w-14 h-14 rounded-2xl bg-lotus-soft border flex items-center justify-center mx-auto mb-3">
                    <i data-lucide="boxes" class="w-7 h-7"></i>
                </div>
                <h4 class="font-bold text-base">Nenhum kit comercial cadastrado</h4>
                <p class="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-5">Combine produtos do catálogo com embalagens e etiquetas para criar fichas técnicas congeladas.</p>
                <button type="button" onclick="openKitBuilderModal()" class="px-5 py-2.5 rounded-xl bg-lotus-accent text-white text-xs font-semibold shadow-sm inline-flex items-center gap-2">
                    <i data-lucide="plus" class="w-4 h-4"></i> Criar Primeiro Kit
                </button>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 space-y-3">
                <i data-lucide="search-x" class="w-10 h-10 mx-auto opacity-50"></i>
                <div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Nenhum kit encontrado com este filtro</p>
                    <p class="text-xs text-slate-500 mt-0.5">Tente limpar a busca ou selecionar todas as faixas de margem.</p>
                </div>
                <button type="button" onclick="document.getElementById('filter-kit-search').value = ''; document.getElementById('filter-kit-status').value = 'todas'; renderKitsCards();" class="btn-press px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition">
                    Limpar Filtros
                </button>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    container.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${filtered.map(kit => {
                const m = getSavedKitMetrics(kit);
                const cap = getKitProductionCapacity(kit);
                const div = checkKitSnapshotDivergence(kit);
                const isExpanded = expandedKitCards.has(kit.id);

                return `
                    <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 flex flex-col justify-between hover:border-lotus-accent/60 transition">
                        <div class="space-y-3">
                            <div class="flex items-start justify-between gap-2">
                                <h4 class="font-bold text-base leading-snug">${escapeHtml(kit.nome)}</h4>
                                ${getSemaphoreBadgeHTML(m.margem)}
                            </div>

                            <div class="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center">
                                <div><span class="text-[10px] text-slate-400 block uppercase">Custo (CMV)</span><strong class="text-xs font-bold">${formatCurrency(m.cmv)}</strong></div>
                                <div><span class="text-[10px] text-slate-400 block uppercase">Venda</span><strong class="text-xs font-bold text-lotus-accent">${formatCurrency(m.pv)}</strong></div>
                                <div><span class="text-[10px] text-slate-400 block uppercase">Lucro</span><strong class="text-xs font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}">${formatCurrency(m.lucro)}</strong></div>
                            </div>

                            <div class="grid grid-cols-2 gap-2 p-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 text-xs border border-slate-100 dark:border-slate-800">
                                <div>
                                    <span class="text-[10px] uppercase text-slate-400 block font-semibold">📦 Prontos (Prateleira)</span>
                                    <strong class="text-sm font-bold ${(kit.estoque_pronto || 0) > 0 ? 'text-lotus-accent' : 'text-slate-400'}">${kit.estoque_pronto || 0} un</strong>
                                </div>
                                <div class="text-right">
                                    <span class="text-[10px] uppercase text-slate-400 block font-semibold">🧩 Capacidade Montagem</span>
                                    <strong class="text-sm font-bold ${cap.maxKits > 0 ? 'text-emerald-500' : 'text-amber-500'}">${cap.maxKits} un</strong>
                                </div>
                            </div>

                            ${cap.bottleneckItem ? `
                                <div class="px-2.5 py-1 rounded-lg ${cap.maxKits > 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'} text-[11px] font-medium flex items-center justify-between">
                                    <span class="truncate">⚠️ Gargalo: <strong>${escapeHtml(cap.bottleneckItem.nome || cap.bottleneckItem)}</strong></span>
                                    <span class="shrink-0 text-[10px] ml-1 opacity-80">${cap.bottleneckItem.estoque !== undefined ? `${formatQty(cap.bottleneckItem.estoque, cap.bottleneckItem.unidade)} ${cap.bottleneckItem.unidade}` : ''}</span>
                                </div>
                            ` : ''}

                            <div class="flex items-center justify-between text-xs pt-0.5">
                                <span class="text-slate-400">Markup: <strong>${m.markupMult.toFixed(2)}x</strong></span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="openMontarKitModal('${kit.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center gap-1 transition" title="Montar Kits e Descontar Insumos">
                                        <i data-lucide="hammer" class="w-3 h-3"></i> Montar
                                    </button>
                                    <button type="button" onclick="openBaixarKitProntoModal('${kit.id}')" class="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center gap-1 transition" title="Dar Baixa em Kits Prontos Vendidos">
                                        <i data-lucide="package-minus" class="w-3 h-3"></i> Baixar
                                    </button>
                                </div>
                            </div>

                            ${div.isOutdated ? `
                                <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-600 dark:text-amber-400 flex items-center justify-between gap-2">
                                    <span>${div.outdatedCount} insumo(s) divergente(s)</span>
                                    <button type="button" onclick="syncSavedKitWithCatalog('${kit.id}')" class="font-bold underline hover:no-underline">Sincronizar</button>
                                </div>
                            ` : ''}

                            <div>
                                <button type="button" onclick="toggleKitCardDetails('${kit.id}')" class="text-xs font-medium text-slate-400 hover:text-lotus-accent flex items-center gap-1 transition">
                                    <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5"></i>
                                    ${isExpanded ? 'Ocultar Ficha Técnica' : `Ver Ficha (${kit.itens_snapshot?.length || 0} insumos)`}
                                </button>
                                ${isExpanded ? `
                                    <div class="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5 animate-fade-in">
                                        ${(kit.itens_snapshot || []).map(snap => `
                                            <div class="flex items-center justify-between text-[11px]">
                                                <span class="truncate pr-2">${snap.quantidade}x ${escapeHtml(snap.nome_snapshot)}</span>
                                                <strong class="shrink-0 text-slate-500">${formatCurrency(snap.custo_unitario_snapshot * snap.quantidade)}</strong>
                                            </div>
                                        `).join('')}
                                        ${Number(kit.custo_extra) > 0 ? `
                                            <div class="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/50 dark:border-slate-700/50 text-slate-400">
                                                <span>Mão de Obra / Custo Extra</span>
                                                <strong class="text-slate-700 dark:text-slate-300">${formatCurrency(kit.custo_extra)}</strong>
                                            </div>
                                        ` : ''}
                                    </div>
                                ` : ''}
                            </div>
                        </div>

                        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1.5">
                            <button type="button" onclick="duplicateKit('${kit.id}')" class="btn-press p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition" title="Duplicar Kit (Criar Variação)" aria-label="Duplicar Kit">
                                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" onclick="openKitBuilderModal('${kit.id}')" class="btn-press px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition" aria-label="Editar Kit">
                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Editar
                            </button>
                            <button type="button" onclick="deleteKit('${kit.id}')" class="btn-press p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 text-rose-500 text-xs font-semibold transition" title="Excluir Kit" aria-label="Excluir Kit">
                                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();
}

function toggleKitCardDetails(id) {
    if (expandedKitCards.has(id)) expandedKitCards.delete(id);
    else expandedKitCards.add(id);
    renderKitsCards();
}

function deleteKit(id) {
    const kit = appState.kits.find(k => k.id === id);
    if (!kit) return;

    openCustomModal(
        `Excluir Kit "${kit.nome}"?`,
        'Esta ação removerá permanentemente o kit e sua ficha técnica congelada.',
        () => {
            const removedIdx = appState.kits.findIndex(k => k.id === id);
            const snapshot = JSON.parse(JSON.stringify(kit));
            appState.kits = appState.kits.filter(k => k.id !== id);
            saveState(true);
            renderKitsCards();
            showToast(`Kit "${snapshot.nome}" removido.`, 'info', {
                onUndo: () => {
                    appState.kits.splice(Math.min(removedIdx, appState.kits.length), 0, snapshot);
                    saveState(true);
                    if (typeof refreshAllViews === 'function') refreshAllViews();
                    showToast(`Kit "${snapshot.nome}" restaurado!`);
                }
            });
            return true;
        }
    );
}
