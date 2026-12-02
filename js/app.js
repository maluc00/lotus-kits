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

    // 2. Carrega dados e configurações do LocalStorage
    loadState();

    // 3. Atualiza indicadores visuais da barra lateral e contadores
    refreshGlobalIndicators();

    // 4. Inicializa valor do imposto na calculadora de bancada
    const calcImp = document.getElementById('calc-imposto');
    if (calcImp) {
        calcImp.value = appState.config.aliquota_imposto;
    }

    // 5. Abre a aba inicial (Calculadora de Bancada)
    switchTab('calc');

    // 6. Atalhos de Teclado Globais (Desktop Power User)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (typeof closeAnyOpenModal === 'function') {
                closeAnyOpenModal();
            }
            return;
        }

        // Ctrl/Cmd + 1..5: Troca de Abas
        if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '5') {
            const tabs = ['calc', 'itens', 'kits', 'historico', 'config'];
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
                historico: 'history-search-input'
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
            if (typeof activeTab !== 'undefined' && activeTab !== 'calc') {
                switchTab('calc');
                return;
            }
            window.Capacitor.Plugins.App.exitApp();
        });
    }

    // 8. Checagem passiva de atualização no Android/Web após 6 segundos
    setTimeout(() => {
        if (typeof checkForAppUpdates === 'function') {
            checkForAppUpdates(false);
        }
    }, 6000);

    console.log('%c 🌸 Lótus %c Inicializado com sucesso! (Argon Runtime) ', 'background:#ec4899;color:#fff;font-weight:bold;padding:4px 8px;border-radius:4px;', 'color:#ec4899;');
});
