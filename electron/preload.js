/**
 * ============================================================================
 * PRELOAD BRIDGE — SISTEMA LÓTUS DESKTOP (ELECTRON)
 * Expõe apenas o contrato seguro window.lotusDesktop (contextIsolation: true)
 * ============================================================================
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lotusDesktop', {
    isDesktop: true,
    platform: process.platform,
    isPortable: Boolean(process.env.PORTABLE_EXECUTABLE_DIR),
    getVersion: () => ipcRenderer.invoke('lotus:get-version'),
    checkUpdates: () => ipcRenderer.invoke('lotus:check-updates'),
    installUpdate: () => ipcRenderer.invoke('lotus:install-update'),
    onUpdateStatus: (callback) => {
        if (typeof callback !== 'function') return () => {};
        const handler = (_event, payload) => callback(payload);
        ipcRenderer.on('lotus:update-status', handler);
        return () => ipcRenderer.removeListener('lotus:update-status', handler);
    }
});
