/**
 * PROCESSO PRINCIPAL DESKTOP WINDOWS — SISTEMA LÓTUS (ARGON RUNTIME)
 */
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const { handleVelopackStartupEvents, checkForSilentUpdates } = require('./updater');

// Intercepta eventos de instalação/atualização rápida do Velopack antes de iniciar a UI
handleVelopackStartupEvents();

const gotTheLock = app.requestSingleInstanceLock();
let mainWindow = null;

if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    function createWindow() {
        const iconPath = path.join(__dirname, '../icon.ico');

        mainWindow = new BrowserWindow({
            width: 1320,
            height: 860,
            minWidth: 980,
            minHeight: 650,
            title: 'Lótus | Precificação, Ficha Técnica & Planejamento de Lotes',
            icon: iconPath,
            backgroundColor: '#090d16',
            autoHideMenuBar: true,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: false,
                spellcheck: false
            }
        });

        Menu.setApplicationMenu(null);

        const indexPath = path.join(__dirname, '../index.html');
        mainWindow.loadFile(indexPath);

        // Checa atualizações silenciosas em background 8 segundos após carregar a janela
        mainWindow.webContents.once('did-finish-load', () => {
            setTimeout(() => {
                checkForSilentUpdates(mainWindow);
            }, 8000);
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
