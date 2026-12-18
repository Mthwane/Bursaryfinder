import { contextBridge, ipcRenderer } from 'electron';
import type { BursaryApi } from '@bursaryfinder/shared';

const bursaryApi: BursaryApi = {
  getAppHealth: () => ipcRenderer.invoke('app:health'),

  listSources: () => ipcRenderer.invoke('sources:list'),
  createSource: (input) => ipcRenderer.invoke('sources:create', input),
  updateSource: (input) => ipcRenderer.invoke('sources:update', input),
  deleteSource: (id) => ipcRenderer.invoke('sources:delete', id),
  exportSourcePack: () => ipcRenderer.invoke('sources:exportPack'),
  importSourcePack: (pack) => ipcRenderer.invoke('sources:importPack', pack),

  listSearchTerms: () => ipcRenderer.invoke('searchTerms:list'),
  createSearchTerm: (input) => ipcRenderer.invoke('searchTerms:create', input),
  updateSearchTerm: (input) => ipcRenderer.invoke('searchTerms:update', input),
  deleteSearchTerm: (id) => ipcRenderer.invoke('searchTerms:delete', id),
  restoreStarterSearchTerms: () => ipcRenderer.invoke('searchTerms:restoreStarters'),

  listSecretStatuses: () => ipcRenderer.invoke('secrets:listStatuses'),
  saveSecret: (input) => ipcRenderer.invoke('secrets:save', input),
  deleteSecret: (secretKey) => ipcRenderer.invoke('secrets:delete', secretKey),

  runTestSearch: (input) => ipcRenderer.invoke('search:testTavily', input),
  getMonthlyUsage: () => ipcRenderer.invoke('usage:getMonthly'),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  getUserProfile: () => ipcRenderer.invoke('profile:get'),
  updateUserProfile: (partial) => ipcRenderer.invoke('profile:update', partial),

  listActivityLogs: (limit) => ipcRenderer.invoke('activity:list', limit),

  openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternal', url),
};

contextBridge.exposeInMainWorld('bursaryApi', bursaryApi);
