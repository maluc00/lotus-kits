/**
 * ============================================================================
 * Sistema Lótus - Navegação de Abas, Indicadores Globais & Notificações Toast
 * ============================================================================
 */

var activeTab = 'calc';

const tabTitles = {
    calc: 'Calculadora de Bancada',
    itens: 'Catálogo de Insumos',
    kits: 'Construtor de Kits',
    historico: 'Histórico de Movimentações',
    config: 'Configurações'
};

/**
 * Alterna as abas do workspace aplicando o acento dinâmico do Lótus
 */
function switchTab(tabId) {
    activeTab = tabId;

    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));

    const target = document.getElementById(`tab-${tabId}`);
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('animate-fade-in');
    }

    // Botões da Sidebar Desktop
    document.querySelectorAll('.nav-btn-desk').forEach(btn => {
        btn.className = 'nav-btn-desk w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60';
    });
    const activeDesk = document.getElementById(`nav-desk-${tabId}`);
    if (activeDesk) {
        activeDesk.className = 'nav-btn-desk w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all bg-lotus-accent shadow-sm';
    }

    // Botões da Barra Inferior Mobile
    document.querySelectorAll('.nav-btn-mob').forEach(btn => {
        btn.className = 'nav-btn-mob flex flex-col items-center justify-center min-h-[44px] px-2 py-1 gap-0.5 text-[11px] font-medium transition-all text-slate-500 dark:text-slate-400 btn-press';
    });
    const activeMob = document.getElementById(`nav-mob-${tabId}`);
    if (activeMob) {
        activeMob.className = 'nav-btn-mob flex flex-col items-center justify-center min-h-[44px] px-2 py-1 gap-0.5 text-[11px] font-bold transition-all text-lotus-accent bg-lotus-soft border btn-press';
    }

    const subTitle = document.getElementById('mobile-header-subtitle');
    if (subTitle) {
        subTitle.textContent = tabTitles[tabId] || '';
    }

    const mobCfgBtn = document.getElementById('nav-mob-header-config');
    if (mobCfgBtn) {
        mobCfgBtn.className = tabId === 'config'
            ? 'btn-press relative min-w-[40px] min-h-[40px] rounded-xl bg-lotus-soft border text-lotus-accent flex items-center justify-center transition'
            : 'btn-press relative min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition';
    }

    // Gatilhos de renderização por aba
    if (tabId === 'calc') {
        if (typeof runQuickCalc === 'function') runQuickCalc();
        if (typeof renderWorkbenchPulse === 'function') renderWorkbenchPulse();
        if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
    }
    if (tabId === 'itens' && typeof renderItensList === 'function') {
        renderItensList();
    }
    if (tabId === 'kits') {
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderDraftKitTable === 'function') renderDraftKitTable();
        if (typeof updateKitPreview === 'function') updateKitPreview();
        if (typeof renderKitTargetMarginButtons === 'function') renderKitTargetMarginButtons();
        if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    }
    if (tabId === 'historico' && typeof renderHistoryView === 'function') {
        renderHistoryView();
    }
    if (tabId === 'config' && typeof loadConfigForm === 'function') {
        loadConfigForm();
    }

    if (typeof syncLotusThemeControlsUI === 'function') {
        syncLotusThemeControlsUI();
    }
    if (window.lucide) {
        lucide.createIcons();
    }
}

/**
 * Alias de compatibilidade para botão de tema no header/sidebar
 */
function toggleTheme() {
    if (typeof cycleLotusBaseMode === 'function') {
        cycleLotusBaseMode();
    } else if (typeof cycleLotusMode === 'function') {
        cycleLotusMode();
    }
}

/**
 * Atualiza indicadores globais (sidebar, mobile headers, contadores e alerta de estoque)
 */
function refreshGlobalIndicators() {
    const taxFormatted = formatPercent(appState.config.aliquota_imposto);

    const sideTax = document.getElementById('sidebar-tax-display');
    if (sideTax) sideTax.textContent = taxFormatted;

    const mobTax = document.getElementById('mobile-tax-display');
    if (mobTax) mobTax.textContent = taxFormatted;

    const kitTaxPrev = document.getElementById('kit-prev-tax-rate');
    if (kitTaxPrev) kitTaxPrev.textContent = taxFormatted;

    const f = appState.config.faixas_margem;
    const sideIdeal = document.getElementById('sidebar-ideal-display');
    if (sideIdeal) sideIdeal.textContent = `${f.atencao}% a ${f.ideal}%`;

    const lowStockCount = appState.itens.filter(i => Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5)).length;
    const badgeItens = document.getElementById('badge-count-itens');
    if (badgeItens) {
        badgeItens.textContent = appState.itens.length;
        badgeItens.title = lowStockCount > 0 ? `${lowStockCount} insumo(s) em estoque baixo` : 'Total de insumos';
    }

    const lowStockDot = document.getElementById('low-stock-nav-dot');
    if (lowStockDot) {
        if (lowStockCount > 0) {
            lowStockDot.classList.remove('hidden');
            lowStockDot.title = `${lowStockCount} insumo(s) com estoque baixo!`;
        } else {
            lowStockDot.classList.add('hidden');
        }
    }

    const badgeKits = document.getElementById('badge-count-kits');
    if (badgeKits) badgeKits.textContent = appState.kits.length;
}

/**
 * Atualiza todas as visualizações em tempo real
 */
function refreshAllViews() {
    refreshGlobalIndicators();
    if (typeof runQuickCalc === 'function') runQuickCalc();
    if (typeof renderItensList === 'function') renderItensList();
    if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
    if (typeof renderDraftKitTable === 'function') renderDraftKitTable();
    if (typeof updateKitPreview === 'function') updateKitPreview();
    if (typeof renderKitTargetMarginButtons === 'function') renderKitTargetMarginButtons();
    if (typeof renderKitsCards === 'function') renderKitsCards();
    if (typeof renderWorkbenchPulse === 'function') renderWorkbenchPulse();
    if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
    if (typeof renderHistoryView === 'function') renderHistoryView();
    if (typeof renderDatabaseDiagnostics === 'function') renderDatabaseDiagnostics();
}

/**
 * Emite micro-vibração sensorial (Haptic Feedback) em dispositivos móveis
 */
function triggerHaptic(pattern = 15) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(pattern); } catch (e) {}
    }
}

/**
 * Sistema de Notificações Toast
 */
function showToast(message, type = 'success', options = null) {
    triggerHaptic(type === 'error' ? [30, 40, 30] : 15);

    const hasUndo = Boolean(options && typeof options.onUndo === 'function');
    if (typeof window !== 'undefined') {
        if (hasUndo) {
            let consumed = false;
            window.__lastToastUndo = () => {
                if (consumed) return;
                consumed = true;
                window.__lastToastUndo = null;
                options.onUndo();
            };
        } else {
            window.__lastToastUndo = null;
        }
    }

    const duration = hasUndo ? 6000 : 3200;

    let container = document.getElementById('toast-container');
    if (!container) {
        const singleToast = document.getElementById('toast');
        if (singleToast) {
            const msgEl = document.getElementById('toast-message');
            if (msgEl) msgEl.textContent = message;
            singleToast.classList.remove('hidden');
            singleToast.classList.add('flex');
            clearTimeout(window.__lotusToastTimer);
            window.__lotusToastTimer = setTimeout(() => {
                singleToast.classList.add('hidden');
                singleToast.classList.remove('flex');
            }, duration);
            return;
        }
        return;
    }

    const toast = document.createElement('div');
    const colors = {
        success: 'bg-slate-900 dark:bg-slate-800 border-emerald-500/50 text-emerald-400',
        info: 'bg-slate-900 dark:bg-slate-800 border-pink-500/50 text-pink-400',
        error: 'bg-slate-900 dark:bg-slate-800 border-rose-500/50 text-rose-400'
    };

    const iconName = type === 'error' ? 'alert-octagon' : (type === 'info' ? 'sparkles' : 'check-circle-2');
    const undoBtnHtml = hasUndo
        ? `<button type="button" data-toast-undo class="btn-press px-2.5 py-1 rounded-lg bg-lotus-accent text-white text-[11px] font-bold shrink-0">Desfazer</button>`
        : '';

    toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs font-medium text-white transition-all duration-200 animate-fade-in ${colors[type] || colors.success}`;
    toast.innerHTML = `
        <i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i>
        <span class="text-slate-100 flex-1 leading-tight">${escapeHtml(message)}</span>
        ${undoBtnHtml}
    `;

    if (hasUndo && typeof toast.querySelector === 'function') {
        const undoBtn = toast.querySelector('[data-toast-undo]');
        if (undoBtn) {
            undoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.__lastToastUndo) window.__lastToastUndo();
                toast.remove();
            });
        }
    }

    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-x-2');
        setTimeout(() => toast.remove(), 250);
    }, duration);
}
