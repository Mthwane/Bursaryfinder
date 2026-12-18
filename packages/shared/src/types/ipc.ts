import type {
  ActivityLogEntry,
  ApiUsageSummary,
  AppSettings,
  Bursary,
  CreateSearchTermInput,
  CreateSourceInput,
  ExtractionRules,
  SearchTerm,
  SecretStatus,
  SmartSearchInput,
  SmartSearchResult,
  Source,
  SourcePackExport,
  SourcePreviewResult,
  SourceSuggestion,
  SourceType,
  TavilySearchResponse,
  UpdateSearchTermInput,
  UpdateSourceInput,
  UserProfile,
} from './domain.js';

export type NavTabId =
  | 'home'
  | 'search'
  | 'saved'
  | 'sources'
  | 'credentials'
  | 'documents'
  | 'sync'
  | 'settings'
  | 'activity';

export interface AppHealthInfo {
  appVersion: string;
  dbPath: string;
  deviceId: string;
  safeStorageAvailable: boolean;
  contextIsolated: boolean;
}

export interface TavilyTestInput {
  query: string;
  maxResults?: number;
}

export interface SaveSecretInput {
  secretKey: string;
  plaintextValue: string;
  labelHint?: string;
}

export interface PreviewSourceInput {
  url: string;
  sourceType: SourceType;
  extractionRules?: ExtractionRules | null;
}

/**
 * Typed IPC contract exposed via Electron's contextBridge on window.bursaryApi.
 * Keep every method strictly scoped so the renderer has zero Node/filesystem access.
 */
export interface BursaryApi {
  getAppHealth: () => Promise<AppHealthInfo>;

  // Sources
  listSources: () => Promise<Source[]>;
  createSource: (input: CreateSourceInput) => Promise<Source>;
  updateSource: (input: UpdateSourceInput) => Promise<Source>;
  deleteSource: (id: string) => Promise<void>;
  previewSource: (input: PreviewSourceInput) => Promise<SourcePreviewResult>;
  exportSourcePack: () => Promise<SourcePackExport>;
  importSourcePack: (pack: SourcePackExport) => Promise<{ importedCount: number; skippedCount: number }>;

  // Source suggestions
  listSourceSuggestions: () => Promise<SourceSuggestion[]>;
  reviewSourceSuggestion: (id: string, decision: 'approved' | 'rejected') => Promise<void>;

  // Bursaries (Week 2 ingestion & listing)
  listBursaries: () => Promise<Bursary[]>;
  ingestUrlAsBursary: (url: string) => Promise<Bursary>;

  // Search terms & smart search
  listSearchTerms: () => Promise<SearchTerm[]>;
  createSearchTerm: (input: CreateSearchTermInput) => Promise<SearchTerm>;
  updateSearchTerm: (input: UpdateSearchTermInput) => Promise<SearchTerm>;
  deleteSearchTerm: (id: string) => Promise<void>;
  restoreStarterSearchTerms: () => Promise<{ restoredCount: number }>;
  runSmartWebSearch: (input?: SmartSearchInput) => Promise<SmartSearchResult>;

  // Secrets (Electron safeStorage — values never returned to renderer)
  listSecretStatuses: () => Promise<SecretStatus[]>;
  saveSecret: (input: SaveSecretInput) => Promise<SecretStatus>;
  deleteSecret: (secretKey: string) => Promise<void>;

  // Search API + usage tracking
  runTestSearch: (input: TavilyTestInput) => Promise<TavilySearchResponse>;
  getMonthlyUsage: () => Promise<ApiUsageSummary>;

  // Settings & Profile
  getSettings: () => Promise<AppSettings>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  getUserProfile: () => Promise<UserProfile>;
  updateUserProfile: (partial: Partial<UserProfile>) => Promise<UserProfile>;

  // Activity Log
  listActivityLogs: (limit?: number) => Promise<ActivityLogEntry[]>;

  // Safe external browser opening (http/https only)
  openExternalUrl: (url: string) => Promise<void>;
}
