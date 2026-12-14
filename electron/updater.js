/**
 * ============================================================================
 * MÓDULO DE AUTO-UPDATE DESKTOP — SISTEMA LÓTUS (ELECTRON-UPDATER + GITHUB)
 * Substitui o antigo stub Velopack pelo updater oficial do electron-builder.
 * Preserva integralmente %APPDATA% e localStorage durante atualizações.
 * Arquivo: electron/updater.js (< 150 linhas)
 * ============================================================================
 */
const { app } = require('electron');

let autoUpdater = null;
try {
    ({ autoUpdater } = require('electron-updater'));
} catch (err) {
    autoUpdater = null;
}

let updaterWindow = null;
let lastDownloadedVersion = null;
let updaterInitialized = false;
let prepareQuitCallback = null;

function emitStatus(payload) {
    if (updaterWindow && !updaterWindow.isDestroyed()) {
        updaterWindow.webContents.send('lotus:update-status', payload);
    }
}

function initDesktopUpdater(mainWindow, onPrepareQuit = null) {
    updaterWindow = mainWindow;
    if (typeof onPrepareQuit === 'function') prepareQuitCallback = onPrepareQuit;
    if (!autoUpdater || updaterInitialized) return false;
    updaterInitialized = true;

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
        emitStatus({ status: 'checking' });
    });

    autoUpdater.on('update-available', (info) => {
        emitStatus({
            status: 'available',
            version: info?.version || '',
            notes: info?.releaseNotes || ''
        });
    });

    autoUpdater.on('update-not-available', (info) => {
        emitStatus({
            status: 'up-to-date',
            version: info?.version || app.getVersion()
        });
    });

    autoUpdater.on('download-progress', (progress) => {
        emitStatus({
            status: 'progress',
            percent: Number(progress?.percent || 0)
        });
    });

    autoUpdater.on('update-downloaded', (info) => {
        lastDownloadedVersion = info?.version || '';
        emitStatus({
            status: 'downloaded',
            version: lastDownloadedVersion
        });
    });

    autoUpdater.on('error', (err) => {
        emitStatus({
            status: 'error',
            error: err?.message || 'Erro ao verificar atualização'
        });
    });

    return true;
}

async function checkForDesktopUpdates() {
    if (!app.isPackaged) {
        return { status: 'DEV_MODE', version: app.getVersion() };
    }
    if (process.env.PORTABLE_EXECUTABLE_DIR) {
        return { status: 'PORTABLE_MODE', version: app.getVersion() };
    }
    if (!autoUpdater) {
        return { status: 'UNAVAILABLE', version: app.getVersion() };
    }
    if (lastDownloadedVersion) {
        return { status: 'DOWNLOADED', version: lastDownloadedVersion };
    }

    try {
        const res = await autoUpdater.checkForUpdates();
        const remoteVer = res?.updateInfo?.version;
        if (remoteVer && remoteVer !== app.getVersion()) {
            return { status: 'AVAILABLE', version: remoteVer };
        }
        return { status: 'UP_TO_DATE', version: app.getVersion() };
    } catch (err) {
        console.warn('[Lótus Updater] Falha ao checar atualizações:', err.message);
        return { status: 'ERROR', error: err.message };
    }
}

function quitAndInstallUpdate() {
    if (!autoUpdater || !lastDownloadedVersion) return false;
    setImmediate(() => {
        try { app.releaseSingleInstanceLock(); } catch (e) {}
        autoUpdater.quitAndInstall(false, true);
        if (typeof prepareQuitCallback === 'function') {
            try { prepareQuitCallback(); } catch (e) {}
        }
        setTimeout(() => {
            app.exit(0);
        }, 250);
    });
    return true;
}

module.exports = {
    initDesktopUpdater,
    checkForDesktopUpdates,
    quitAndInstallUpdate
};
