import { app, ipcMain, shell } from 'electron';
import type { DatabaseSync } from 'node:sqlite';
import {
  isSafeExternalUrl,
  type AppSettings,
  type CreateSearchTermInput,
  type CreateSourceInput,
  type SaveSecretInput,
  type SourcePackExport,
  type TavilyTestInput,
  type UpdateSearchTermInput,
  type UpdateSourceInput,
  type UserProfile,
} from '@bursaryfinder/shared';
import { getDeviceId } from '../db/database.js';
import { getMonthlyUsageSummary, runTavilySearch } from '../search/tavilyService.js';
import type { SecretsStore } from '../security/secretsStore.js';
import { listActivityLogs } from '../services/activityService.js';
import {
  createSearchTerm,
  deleteSearchTerm,
  listSearchTerms,
  restoreStarterSearchTerms,
  updateSearchTerm,
} from '../services/searchTermService.js';
import {
  getSettings,
  getUserProfile,
  updateSettings,
  updateUserProfile,
} from '../services/settingsService.js';
import {
  createSource,
  deleteSource,
  exportSourcePack,
  importSourcePack,
  listSources,
  updateSource,
} from '../services/sourceService.js';

export function registerIpcHandlers(
  db: DatabaseSync,
  secrets: SecretsStore,
  dbPath: string
): void {
  ipcMain.handle('app:health', () => ({
    appVersion: app.getVersion(),
    dbPath,
    deviceId: getDeviceId(db),
    safeStorageAvailable: secrets.isAvailable(),
    contextIsolated: true,
  }));

  // Sources
  ipcMain.handle('sources:list', () => listSources(db));
  ipcMain.handle('sources:create', (_event, input: CreateSourceInput) => createSource(db, input));
  ipcMain.handle('sources:update', (_event, input: UpdateSourceInput) => updateSource(db, input));
  ipcMain.handle('sources:delete', (_event, id: string) => deleteSource(db, id));
  ipcMain.handle('sources:exportPack', () => exportSourcePack(db));
  ipcMain.handle('sources:importPack', (_event, pack: SourcePackExport) =>
    importSourcePack(db, pack)
  );

  // Search terms
  ipcMain.handle('searchTerms:list', () => listSearchTerms(db));
  ipcMain.handle('searchTerms:create', (_event, input: CreateSearchTermInput) =>
    createSearchTerm(db, input)
  );
  ipcMain.handle('searchTerms:update', (_event, input: UpdateSearchTermInput) =>
    updateSearchTerm(db, input)
  );
  ipcMain.handle('searchTerms:delete', (_event, id: string) => deleteSearchTerm(db, id));
  ipcMain.handle('searchTerms:restoreStarters', () => restoreStarterSearchTerms(db));

  // Secrets (only masked status returns to renderer)
  ipcMain.handle('secrets:listStatuses', () => secrets.listStatuses());
  ipcMain.handle('secrets:save', (_event, input: SaveSecretInput) =>
    secrets.saveSecret(input.secretKey, input.plaintextValue, input.labelHint)
  );
  ipcMain.handle('secrets:delete', (_event, secretKey: string) => {
    secrets.deleteSecret(secretKey);
  });

  // Search API & budget tracking
  ipcMain.handle('search:testTavily', (_event, input: TavilyTestInput) =>
    runTavilySearch(db, secrets, input)
  );
  ipcMain.handle('usage:getMonthly', () => getMonthlyUsageSummary(db));

  // Settings & profile
  ipcMain.handle('settings:get', () => getSettings(db));
  ipcMain.handle('settings:update', (_event, partial: Partial<AppSettings>) =>
    updateSettings(db, partial)
  );
  ipcMain.handle('profile:get', () => getUserProfile(db));
  ipcMain.handle('profile:update', (_event, partial: Partial<UserProfile>) =>
    updateUserProfile(db, partial)
  );

  // Activity log
  ipcMain.handle('activity:list', (_event, limit?: number) => listActivityLogs(db, limit));

  // Safe external browser opening
  ipcMain.handle('shell:openExternal', async (_event, rawUrl: string) => {
    if (!isSafeExternalUrl(rawUrl)) {
      throw new Error('Blocked unsafe URL protocol; only http:// and https:// are allowed.');
    }
    await shell.openExternal(rawUrl);
  });
}
