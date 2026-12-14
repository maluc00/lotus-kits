/**
 * ============================================================================
 * Sistema Lótus - Ponto de Entrada, Bootstrap & Integração Nativa (Argon)
 * ============================================================================
 */

window.addEventListener('DOMContentLoaded', () => {
    // 1. Inicializa o Motor de Temas e Acentos Lótus (lotus_theme)
    if (typeof initLotusTheme === 'function') {
        initLotusTheme();
    }

    // 2. Carrega dados e configurações do LocalStorage e fotos offline (IndexedDB)
    loadState();
    if (typeof initMediaStore === 'function') initMediaStore();

    // 3. Atualiza indicadores visuais da barra lateral e contadores
    refreshGlobalIndicators();

    // 4. Inicializa valor do imposto na calculadora de bancada
    const calcImp = document.getElementById('calc-imposto');
    if (calcImp) {
        calcImp.value = appState.config.aliquota_imposto;
    }

    // 5. Abre a aba inicial (Dashboard Lótus)
    switchTab('dashboard');

    // 6. Atalhos de Teclado Globais (Desktop Power User)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (typeof closeAnyOpenModal === 'function') {
                closeAnyOpenModal();
            }
            return;
        }

        // Alt+1 / Alt+2 quando Central Ctrl+K aberta: troca entre Calc Flutuante e Ações
        const quickBd = document.getElementById('quick-menu-backdrop');
        if (quickBd && !quickBd.classList.contains('hidden') && e.altKey && (e.key === '1' || e.key === '2')) {
            e.preventDefault();
            if (typeof switchQuickMenuTab === 'function') switchQuickMenuTab(e.key === '1' ? 'calc' : 'actions');
            return;
        }

        // Ctrl/Cmd + 1..7: Troca de Abas alinhada à Sidebar (AGENTS.md §7)
        if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '7') {
            const tabs = ['dashboard', 'calc', 'historico', 'kits', 'itens', 'clientes', 'config'];
            const targetTab = tabs[parseInt(e.key, 10) - 1];
            if (targetTab && typeof switchTab === 'function') {
                e.preventDefault();
                switchTab(targetTab);
            }
            return;
        }

        // Ctrl/Cmd + K: Abre ou fecha a Central Flutuante (Calc + Ações)
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
            e.preventDefault();
            if (typeof toggleQuickMenu === 'function') {
                toggleQuickMenu('calc');
            }
            return;
        }

        // Ctrl/Cmd + F: Foca na busca local da aba ativa
        if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
            const searchMap = {
                itens: 'catalog-search',
                kits: 'filter-kit-search',
                historico: 'history-search-input',
                clientes: 'clients-search-input'
            };
            const activeInputId = searchMap[typeof activeTab !== 'undefined' ? activeTab : ''];
            if (activeInputId) {
                const inputEl = document.getElementById(activeInputId);
                if (inputEl) {
                    e.preventDefault();
                    inputEl.focus();
                    if (inputEl.select) inputEl.select();
                }
            }
        }
    });

    // 7. Suporte nativo ao botão Voltar no Android (Capacitor)
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        window.Capacitor.Plugins.App.addListener('backButton', () => {
            if (typeof closeAnyOpenModal === 'function' && closeAnyOpenModal()) {
                return;
            }
            if (typeof activeTab !== 'undefined' && activeTab !== 'dashboard') {
                switchTab('dashboard');
                return;
            }
            window.Capacitor.Plugins.App.exitApp();
        });
    }

    // 8. Proteção contra perda acidental de ajustes +/- pendentes no Estoque (Achado #15)
    window.addEventListener('beforeunload', (e) => {
        if (typeof hasPendingStockAdjustments === 'function' && hasPendingStockAdjustments()) {
            e.preventDefault();
            e.returnValue = '';
        }
    });

    // 9. Checagem passiva de atualização no Android/Web após 6 segundos
    setTimeout(() => {
        if (typeof checkForAppUpdates === 'function') {
            checkForAppUpdates(false);
        }
    }, 6000);

    console.log('%c 🌸 Lótus %c Inicializado com sucesso! (Argon Runtime) ', 'background:#ec4899;color:#fff;font-weight:bold;padding:4px 8px;border-radius:4px;', 'color:#ec4899;');
});
