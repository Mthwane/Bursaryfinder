import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { app, BrowserWindow, safeStorage, session } from 'electron';
import { openAppDatabase } from './db/database.js';
import { registerIpcHandlers } from './ipc/registerIpc.js';
import { SecretsStore } from './security/secretsStore.js';
import { logActivity } from './services/activityService.js';

let db: DatabaseSync | null = null;
const isSmokeTest = process.argv.includes('--smoke-test');

function getSmokeOutPath(): string | null {
  const arg = process.argv.find((item) => item.startsWith('--smoke-out='));
  return arg ? arg.slice('--smoke-out='.length) : null;
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: !isSmokeTest,
    title: 'BursaryFinder',
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Block untrusted in-app navigation or popups
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    const devOrigin = process.env['ELECTRON_RENDERER_URL'];
    if (devOrigin && url.startsWith(devOrigin)) {
      return;
    }
    if (!devOrigin && url.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return win;
}

app.whenReady().then(() => {
  // Enforce strict Content Security Policy in packaged builds
  if (!process.env['ELECTRON_RENDERER_URL']) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self';",
          ],
        },
      });
    });
  }

  const dbPath = isSmokeTest
    ? join(tmpdir(), `bursaryfinder-smoke-${process.pid}.db`)
    : join(app.getPath('userData'), 'bursaryfinder.db');
  db = openAppDatabase(dbPath);
  const secrets = new SecretsStore(db, safeStorage);

  registerIpcHandlers(db, secrets, dbPath);
  logActivity(db, {
    level: 'info',
    category: 'system',
    message: 'BursaryFinder desktop started',
  });

  const mainWin = createMainWindow();

  if (isSmokeTest) {
    mainWin.webContents.once('did-finish-load', async () => {
      try {
        const result = await mainWin.webContents.executeJavaScript(`
          (async () => {
            await new Promise((r) => setTimeout(r, 150));
            const health = await window.bursaryApi.getAppHealth();
            const terms = await window.bursaryApi.listSearchTerms();
            return {
              heading: document.querySelector('h1')?.textContent ?? null,
              nodeBlocked: typeof window.require === 'undefined',
              contextIsolated: health.contextIsolated,
              safeStorageAvailable: health.safeStorageAvailable,
              starterTermCount: terms.length,
            };
          })()
        `);
        const smokeOut = getSmokeOutPath();
        if (smokeOut) {
          writeFileSync(smokeOut, JSON.stringify(result, null, 2), 'utf8');
        }
        console.log('SMOKE_TEST_OK', JSON.stringify(result));
        db?.close();
        db = null;
        rmSync(dbPath, { force: true });
        app.exit(0);
      } catch (err) {
        console.error('SMOKE_TEST_FAILED', err);
        app.exit(1);
      }
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  db?.close();
  db = null;
});
