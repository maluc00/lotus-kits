/**
 * PROCESSO PRINCIPAL DESKTOP WINDOWS — SISTEMA LÓTUS (ARGON RUNTIME)
 * Gerencia janela nativa, preload IPC e auto-update via GitHub Releases
 */
const { app, BrowserWindow, shell, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const {
    initDesktopUpdater,
    checkForDesktopUpdates,
    quitAndInstallUpdate
} = require('./updater');

const gotTheLock = app.requestSingleInstanceLock();
let mainWindow = null;
let isQuittingForUpdate = false;

if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    function registerIpcHandlers() {
        ipcMain.handle('lotus:get-version', () => app.getVersion());
        ipcMain.handle('lotus:check-updates', () => checkForDesktopUpdates());
        ipcMain.handle('lotus:install-update', () => quitAndInstallUpdate());
    }

    function createWindow() {
        const iconPath = path.join(__dirname, '../icon.ico');

        mainWindow = new BrowserWindow({
            width: 1320,
            height: 860,
            minWidth: 980,
            minHeight: 650,
            title: 'Lótus - CRM',
            icon: iconPath,
            backgroundColor: '#090d16',
            autoHideMenuBar: true,
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: false,
                spellcheck: false
            }
        });

        Menu.setApplicationMenu(null);

        const indexPath = path.join(__dirname, '../index.html');
        mainWindow.loadFile(indexPath);

        initDesktopUpdater(mainWindow, () => {
            isQuittingForUpdate = true;
            try { app.releaseSingleInstanceLock(); } catch (e) {}
            BrowserWindow.getAllWindows().forEach(win => {
                if (!win.isDestroyed()) win.destroy();
            });
        });

        mainWindow.webContents.on('will-prevent-unload', (event) => {
            if (isQuittingForUpdate) {
                event.preventDefault();
                return;
            }
            const choice = dialog.showMessageBoxSync(mainWindow, {
                type: 'question',
                buttons: ['Continuar no Lótus', 'Sair sem salvar'],
                defaultId: 0,
                cancelId: 0,
                title: 'Alterações pendentes no Estoque',
                message: 'Existem ajustes +/- pendentes no Estoque que ainda não foram confirmados.',
                detail: 'Se fechar agora, esses ajustes não salvos serão descartados.'
            });
            if (choice === 1) {
                event.preventDefault();
            }
        });

        mainWindow.webContents.setWindowOpenHandler(({ url }) => {
            if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
                shell.openExternal(url);
                return { action: 'deny' };
            }
            return { action: 'allow' };
        });

        mainWindow.webContents.on('will-navigate', (event, url) => {
            if (url.startsWith('http:') || url.startsWith('https:')) {
                event.preventDefault();
                shell.openExternal(url);
            }
        });

        mainWindow.on('closed', () => {
            mainWindow = null;
        });
    }

    app.whenReady().then(() => {
        registerIpcHandlers();
        createWindow();

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow();
            }
        });
    });

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });
}
