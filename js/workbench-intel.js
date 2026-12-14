/**
 * ============================================================================
 * Sistema Lótus - Inteligência de Bancada
 * Faixa de Pulso Compacta, Presets de Comissão & Histórico de Custos
 * Arquivo: js/workbench-intel.js (< 210 linhas)
 * ============================================================================
 */

const COMMISSION_PRESETS = [
    { label: 'Balcão 0%', tipo: 'percentual', valor: 0 },
    { label: 'Cartão 4%', tipo: 'percentual', valor: 4 },
    { label: 'Loja 10%', tipo: 'percentual', valor: 10 },
    { label: 'Mkt 18%', tipo: 'percentual', valor: 18 }
];

function getWorkbenchPulseStats() {
    const itens = Array.isArray(appState.itens) ? appState.itens : [];
    const kits = Array.isArray(appState.kits) ? appState.kits : [];
    const lowStockCount = itens.filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5))).length;
    const outdatedKitsCount = kits.filter(k => typeof checkKitSnapshotDivergence === 'function' && checkKitSnapshotDivergence(k).isOutdated).length;
    const readyKitsTotal = kits.reduce((acc, k) => acc + Math.max(0, Number(k.estoque_pronto || 0)), 0);

    let backupDays = null;
    if (appState.last_backup_export) {
        const dt = new Date(appState.last_backup_export);
        if (!Number.isNaN(dt.getTime())) {
            backupDays = Math.max(0, Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24)));
        }
    }
    const backupOk = backupDays !== null && backupDays < 7;
    return { lowStockCount, outdatedKitsCount, readyKitsTotal, backupDays, backupOk };
}

function openPulseAction(type) {
    if (type === 'criticos') {
        if (typeof switchTab === 'function') switchTab('itens');
        if (typeof setCatalogCategory === 'function') setCatalogCategory('ESTOQUE_BAIXO');
    } else if (type === 'defasados') {
        const stats = getWorkbenchPulseStats();
        if (typeof switchTab === 'function') switchTab('kits');
        if (stats.outdatedKitsCount > 0 && typeof showToast === 'function') {
            showToast(`${stats.outdatedKitsCount} kit(s) com custo defasado — clique em Sincronizar no card.`, 'info');
        }
    } else if (type === 'prateleira') {
        if (typeof switchTab === 'function') switchTab('kits');
    } else if (type === 'backup') {
        if (typeof switchTab === 'function') switchTab('config');
    }
}

function renderWorkbenchPulse() {
    const container = document.getElementById('workbench-pulse-bar');
    if (!container) return;

    const s = getWorkbenchPulseStats();
    const pillCls = 'btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-lotus-accent/60 transition shadow-sm whitespace-nowrap shrink-0';

    container.innerHTML = `
        <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="openPulseAction('criticos')" class="${pillCls}">
                <span class="w-2 h-2 rounded-full ${s.lowStockCount > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}"></span>
                <span class="text-slate-500 dark:text-slate-400">Estoque:</span>
                <strong class="${s.lowStockCount > 0 ? 'text-amber-500' : 'text-emerald-500'}">${s.lowStockCount > 0 ? `${s.lowStockCount} crítico(s)` : 'Em dia'}</strong>
            </button>
            <button type="button" onclick="openPulseAction('defasados')" class="${pillCls}">
                <i data-lucide="refresh-cw" class="w-3 h-3 ${s.outdatedKitsCount > 0 ? 'text-amber-500' : 'text-slate-400'}"></i>
                <span class="text-slate-500 dark:text-slate-400">Kits:</span>
                <strong class="${s.outdatedKitsCount > 0 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-200'}">${s.outdatedKitsCount > 0 ? `${s.outdatedKitsCount} defasado(s)` : 'Sincronizados'}</strong>
            </button>
            <button type="button" onclick="openPulseAction('prateleira')" class="${pillCls}">
                <i data-lucide="boxes" class="w-3 h-3 text-lotus-accent"></i>
                <span class="text-slate-500 dark:text-slate-400">Prateleira:</span>
                <strong class="text-lotus-accent">${s.readyKitsTotal} pronto(s)</strong>
            </button>
            <button type="button" onclick="openPulseAction('backup')" class="${pillCls}">
                <span class="w-2 h-2 rounded-full ${s.backupOk ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}"></span>
                <span class="text-slate-500 dark:text-slate-400">Backup:</span>
                <strong class="${s.backupOk ? 'text-emerald-500' : 'text-rose-500'}">${s.backupOk ? `Há ${s.backupDays}d` : (s.backupDays === null ? 'Pendente' : `Há ${s.backupDays}d`)}</strong>
            </button>
        </div>
    `;
    if (window.lucide) window.lucide.createIcons();
}

function renderCommissionPresetsUI() {
    const channels = typeof getSalesChannels === 'function' ? getSalesChannels() : COMMISSION_PRESETS;
    const renderChips = (target) => channels.map(p => {
        const fixo = Math.max(0, Number(p.taxa_fixa) || 0);
        return `<button type="button" onclick="applyCommissionPreset('${target}', '${p.tipo || 'percentual'}', ${Number(p.valor) || 0}, ${fixo})" class="btn-press px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-lotus-soft hover:text-lotus-accent text-[11px] font-semibold text-slate-500 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 transition whitespace-nowrap">${escapeHtml(p.label)}</button>`;
    }).join('');

    const calcEl = document.getElementById('calc-commission-presets');
    if (calcEl) calcEl.innerHTML = renderChips('calc') + `<button type="button" onclick="if(typeof openChannelsManagerModal==='function') openChannelsManagerModal()" class="btn-press px-2 py-1 rounded-lg text-[11px] font-semibold text-lotus-accent hover:bg-lotus-soft transition whitespace-nowrap" title="Configurar canais e taxas"><i data-lucide="settings-2" class="w-3 h-3 inline mr-0.5"></i>Gerenciar</button>`;
    const kitEl = document.getElementById('kit-commission-presets');
    if (kitEl) kitEl.innerHTML = renderChips('kit');
    const popEl = document.getElementById('pop-commission-presets');
    if (popEl) popEl.innerHTML = renderChips('popup');
    if (window.lucide) window.lucide.createIcons();
}

function applyCommissionPreset(target, tipo, valor, taxaFixa = 0) {
    if (target === 'calc') {
        const inp = document.getElementById('calc-comissao');
        if (inp) inp.value = String(valor);
        if (typeof setCalcTaxaFixa === 'function') setCalcTaxaFixa(taxaFixa);
        if (typeof setCalcComissaoType === 'function') setCalcComissaoType(tipo);
        else if (typeof runQuickCalc === 'function') runQuickCalc();
    } else if (target === 'kit') {
        const inp = document.getElementById('kit-comissao-val') || document.getElementById('kit-comissao');
        if (inp) inp.value = String(valor);
        if (typeof setKitComissaoType === 'function') setKitComissaoType(tipo);
        else if (typeof updateKitPreview === 'function') updateKitPreview();
    } else if (target === 'popup') {
        const inp = document.getElementById('pop-calc-comissao');
        if (inp) inp.value = String(valor);
        if (typeof setPopupComissaoType === 'function') setPopupComissaoType(tipo);
        else if (typeof runPopupCalc === 'function') runPopupCalc();
    }
}

function recordItemCostHistory(item, novoCusto, origem = 'Edição Manual', compraId = null) {
    if (!item) return;
    const prev = Number(item.custo) || 0;
    const next = Math.max(0, Number(novoCusto) || 0);
    if (Math.abs(prev - next) < 0.001) return;
    if (!Array.isArray(item.historico_custos)) item.historico_custos = [];
    const entry = {
        data: new Date().toISOString(),
        custo_anterior: prev,
        custo_novo: next,
        origem
    };
    if (compraId) entry.compra_id = compraId;
    item.historico_custos.unshift(entry);
    if (item.historico_custos.length > 25) item.historico_custos = item.historico_custos.slice(0, 25);
}

function openItemCostHistoryModal(itemId) {
    const item = appState.itens.find(i => i.id === itemId);
    if (!item) return;
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const logs = Array.isArray(item.historico_custos) ? item.historico_custos : [];
    const maxCost = Math.max(Number(item.custo) || 1, ...logs.map(l => Math.max(l.custo_anterior || 0, l.custo_novo || 0)));

    const listHtml = logs.length === 0
        ? `<div class="py-6 text-center text-xs text-slate-400">Nenhuma alteração de custo registrada ainda para este insumo.<br>Quando o custo mudar por edição ou compra, o histórico aparecerá aqui.</div>`
        : logs.map(l => {
            const diff = l.custo_novo - l.custo_anterior;
            const pct = l.custo_anterior > 0 ? ((diff / l.custo_anterior) * 100).toFixed(1) : '0.0';
            const barW = Math.max(8, Math.round((l.custo_novo / maxCost) * 100));
            const dtStr = new Date(l.data).toLocaleDateString('pt-BR');
            return `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(l.origem || 'Atualização')}</span>
                        <span class="text-[11px] text-slate-400">${dtStr}</span>
                    </div>
                    <div class="flex items-center justify-between">
                        <span>${formatCurrency(l.custo_anterior)} &rarr; <strong>${formatCurrency(l.custo_novo)}</strong></span>
                        <span class="font-bold ${diff > 0 ? 'text-rose-500' : 'text-emerald-500'}">${diff > 0 ? '+' : ''}${pct}%</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-lotus-accent rounded-full" style="width:${barW}%"></div></div>
                </div>`;
        }).join('');

    container.classList.remove('max-w-md', 'max-w-xl', 'max-w-2xl');
    container.classList.add('max-w-lg');
    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                    <h4 class="font-bold text-base truncate">Histórico de Custo: ${escapeHtml(item.nome)}</h4>
                    <p class="text-xs text-slate-400">Custo atual no catálogo: <strong class="text-lotus-accent">${formatCurrency(item.custo)}/${escapeHtml(item.unidade || 'un')}</strong></p>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="p-1.5 rounded-lg text-slate-400 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="max-h-72 overflow-y-auto space-y-2 pr-1">${listHtml}</div>
            <div class="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="closePromptModal(null)" class="btn-press px-4 py-2 rounded-xl bg-lotus-accent text-white text-xs font-bold">Fechar</button>
            </div>
        </div>
    `;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

// ==========================================
// Calculadora Lateral Acoplável (Ao Lado de Formulários)
// ==========================================
var sideCalcDocked = false;
var sideCalcAttachedSlotId = null;

function _getActiveSideCalcFormType() {
    if (typeof document === 'undefined') return null;
    const promptBd = document.getElementById('prompt-modal-backdrop');
    if (promptBd && !promptBd.classList.contains('hidden') && document.getElementById('lotus-prompt-field-custo')) return 'insumo';
    const kitBd = document.getElementById('kit-builder-modal-backdrop');
    if (kitBd && !kitBd.classList.contains('hidden')) return 'kit';
    return null;
}

function _getTargetSideCalcSlot() {
    const type = _getActiveSideCalcFormType();
    if (type === 'insumo') return document.getElementById('prompt-side-calc-slot');
    if (type === 'kit') return document.getElementById('kit-side-calc-slot');
    return null;
}

function isSideCalcAttachedOpen() {
    if (!sideCalcAttachedSlotId || typeof document === 'undefined') return false;
    const slot = document.getElementById(sideCalcAttachedSlotId);
    return Boolean(slot && !slot.classList.contains('hidden'));
}

function _setAttachedChrome(attached) {
    if (typeof document === 'undefined') return;
    const tabAct = document.getElementById('btn-quick-tab-actions');
    const footer = document.getElementById('quick-menu-footer');
    if (tabAct && tabAct.style) tabAct.style.display = attached ? 'none' : '';
    if (footer && footer.style) footer.style.display = attached ? 'none' : '';
}

function detachSideCalcFromSlot() {
    if (typeof document === 'undefined') return;
    const bd = document.getElementById('quick-menu-backdrop');
    const panel = document.getElementById('quick-menu-panel');
    if (bd && panel && panel.parentNode !== bd && typeof bd.appendChild === 'function') {
        bd.appendChild(panel);
    }
    ['prompt-side-calc-slot', 'kit-side-calc-slot'].forEach(id => {
        const s = document.getElementById(id);
        if (s) { s.classList.add('hidden'); s.classList.remove('flex'); }
    });
    sideCalcAttachedSlotId = null;
    _setAttachedChrome(false);
    syncSideCalcToggleButtons();
}

function syncSideCalcToggleButtons() {
    if (typeof document === 'undefined') return;
    const activeDock = isSideCalcAttachedOpen();
    document.querySelectorAll('[data-side-calc-toggle]').forEach(btn => {
        btn.className = activeDock
            ? 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border border-lotus-accent bg-lotus-accent text-white shadow-sm transition shrink-0'
            : 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-lotus-accent hover:text-lotus-accent transition shrink-0';
    });
    const headerToggle = document.getElementById('btn-quick-dock-toggle');
    if (headerToggle) {
        headerToggle.style.display = _getActiveSideCalcFormType() ? '' : 'none';
        headerToggle.innerHTML = activeDock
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
    const slot = sideCalcDocked ? _getTargetSideCalcSlot() : null;

    if (sideCalcDocked && slot && panel) {
        if (bd) { bd.classList.add('hidden'); bd.classList.remove('flex'); }
        if (panel.parentNode !== slot && typeof slot.appendChild === 'function') slot.appendChild(panel);
        slot.classList.remove('hidden');
        slot.classList.add('flex');
        sideCalcAttachedSlotId = slot.id;
        panel.className = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-[390px] max-w-[390px] max-h-[90vh] flex flex-col shadow-xl animate-modal-in overflow-hidden';
        _setAttachedChrome(true);
    } else {
        detachSideCalcFromSlot();
        if (bd) {
            const isVis = !bd.classList.contains('hidden');
            bd.className = `${isVis ? 'flex' : 'hidden'} fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm items-end sm:items-center justify-center p-0 sm:p-4 no-print`;
        }
        if (panel) {
            panel.className = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[86vh] flex flex-col shadow-2xl animate-modal-in overflow-hidden';
        }
    }
    syncSideCalcToggleButtons();
    if (window.lucide) window.lucide.createIcons();
}

function syncSideCalcOnQuickMenuOpen() {
    if (!_getActiveSideCalcFormType()) setSideCalcDocked(false, false);
    else if (!isSideCalcAttachedOpen()) syncSideCalcToggleButtons();
}

function toggleSideCalcDock() {
    if (isSideCalcAttachedOpen()) {
        if (typeof setLotusUiPref === 'function') setLotusUiPref('side_calc_dock', false);
        detachSideCalcFromSlot();
        return;
    }
    if (typeof openQuickMenu === 'function') openQuickMenu('calc');
    setSideCalcDocked(true, true);
    if (_getActiveSideCalcFormType()) pullFormToSideCalc(true);
}

function toggleSideCalcDockMode() {
    if (isSideCalcAttachedOpen()) {
        setSideCalcDocked(false, true);
        const bd = document.getElementById('quick-menu-backdrop');
        if (bd) { bd.classList.remove('hidden'); bd.classList.add('flex'); }
        syncSideCalcToggleButtons();
        return;
    }
    if (!_getActiveSideCalcFormType()) return;
    setSideCalcDocked(true, true);
    pullFormToSideCalc(true);
}

function syncSideCalcWithActiveForm(isOpening = false) {
    const formType = _getActiveSideCalcFormType();
    if (!formType) {
        detachSideCalcFromSlot();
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
