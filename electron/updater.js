/**
 * MÓDULO DE AUTO-UPDATE SILENCIOSO — SISTEMA LÓTUS (VELOPACK + GITHUB RELEASES)
 * Gerencia eventos de ciclo de vida de instalação/atualização Windows (.exe)
 * e busca silenciosa de deltas em background preservando integralmente o localStorage.
 */

const REPO_RELEASES_URL = 'https://github.com/maluc00/lotus-kits/releases/latest/download';

let velopackModule = null;
try {
    // Carrega o runtime nativo Velopack caso instalado no pacote de distribuição
    velopackModule = require('velopack');
} catch (err) {
    velopackModule = null;
}

/**
 * Deve ser invocado no início absoluto do processo main.js antes de app.whenReady().
 * Intercepta flags de instalação/desinstalação/atualização rápida do Velopack.
 */
function handleVelopackStartupEvents() {
    if (!velopackModule || !velopackModule.VelopackApp) return false;
    try {
        velopackModule.VelopackApp.build().run();
        return true;
    } catch (err) {
        console.warn('[Lótus Updater] Execução em modo desenvolvimento ou portátil:', err.message);
        return false;
    }
}

/**
 * Verifica, baixa deltas em background e agenda o swap binário para o próximo reinício
 * sem interromper o trabalho de bancada nem tocar na pasta %APPDATA% (localStorage intacto).
 */
async function checkForSilentUpdates(mainWindow, customReleaseUrl) {
    if (!velopackModule || !velopackModule.UpdateManager) {
        return { status: 'UNAVAILABLE', reason: 'Runtime portátil ou ambiente de desenvolvimento' };
    }

    const feedUrl = customReleaseUrl || process.env.LOTUS_UPDATE_URL || REPO_RELEASES_URL;

    try {
        const manager = new velopackModule.UpdateManager(feedUrl);
        if (!manager.isInstalled()) {
            return { status: 'PORTABLE_MODE' };
        }

        const updateInfo = await manager.checkForUpdatesAsync();
        if (!updateInfo) {
            return { status: 'UP_TO_DATE' };
        }

        // Faz o download silencioso do pacote delta (.nupkg) em background
        await manager.downloadUpdatesAsync(updateInfo);

        // Notifica discretamente a janela de renderização se estiver ativa
        if (mainWindow && !mainWindow.isDestroyed()) {
            const targetVer = updateInfo.TargetFullRelease ? updateInfo.TargetFullRelease.Version : 'nova versão';
            mainWindow.webContents.executeJavaScript(
                `if (typeof showToast === 'function') { showToast('Atualização Lótus (${targetVer}) baixada! Será aplicada ao reiniciar.', 'info'); }`
            ).catch(() => {});
        }

        // Agenda a aplicação automática quando o usuário fechar o aplicativo
        manager.waitExitThenApplyUpdates(updateInfo, true, false);
        return { status: 'DOWNLOADED_PENDING_RESTART', updateInfo };
    } catch (err) {
        console.warn('[Lótus Updater] Falha silenciosa ao checar atualizações:', err.message);
        return { status: 'ERROR', error: err.message };
    }
}

module.exports = {
    handleVelopackStartupEvents,
    checkForSilentUpdates
};

