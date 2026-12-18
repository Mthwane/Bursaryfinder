/**
 * Core domain types shared between the Electron desktop build and future Android build.
 */

export type SourceType = 'rss' | 'static' | 'dynamic' | 'pdf' | 'manual';

export type SourceHealth =
  | 'healthy'
  | 'degraded'
  | 'failing'
  | 'paused_captcha'
  | 'manual_only';

export type RobotsPolicy = 'allowed' | 'disallowed' | 'unchecked';

export type SearchTermCategory = 'general' | 'field' | 'level' | 'location' | 'year';

export type BursaryStatus =
  | 'new'
  | 'saved'
  | 'applying'
  | 'applied'
  | 'accepted'
  | 'rejected'
  | 'expired';

export type VerificationStatus = 'verified_source' | 'unverified_web';

export type ExtractionMethod = 'structured' | 'rule' | 'ai' | 'manual';

export type SuggestionStatus = 'pending' | 'approved' | 'rejected';

export type MinAverageStatus = 'known' | 'none_stated' | 'unknown';

export type ScamFlagCode =
  | 'application_fee'
  | 'banking_pin_request'
  | 'personal_email_contact'
  | 'url_shortener';

export interface ScamFlag {
  code: ScamFlagCode;
  severity: 'high' | 'medium';
  message: string;
  evidence?: string;
}

export interface FieldProvenanceEntry {
  method: ExtractionMethod;
  quote?: string;
}

export type FieldProvenanceMap = Record<string, FieldProvenanceEntry>;

export interface ExtractionRules {
  itemSelector?: string;
  titleSelector?: string;
  linkSelector?: string;
  closingDateSelector?: string;
  summarySelector?: string;
}

export interface Source {
  id: string;
  name: string;
  baseUrl: string;
  sourceType: SourceType;
  checkFrequencyCron: string;
  requiresLogin: boolean;
  extractionRules: ExtractionRules | null;
  robotsPolicy: RobotsPolicy;
  enabled: boolean;
  isSuggested: boolean;
  healthStatus: SourceHealth;
  consecutiveFailures: number;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastEtag: string | null;
  lastModifiedHeader: string | null;
  lastContentHash: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncVersion: number;
  modifiedByDeviceId: string;
}

export interface CreateSourceInput {
  name: string;
  baseUrl: string;
  sourceType: SourceType;
  checkFrequencyCron?: string;
  requiresLogin?: boolean;
  extractionRules?: ExtractionRules | null;
  enabled?: boolean;
}

export interface UpdateSourceInput {
  id: string;
  name?: string;
  baseUrl?: string;
  sourceType?: SourceType;
  checkFrequencyCron?: string;
  requiresLogin?: boolean;
  extractionRules?: ExtractionRules | null;
  enabled?: boolean;
}

export interface SearchTerm {
  id: string;
  term: string;
  category: SearchTermCategory;
  enabled: boolean;
  isStarter: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncVersion: number;
  modifiedByDeviceId: string;
}

export interface CreateSearchTermInput {
  term: string;
  category: SearchTermCategory;
  enabled?: boolean;
}

export interface UpdateSearchTermInput {
  id: string;
  term?: string;
  category?: SearchTermCategory;
  enabled?: boolean;
}

export interface UserProfile {
  id: string;
  defaultProvince: string;
  defaultCity: string;
  includeNational: boolean;
  fieldsOfStudy: string[];
  studyLevel: string | null;
  nqfLevel: number | null;
  currentAveragePercent: number | null;
  preferredInstitutions: string[];
  motivationFacts: string[];
  updatedAt: string;
  deletedAt: string | null;
  syncVersion: number;
  modifiedByDeviceId: string;
}

export interface MonthlyBudgetConfig {
  monthlyCapZar: number;
  zarPerUsd: number;
  tavilyMonthlyCreditLimit: number;
  freeTierOnlyMode: boolean;
}

export interface ApiUsageSummary {
  monthKey: string;
  tavilyCreditsUsed: number;
  aiTokensIn: number;
  aiTokensOut: number;
  aiCostUsd: number;
  totalCostZar: number;
}

export interface BudgetCheckResult {
  allowed: boolean;
  reason?: string;
  remainingTavilyCredits: number;
  remainingBudgetZar: number;
}

export interface TavilySearchResult {
  title: string;
  url: string;
  content: string;
  score: number;
  publishedDate?: string;
}

export interface TavilySearchResponse {
  query: string;
  results: TavilySearchResult[];
  fromCache: boolean;
  creditsUsed: number;
}

export interface SecretStatus {
  secretKey: string;
  configured: boolean;
  labelHint: string | null;
  updatedAt: string | null;
}

export interface ActivityLogEntry {
  id: string;
  level: 'info' | 'warn' | 'error';
  category: 'scrape' | 'search' | 'ai' | 'auth' | 'captcha' | 'sync' | 'system';
  sourceId: string | null;
  message: string;
  detailsJson: string | null;
  createdAt: string;
}

export interface AppSettings {
  budget: MonthlyBudgetConfig;
  aiExtractionEnabled: boolean;
  geminiModel: string;
  scheduleMode: 'on_open' | 'background_tray';
  defaultProvince: string;
  defaultCity: string;
  includeNational: boolean;
}

export interface SourceSuggestion {
  id: string;
  name: string;
  url: string;
  domain: string;
  discoveredViaQuery: string | null;
  snippet: string | null;
  status: SuggestionStatus;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Bursary {
  id: string;
  canonicalHash: string;
  duplicateOfId: string | null;
  sourceId: string | null;
  verificationStatus: VerificationStatus;
  title: string;
  provider: string | null;
  summary: string | null;
  eligibilityText: string | null;
  coverageText: string | null;
  requiredDocs: string[] | null;
  fields: string[] | null;
  nqfLevels: number[] | null;
  studyLevels: string[] | null;
  minAveragePercent: number | null;
  minAverageStatus: MinAverageStatus;
  provinces: string[] | null;
  cities: string[] | null;
  isNational: boolean | null;
  fundingType: string | null;
  institutions: string[] | null;
  openDate: string | null;
  closingDate: string | null;
  sourceUrl: string;
  applyUrl: string | null;
  contactEmail: string | null;
  fieldProvenance: FieldProvenanceMap;
  scamFlags: ScamFlag[];
  rawExcerptText: string | null;
  contentHash: string | null;
  firstSeenAt: string;
  lastChangedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncVersion: number;
  modifiedByDeviceId: string;
}

export interface ExtractedBursaryDraft {
  title: string;
  provider: string | null;
  summary: string | null;
  eligibilityText: string | null;
  coverageText: string | null;
  requiredDocs: string[] | null;
  fields: string[] | null;
  nqfLevels: number[] | null;
  studyLevels: string[] | null;
  minAveragePercent: number | null;
  minAverageStatus: MinAverageStatus;
  provinces: string[] | null;
  cities: string[] | null;
  isNational: boolean | null;
  fundingType: string | null;
  institutions: string[] | null;
  openDate: string | null;
  closingDate: string | null;
  sourceUrl: string;
  applyUrl: string | null;
  contactEmail: string | null;
  fieldProvenance: FieldProvenanceMap;
  scamFlags: ScamFlag[];
  rawExcerptText: string;
  contentHash: string;
}

export interface SourcePreviewResult {
  url: string;
  robotsAllowed: boolean;
  httpStatus: number | null;
  drafts: ExtractedBursaryDraft[];
  aiUsed: boolean;
  warnings: string[];
}

export interface SmartSearchInput {
  customQuery?: string;
  maxQueries?: number;
  maxResultsPerQuery?: number;
}

export interface SmartSearchResult {
  queriesExecuted: string[];
  creditsSpent: number;
  cacheHits: number;
  bursariesUpserted: number;
  suggestionsAdded: number;
  stoppedReason?: string;
}

export interface SourcePackExport {
  schemaVersion: 1;
  exportedAt: string;
  sources: Array<{
    name: string;
    baseUrl: string;
    sourceType: SourceType;
    checkFrequencyCron: string;
    requiresLogin: boolean;
    extractionRules: ExtractionRules | null;
  }>;
}
