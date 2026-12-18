import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_BUDGET_CONFIG,
  STARTER_SEARCH_TERMS,
  type AppSettings,
} from '@bursaryfinder/shared';
import { INITIAL_SCHEMA_SQL } from './schema.js';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  budget: DEFAULT_BUDGET_CONFIG,
  aiExtractionEnabled: false,
  scheduleMode: 'on_open',
  defaultProvince: 'KwaZulu-Natal',
  defaultCity: 'Durban',
  includeNational: true,
};

/**
 * Opens or creates the local SQLite database using Node's built-in node:sqlite module
 * and applies schema migrations plus one-time initial seeds.
 */
export function openAppDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  applyMigrations(db);
  initializeDefaultsAndSeeds(db);
  return db;
}

function applyMigrations(db: DatabaseSync): void {
  db.exec(INITIAL_SCHEMA_SQL);

  const row = db
    .prepare('SELECT version FROM schema_migrations WHERE version = ?')
    .get(1) as { version: number } | undefined;

  if (!row) {
    db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
      1,
      new Date().toISOString()
    );
  }
}

function initializeDefaultsAndSeeds(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // Ensure stable per-install device ID for future LAN sync
  let deviceIdRow = db
    .prepare('SELECT value FROM sync_meta WHERE key = ?')
    .get('device_id') as { value: string } | undefined;

  if (!deviceIdRow) {
    const newDeviceId = randomUUID();
    db.prepare('INSERT INTO sync_meta (key, value) VALUES (?, ?)').run('device_id', newDeviceId);
    deviceIdRow = { value: newDeviceId };
  }

  const syncVersionRow = db
    .prepare('SELECT value FROM sync_meta WHERE key = ?')
    .get('next_sync_version') as { value: string } | undefined;

  if (!syncVersionRow) {
    db.prepare('INSERT INTO sync_meta (key, value) VALUES (?, ?)').run('next_sync_version', '1');
  }

  // Ensure default app settings exist without overwriting user changes
  const settingsRow = db
    .prepare('SELECT value_json FROM app_settings WHERE key = ?')
    .get('app_settings') as { value_json: string } | undefined;

  if (!settingsRow) {
    db.prepare('INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
      'app_settings',
      JSON.stringify(DEFAULT_APP_SETTINGS),
      now
    );
  }

  // Ensure default user profile exists
  const profileRow = db
    .prepare('SELECT id FROM user_profile WHERE deleted_at IS NULL LIMIT 1')
    .get() as { id: string } | undefined;

  if (!profileRow) {
    db.prepare(
      `INSERT INTO user_profile (
        id, default_province, default_city, include_national,
        fields_of_study_json, preferred_institutions_json, motivation_facts_json,
        updated_at, sync_version, modified_by_device_id
      ) VALUES (?, ?, ?, ?, '[]', '[]', '[]', ?, ?, ?)`
    ).run(
      randomUUID(),
      'KwaZulu-Natal',
      'Durban',
      1,
      now,
      allocateSyncVersion(db),
      deviceIdRow.value
    );
  }

  // Seed starter search terms ONLY once so user edits/deletions are never overwritten
  const seededRow = db
    .prepare('SELECT value FROM sync_meta WHERE key = ?')
    .get('starter_terms_seeded') as { value: string } | undefined;

  if (!seededRow) {
    const insertTerm = db.prepare(
      `INSERT INTO search_terms (
        id, term, category, enabled, is_starter,
        created_at, updated_at, sync_version, modified_by_device_id
      ) VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?)`
    );

    for (const seed of STARTER_SEARCH_TERMS) {
      insertTerm.run(
        randomUUID(),
        seed.term,
        seed.category,
        now,
        now,
        allocateSyncVersion(db),
        deviceIdRow.value
      );
    }

    db.prepare('INSERT INTO sync_meta (key, value) VALUES (?, ?)').run(
      'starter_terms_seeded',
      'true'
    );
  }
}

export function getDeviceId(db: DatabaseSync): string {
  const row = db
    .prepare('SELECT value FROM sync_meta WHERE key = ?')
    .get('device_id') as { value: string } | undefined;
  if (!row) {
    throw new Error('Database sync_meta device_id is missing');
  }
  return row.value;
}

/**
 * Allocates a monotonically increasing local sync_version for delta sync tracking.
 */
export function allocateSyncVersion(db: DatabaseSync): number {
  const row = db
    .prepare('SELECT value FROM sync_meta WHERE key = ?')
    .get('next_sync_version') as { value: string } | undefined;
  const current = row ? Number(row.value) : 1;
  db.prepare('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)').run(
    'next_sync_version',
    String(current + 1)
  );
  return current;
}
