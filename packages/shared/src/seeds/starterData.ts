import type { MonthlyBudgetConfig, SearchTermCategory, SourceType } from '../types/domain.js';

export const SA_PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
] as const;

export const SA_STUDY_LEVELS = [
  'matric',
  'tvet',
  'undergraduate',
  'honours',
  'masters',
  'phd',
  'postgraduate',
] as const;

export const SA_NQF_LEVELS = [5, 6, 7, 8, 9, 10] as const;

export interface StarterTermSeed {
  term: string;
  category: SearchTermCategory;
}

/**
 * Initial search terms inserted into SQLite only on first run (or explicit user restore).
 * Never overwrites edits, disabled states, or deletions made by the user.
 */
export const STARTER_SEARCH_TERMS: readonly StarterTermSeed[] = [
  { term: 'bursary 2027 South Africa', category: 'year' },
  { term: 'bursaries 2027 closing soon South Africa', category: 'year' },
  { term: 'bursary 2026 South Africa', category: 'year' },
  { term: 'Durban bursaries', category: 'location' },
  { term: 'KwaZulu-Natal bursary', category: 'location' },
  { term: 'KZN provincial bursaries', category: 'location' },
  { term: 'IT bursary South Africa', category: 'field' },
  { term: 'computer science software bursary South Africa', category: 'field' },
  { term: 'engineering bursary Durban South Africa', category: 'field' },
  { term: 'accounting finance bursary South Africa', category: 'field' },
  { term: 'undergraduate bursary South Africa', category: 'level' },
  { term: 'postgraduate bursary South Africa', category: 'level' },
  { term: 'corporate bursary South Africa', category: 'general' },
] as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export const DEFAULT_PROFILE_SETTINGS = {
  defaultProvince: 'KwaZulu-Natal',
  defaultCity: 'Durban',
  includeNational: true,
  studyLevel: 'undergraduate',
  nqfLevel: 7,
} as const;

export interface StarterSourceSeed {
  name: string;
  baseUrl: string;
  sourceType: SourceType;
}

/**
 * Curated South African starter bursary sites seeded once on first setup.
 * Users can edit, disable, or delete any of them without ever being overwritten.
 */
export const STARTER_SOURCES: readonly StarterSourceSeed[] = [
  { name: 'SA Bursaries (ZA Bursaries)', baseUrl: 'https://www.zabursaries.co.za', sourceType: 'static' },
  { name: 'The Bursaries Portal', baseUrl: 'https://www.bursariesportal.co.za', sourceType: 'static' },
  { name: 'Bursaries.co.za', baseUrl: 'https://bursaries.co.za', sourceType: 'static' },
  { name: 'StudentBursaries.co.za', baseUrl: 'https://studentbursaries.co.za', sourceType: 'static' },
  { name: 'StudyTrust', baseUrl: 'https://studytrust.org.za', sourceType: 'static' },
] as const;

export const DEFAULT_BUDGET_CONFIG: MonthlyBudgetConfig = {
  monthlyCapZar: 50,
  zarPerUsd: 18.5,
  tavilyMonthlyCreditLimit: 1000,
  freeTierOnlyMode: true,
};
