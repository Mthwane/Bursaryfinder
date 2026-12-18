/**
 * Sync-ready SQLite DDL for BursaryFinder.
 * Syncable tables carry UUID primary keys, updated_at, deleted_at soft tombstones,
 * sync_version, and modified_by_device_id. Local-only tables stay strictly on desktop.
 */
export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('rss','static','dynamic','pdf','manual')),
  check_frequency_cron TEXT NOT NULL DEFAULT '0 9 * * *',
  requires_login INTEGER NOT NULL DEFAULT 0,
  extraction_rules_json TEXT,
  robots_policy TEXT NOT NULL DEFAULT 'unchecked' CHECK (robots_policy IN ('allowed','disallowed','unchecked')),
  enabled INTEGER NOT NULL DEFAULT 1,
  is_suggested INTEGER NOT NULL DEFAULT 0,
  health_status TEXT NOT NULL DEFAULT 'healthy' CHECK (health_status IN ('healthy','degraded','failing','paused_captcha','manual_only')),
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  last_checked_at TEXT,
  last_success_at TEXT,
  last_etag TEXT,
  last_modified_header TEXT,
  last_content_hash TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_suggestions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  domain TEXT NOT NULL,
  discovered_via_query TEXT,
  snippet TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS search_terms (
  id TEXT PRIMARY KEY,
  term TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('general','field','level','location','year')),
  enabled INTEGER NOT NULL DEFAULT 1,
  is_starter INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS filter_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  filters_json TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profile (
  id TEXT PRIMARY KEY,
  default_province TEXT NOT NULL DEFAULT 'KwaZulu-Natal',
  default_city TEXT NOT NULL DEFAULT 'Durban',
  include_national INTEGER NOT NULL DEFAULT 1,
  fields_of_study_json TEXT NOT NULL DEFAULT '[]',
  study_level TEXT,
  nqf_level INTEGER,
  current_average_percent REAL,
  preferred_institutions_json TEXT NOT NULL DEFAULT '[]',
  motivation_facts_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bursaries (
  id TEXT PRIMARY KEY,
  canonical_hash TEXT NOT NULL,
  duplicate_of_id TEXT REFERENCES bursaries(id),
  source_id TEXT REFERENCES sources(id),
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified_source','unverified_web')),
  title TEXT NOT NULL,
  provider TEXT,
  summary TEXT,
  eligibility_text TEXT,
  coverage_text TEXT,
  required_docs_json TEXT,
  fields_json TEXT,
  nqf_levels_json TEXT,
  study_levels_json TEXT,
  min_average_percent REAL,
  min_average_status TEXT NOT NULL DEFAULT 'unknown' CHECK (min_average_status IN ('known','none_stated','unknown')),
  provinces_json TEXT,
  cities_json TEXT,
  is_national INTEGER,
  funding_type TEXT,
  institutions_json TEXT,
  open_date TEXT,
  closing_date TEXT,
  source_url TEXT NOT NULL,
  apply_url TEXT,
  contact_email TEXT,
  field_provenance_json TEXT NOT NULL DEFAULT '{}',
  scam_flags_json TEXT NOT NULL DEFAULT '[]',
  raw_excerpt_text TEXT,
  content_hash TEXT,
  first_seen_at TEXT NOT NULL,
  last_changed_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_bursary_state (
  bursary_id TEXT PRIMARY KEY REFERENCES bursaries(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','saved','applying','applied','accepted','rejected','expired')),
  notes TEXT NOT NULL DEFAULT '',
  motivation_draft TEXT NOT NULL DEFAULT '',
  applied_at TEXT,
  reminder_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  bursary_id TEXT NOT NULL REFERENCES bursaries(id),
  label TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_version INTEGER NOT NULL DEFAULT 1,
  modified_by_device_id TEXT NOT NULL
);

-- Local-only tables (never synced or exported)
CREATE TABLE IF NOT EXISTS local_secrets (
  secret_key TEXT PRIMARY KEY,
  encrypted_blob_b64 TEXT NOT NULL,
  label_hint TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents_vault (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  local_file_path TEXT NOT NULL,
  issued_date TEXT,
  expiry_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS search_cache (
  query_hash TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  normalized_query TEXT NOT NULL,
  response_json TEXT NOT NULL,
  credits_used INTEGER NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_extraction_cache (
  content_hash TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  extracted_json TEXT NOT NULL,
  tokens_in INTEGER NOT NULL,
  tokens_out INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_usage_log (
  id TEXT PRIMARY KEY,
  month_key TEXT NOT NULL,
  service TEXT NOT NULL CHECK (service IN ('tavily','ai')),
  operation TEXT NOT NULL,
  credits_used INTEGER NOT NULL DEFAULT 0,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  cost_zar REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_log (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('info','warn','error')),
  category TEXT NOT NULL CHECK (category IN ('scrape','search','ai','auth','captcha','sync','system')),
  source_id TEXT,
  message TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_peers (
  device_id TEXT PRIMARY KEY,
  device_name TEXT NOT NULL,
  auth_token_hash TEXT NOT NULL,
  client_cert_fingerprint TEXT,
  paired_at TEXT NOT NULL,
  last_sync_at TEXT,
  last_acked_version INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sources_active ON sources(enabled) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_search_terms_active ON search_terms(enabled) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_bursaries_closing ON bursaries(closing_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_bursaries_canonical ON bursaries(canonical_hash);
CREATE INDEX IF NOT EXISTS idx_bursaries_sync ON bursaries(sync_version);
CREATE INDEX IF NOT EXISTS idx_user_state_status ON user_bursary_state(status);
CREATE INDEX IF NOT EXISTS idx_api_usage_month ON api_usage_log(month_key, service);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);
`;
