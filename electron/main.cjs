const { app, BrowserWindow, ipcMain, nativeImage, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

app.setName('CIMA');
if (process.platform === 'win32') {
    app.setAppUserModelId('com.cima.app');
}

process.env.CIMA_ELECTRON = '1';
process.env.CIMA_USER_DATA_DIR = app.getPath('userData');

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
let mainWindow = null;
let serverInstance = null;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            if (!mainWindow.isVisible()) mainWindow.show();
            mainWindow.focus();
        }
    });
}

function findExistingFile(candidates) {
    for (const candidate of candidates) {
        if (candidate && fs.existsSync(candidate)) {
            return candidate;
        }
    }
    return null;
}

function setupPersistentUserData() {
    const userDataDir = app.getPath('userData');
    fs.mkdirSync(userDataDir, { recursive: true });
    process.env.CIMA_USER_DATA_DIR = userDataDir;

    const userDbPath = process.env.CIMA_DB_PATH?.trim()
        ? path.resolve(process.env.CIMA_DB_PATH.trim())
        : path.join(userDataDir, 'cima.db');
    const userEnvPath = process.env.CIMA_ENV_PATH?.trim()
        ? path.resolve(process.env.CIMA_ENV_PATH.trim())
        : path.join(userDataDir, '.env');

    fs.mkdirSync(path.dirname(userDbPath), { recursive: true });
    fs.mkdirSync(path.dirname(userEnvPath), { recursive: true });

    const baseDirs = [
        process.env.PORTABLE_EXECUTABLE_DIR,
        path.dirname(process.execPath),
    ].filter(Boolean);

    if (!fs.existsSync(userDbPath)) {
        const dbCandidates = [];
        for (const baseDir of baseDirs) {
            dbCandidates.push(
                path.join(baseDir, 'cima.db'),
                path.resolve(baseDir, '..', 'server', 'cima.db'),
                path.resolve(baseDir, 'CIMA', 'server', 'cima.db')
            );
        }
        const sourceDb = findExistingFile(dbCandidates);
        if (sourceDb) {
            fs.copyFileSync(sourceDb, userDbPath);
            for (const suffix of ['-wal', '-shm']) {
                const sidecar = `${sourceDb}${suffix}`;
                if (fs.existsSync(sidecar)) {
                    fs.copyFileSync(sidecar, `${userDbPath}${suffix}`);
                }
            }
        }
    }

    if (!fs.existsSync(userEnvPath)) {
        const envCandidates = [];
        for (const baseDir of baseDirs) {
            envCandidates.push(
                path.join(baseDir, '.env'),
                path.resolve(baseDir, '..', 'server', '.env'),
                path.resolve(baseDir, 'CIMA', 'server', '.env')
            );
        }
        const sourceEnv = findExistingFile(envCandidates);
        if (sourceEnv) {
            fs.copyFileSync(sourceEnv, userEnvPath);
        } else {
            fs.writeFileSync(
                userEnvPath,
                [
                    '# Configuración persistente de CIMA',
                    'GITHUB_TOKEN=',
                    'IDE_COMMAND=antigravity',
                    '',
                ].join('\n'),
                'utf-8'
            );
        }
    }

    const infoPath = path.join(userDataDir, 'UBICACION-DATOS.txt');
    if (!fs.existsSync(infoPath)) {
        fs.writeFileSync(
            infoPath,
            [
                'CIMA guarda aquí tus datos persistentes entre actualizaciones del .exe:',
                `- Base de datos SQLite: ${userDbPath}`,
                `- Configuración (.env): ${userEnvPath}`,
                `- Ajustes visuales (settings.json): ${path.join(userDataDir, 'settings.json')}`,
                '',
                'Si quieres migrar manualmente tu base de datos o claves desde el proyecto:',
                '1. Cierra CIMA por completo.',
                '2. Copia server/cima.db aquí como cima.db (incluyendo cima.db-wal y cima.db-shm si existen).',
                '3. Copia server/.env aquí como .env.',
                '',
            ].join('\n'),
            'utf-8'
        );
    }

    process.env.CIMA_DB_PATH = userDbPath;
    process.env.CIMA_ENV_PATH = userEnvPath;
}

function resolveStartupIconPath() {
    const defaultIcon = path.join(__dirname, '..', 'cima.ico');
    try {
        const userDataDir = process.env.CIMA_USER_DATA_DIR || app.getPath('userData');
        const settingsPath = path.join(userDataDir, 'settings.json');
        if (fs.existsSync(settingsPath)) {
            const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
            const winPng = path.join(userDataDir, 'custom-icon-win.png');
            if (parsed?.customIconPath && fs.existsSync(winPng)) {
                return winPng;
            }
            if (typeof parsed?.customIconPath === 'string' && parsed.customIconPath.trim() && fs.existsSync(parsed.customIconPath.trim())) {
                return parsed.customIconPath.trim();
            }
        }
    } catch {
        // Usar ícono por defecto si settings.json no es legible
    }
    return defaultIcon;
}

function listenWithFallback(startServerFn, clientDistPath, preferredPort) {
    return new Promise((resolve, reject) => {
        const attempt = (port) => {
            const server = startServerFn({ port, clientDistPath });
            const onError = (err) => {
                if (err && err.code === 'EADDRINUSE' && port !== 0) {
                    attempt(0);
                    return;
                }
                reject(err);
            };
            server.once('error', onError);
            server.once('listening', () => {
                server.removeListener('error', onError);
                const addr = server.address();
                const actualPort = typeof addr === 'object' && addr ? addr.port : port;
                resolve({ server, port: actualPort });
            });
        };
        attempt(preferredPort);
    });
}

async function startEmbeddedBackend() {
    const serverEntry = path.join(__dirname, '..', 'server', 'dist', 'index.js');
    const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
    const mod = await import(pathToFileURL(serverEntry).href);
    const preferredPort = Number(process.env.PORT) || 4711;
    const result = await listenWithFallback(mod.startServer, clientDistPath, preferredPort);
    serverInstance = result.server;
    return result.port;
}

function stopEmbeddedBackend() {
    if (!serverInstance) return;
    const srv = serverInstance;
    serverInstance = null;
    try {
        srv.closeAllConnections?.();
        srv.close();
    } catch {
        // Ignorar errores al cerrar
    }
}

function isLocalAppUrl(targetUrl, appOrigin) {
    try {
        return new URL(targetUrl).origin === appOrigin;
    } catch {
        return false;
    }
}

ipcMain.handle('window:set-icon', (_event, customPath) => {
    if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
    const defaultIcon = path.join(__dirname, '..', 'cima.ico');
    const targetPath =
        typeof customPath === 'string' && customPath.trim() && fs.existsSync(customPath.trim())
            ? customPath.trim()
            : defaultIcon;

    if (fs.existsSync(targetPath)) {
        const img = nativeImage.createFromPath(targetPath);
        if (!img.isEmpty()) {
            mainWindow.setIcon(img);
            return { ok: true, applied: targetPath };
        }
    }
    return { ok: false };
});

function createWindow(appUrl) {
    const appOrigin = new URL(appUrl).origin;
    const iconPath = resolveStartupIconPath();

    mainWindow = new BrowserWindow({
        width: 1400,
        height: 880,
        minWidth: 1024,
        minHeight: 680,
        backgroundColor: '#00000000',
        ...(process.platform === 'win32' ? { backgroundMaterial: 'acrylic' } : {}),
        ...(process.platform === 'darwin'
            ? { vibrancy: 'under-window', visualEffectState: 'active' }
            : {}),
        autoHideMenuBar: true,
        show: false,
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });

    mainWindow.once('ready-to-show', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
        }
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });

    mainWindow.webContents.on('will-navigate', (event, url) => {
        if (!isLocalAppUrl(url, appOrigin)) {
            event.preventDefault();
            if (/^https?:\/\//i.test(url)) {
                shell.openExternal(url);
            }
        }
    });

    if (isDev) {
        mainWindow.webContents.on('before-input-event', (event, input) => {
            if (
                input.type === 'keyDown' &&
                (input.key === 'F12' ||
                    ((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i'))
            ) {
                event.preventDefault();
                mainWindow.webContents.toggleDevTools();
            }
        });
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    mainWindow.loadURL(appUrl);
}

app.whenReady().then(async () => {
    if (!gotTheLock) return;

    try {
        let targetUrl = 'http://localhost:4710';
        if (!isDev) {
            setupPersistentUserData();
            const port = await startEmbeddedBackend();
            targetUrl = `http://127.0.0.1:${port}`;
        }
        createWindow(targetUrl);
    } catch (err) {
        console.error('[CIMA Electron] Error al iniciar:', err);
        stopEmbeddedBackend();
        app.quit();
    }
});

app.on('before-quit', () => {
    stopEmbeddedBackend();
});

app.on('window-all-closed', () => {
    stopEmbeddedBackend();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
