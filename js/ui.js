/**
 * ============================================================================
 * Sistema Lótus - Navegação de Abas, Indicadores Globais & Notificações Toast
 * ============================================================================
 */

var activeTab = 'dashboard';

const tabTitles = {
    dashboard: 'Dashboard',
    calc: 'Calculadora de Bancada',
    historico: 'Vendas & Fluxo',
    kits: 'Produtos & Kits',
    itens: 'Estoque & Insumos',
    clientes: 'Clientes (CRM)',
    config: 'Configurações'
};

/**
 * Alterna as abas do workspace aplicando o acento dinâmico do Lótus
 */
function switchTab(tabId) {
    if (typeof closeAllLotusMenus === 'function') closeAllLotusMenus();
    if (activeTab === 'itens' && tabId !== 'itens' && typeof hasPendingStockAdjustments === 'function' && hasPendingStockAdjustments()) {
        const qtd = getPendingStockChangesList().length;
        if (typeof showToast === 'function') showToast(`Você tem ${qtd} ajuste(s) pendente(s) no Estoque (ainda não salvos).`, 'info');
    }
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
            ? 'btn-press relative min-w-[44px] min-h-[44px] rounded-xl bg-lotus-soft border text-lotus-accent flex items-center justify-center transition'
            : 'btn-press relative min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition';
    }

    const mobItensBtn = document.getElementById('nav-mob-header-itens');
    if (mobItensBtn) {
        mobItensBtn.className = tabId === 'itens'
            ? 'btn-press relative min-w-[44px] min-h-[44px] rounded-xl bg-lotus-soft border text-lotus-accent flex items-center justify-center transition'
            : 'btn-press relative min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition';
    }

    // Gatilhos de renderização por aba
    if (tabId === 'dashboard' && typeof renderDashboardShell === 'function') {
        renderDashboardShell();
    }
    if (tabId === 'clientes') {
        if (typeof renderClientesView === 'function') renderClientesView();
        else if (typeof renderClientesShell === 'function') renderClientesShell();
    }
    if (tabId === 'calc') {
        if (typeof initCalcCockpitUI === 'function') initCalcCockpitUI();
        if (typeof runQuickCalc === 'function') runQuickCalc();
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

    const lowStockCount = appState.itens.filter(i => typeof isLowStock === 'function' ? isLowStock(i) : (Number(i.estoque_minimo ?? 5) > 0 && Number(i.estoque_atual ?? 0) <= Number(i.estoque_minimo ?? 5))).length;
    const badgeItens = document.getElementById('badge-count-itens');
    if (badgeItens) {
        badgeItens.textContent = appState.itens.length;
        badgeItens.title = lowStockCount > 0 ? `${lowStockCount} insumo(s) em estoque baixo` : 'Total de insumos';
    }

    ['low-stock-nav-dot', 'low-stock-mob-dot'].forEach(dotId => {
        const dotEl = document.getElementById(dotId);
        if (!dotEl) return;
        if (lowStockCount > 0) {
            dotEl.classList.remove('hidden');
            dotEl.title = `${lowStockCount} insumo(s) com estoque baixo!`;
        } else {
            dotEl.classList.add('hidden');
        }
    });

    const avulsosCount = (appState.itens || []).filter(i => Boolean(i.vendavel_avulso)).length;
    const badgeKits = document.getElementById('badge-count-kits');
    if (badgeKits) badgeKits.textContent = (appState.kits || []).length + avulsosCount;

    const badgeClientes = document.getElementById('badge-count-clientes');
    if (badgeClientes) badgeClientes.textContent = (appState.clientes || []).length;
}

/**
 * Atualiza indicadores globais e apenas a visualização da aba ativa (evita custo em abas ocultas)
 */
function refreshAllViews() {
    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    refreshGlobalIndicators();
    const cur = typeof activeTab !== 'undefined' ? activeTab : 'dashboard';
    if (cur === 'dashboard' && typeof renderDashboardShell === 'function') {
        renderDashboardShell();
    } else if (cur === 'clientes') {
        if (typeof renderClientesView === 'function') renderClientesView();
        else if (typeof renderClientesShell === 'function') renderClientesShell();
    } else if (cur === 'calc') {
        if (typeof initCalcCockpitUI === 'function') initCalcCockpitUI();
        if (typeof runQuickCalc === 'function') runQuickCalc();
        if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
    } else if (cur === 'itens' && typeof renderItensList === 'function') {
        renderItensList();
    } else if (cur === 'kits') {
        if (typeof populateKitInsumosSelect === 'function') populateKitInsumosSelect();
        if (typeof renderDraftKitTable === 'function') renderDraftKitTable();
        if (typeof updateKitPreview === 'function') updateKitPreview();
        if (typeof renderKitTargetMarginButtons === 'function') renderKitTargetMarginButtons();
        if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
        if (typeof renderKitsCards === 'function') renderKitsCards();
    } else if (cur === 'historico' && typeof renderHistoryView === 'function') {
        renderHistoryView();
    } else if (cur === 'config' && typeof renderDatabaseDiagnostics === 'function') {
        renderDatabaseDiagnostics();
    }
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

/**
 * Fecha todos os menus popover ⋯ abertos (exceto exceptId, se informado)
 */
function closeAllLotusMenus(exceptId = null) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    document.querySelectorAll('.lotus-menu-popover:not(.hidden)').forEach(el => {
        if (exceptId && el.id === exceptId) return;
        el.classList.add('hidden');
    });
    document.querySelectorAll('[data-lotus-menu-trigger]').forEach(btn => {
        const targetId = btn.getAttribute('data-lotus-menu-trigger');
        btn.setAttribute('aria-expanded', exceptId && targetId === exceptId ? 'true' : 'false');
    });
}

/**
 * Alterna a exibição de um menu popover ⋯ garantindo exclusividade e ARIA
 */
function toggleLotusMenu(menuId, event) {
    if (event && typeof event.stopPropagation === 'function') {
        event.stopPropagation();
    }
    if (typeof document === 'undefined') return;
    const menu = document.getElementById(menuId);
    if (!menu) return;

    const wasHidden = menu.classList.contains('hidden');
    closeAllLotusMenus(wasHidden ? menuId : null);

    const trigger = document.querySelector(`[data-lotus-menu-trigger="${menuId}"]`);
    if (wasHidden) {
        menu.classList.remove('is-upward');
        menu.classList.remove('hidden');
        if (typeof menu.getBoundingClientRect === 'function' && typeof window !== 'undefined' && window.innerHeight) {
            if (menu.getBoundingClientRect().bottom > window.innerHeight - 16) {
                menu.classList.add('is-upward');
            }
        }
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
    } else {
        menu.classList.add('hidden');
        menu.classList.remove('is-upward');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }
}

/**
 * Constrói um botão ⋯ + popover padronizado para divulgação progressiva em cards/linhas
 */
function buildLotusOverflowMenu(menuId, items = [], options = {}) {
    const safeId = escapeHtml(String(menuId || 'lotus-menu'));
    const validItems = (items || []).filter(Boolean);
    if (validItems.length === 0) return '';

    const itemsHtml = validItems.map(item => {
        const divider = item.dividerBefore ? '<div class="lotus-menu-divider"></div>' : '';
        const iconHtml = item.icon ? `<i data-lucide="${escapeHtml(item.icon)}" class="w-3.5 h-3.5 shrink-0"></i>` : '';
        const dangerCls = item.danger ? ' is-danger' : '';
        return `${divider}<button type="button" role="menuitem" onclick="closeAllLotusMenus(); ${item.onclick}" class="lotus-menu-item${dangerCls}">${iconHtml}<span>${escapeHtml(item.label || '')}</span></button>`;
    }).join('');

    const ariaLabel = escapeHtml(options.ariaLabel || 'Mais ações');
    const title = escapeHtml(options.title || 'Mais ações');
    return `
        <div class="lotus-menu-wrap">
            <button type="button" class="lotus-btn-ghost lotus-menu-trigger" data-lotus-menu-trigger="${safeId}" aria-haspopup="menu" aria-expanded="false" aria-label="${ariaLabel}" title="${title}" onclick="toggleLotusMenu('${safeId}', event)">
                <i data-lucide="more-horizontal" class="w-4 h-4"></i>
            </button>
            <div id="${safeId}" role="menu" class="lotus-menu-popover hidden" onclick="event.stopPropagation()">${itemsHtml}</div>
        </div>`;
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', () => closeAllLotusMenus());
    document.addEventListener('keydown', (e) => {
        if (e && e.key === 'Escape') closeAllLotusMenus();
    });
}

function openMobileActionSheet() {
    if (typeof document === 'undefined') return false;
    const bd = document.getElementById('mobile-action-sheet-backdrop');
    if (!bd) return false;
    const itemBtn = (icon, label, sub, onclick) => `
        <button type="button" onclick="closeMobileActionSheet(); ${onclick}" class="btn-press w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:border-lotus-accent border border-slate-200/70 dark:border-slate-800 text-left transition">
            <div class="w-9 h-9 rounded-xl bg-lotus-soft border flex items-center justify-center text-lotus-accent shrink-0"><i data-lucide="${icon}" class="w-4 h-4"></i></div>
            <div class="min-w-0 flex-1"><strong class="block text-xs font-bold text-slate-900 dark:text-white">${label}</strong><span class="block text-[11px] text-slate-400 truncate">${sub}</span></div>
        </button>`;
    bd.innerHTML = `
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-4 space-y-2.5 shadow-2xl animate-modal-in">
            <div class="flex items-center justify-between pb-1">
                <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Ações Rápidas</span>
                <button type="button" onclick="closeMobileActionSheet()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white" aria-label="Fechar"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            ${itemBtn('receipt', 'Nova Venda', 'Registrar pedido multi-item', 'openNovaVendaModal()')}
            ${itemBtn('shopping-bag', 'Nova Compra', 'Entrada de insumos no estoque', 'openNovaCompraModal()')}
            ${itemBtn('user-plus', 'Novo Cliente', 'Cadastrar cliente no CRM', 'openClientModal()')}
            ${itemBtn('calculator', 'Calculadora & Busca', 'Abrir calculadora flutuante (Ctrl+K)', "openQuickMenu('calc')")}
        </div>`;
    bd.classList.remove('hidden');
    bd.classList.add('flex');
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
    return true;
}

function closeMobileActionSheet() {
    if (typeof document === 'undefined') return false;
    const bd = document.getElementById('mobile-action-sheet-backdrop');
    if (!bd) return false;
    bd.classList.add('hidden');
    bd.classList.remove('flex');
    bd.innerHTML = '';
    return true;
}
