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

    // 6. Tecla Escape fecha qualquer modal aberto (Prompt, Sensibilidade ou Confirmação)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (typeof closeAnyOpenModal === 'function') {
                closeAnyOpenModal();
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
