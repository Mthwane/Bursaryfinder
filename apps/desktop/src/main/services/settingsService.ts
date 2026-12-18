import type { DatabaseSync } from 'node:sqlite';
import type { AppSettings, UserProfile } from '@bursaryfinder/shared';
import { allocateSyncVersion, DEFAULT_APP_SETTINGS, getDeviceId } from '../db/database.js';

export function getSettings(db: DatabaseSync): AppSettings {
  const row = db
    .prepare('SELECT value_json FROM app_settings WHERE key = ?')
    .get('app_settings') as { value_json: string } | undefined;

  if (!row) {
    return DEFAULT_APP_SETTINGS;
  }

  const parsed = JSON.parse(row.value_json) as Partial<AppSettings>;
  return {
    ...DEFAULT_APP_SETTINGS,
    ...parsed,
    budget: {
      ...DEFAULT_APP_SETTINGS.budget,
      ...(parsed.budget ?? {}),
    },
  };
}

export function updateSettings(db: DatabaseSync, partial: Partial<AppSettings>): AppSettings {
  const current = getSettings(db);
  const next: AppSettings = {
    ...current,
    ...partial,
    budget: {
      ...current.budget,
      ...(partial.budget ?? {}),
    },
  };

  db.prepare('INSERT OR REPLACE INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
    'app_settings',
    JSON.stringify(next),
    new Date().toISOString()
  );

  return next;
}

interface UserProfileRow {
  id: string;
  default_province: string;
  default_city: string;
  include_national: number;
  fields_of_study_json: string;
  study_level: string | null;
  nqf_level: number | null;
  current_average_percent: number | null;
  preferred_institutions_json: string;
  motivation_facts_json: string;
  updated_at: string;
  deleted_at: string | null;
  sync_version: number;
  modified_by_device_id: string;
}

function mapUserProfile(row: UserProfileRow): UserProfile {
  return {
    id: row.id,
    defaultProvince: row.default_province,
    defaultCity: row.default_city,
    includeNational: Boolean(row.include_national),
    fieldsOfStudy: JSON.parse(row.fields_of_study_json) as string[],
    studyLevel: row.study_level,
    nqfLevel: row.nqf_level,
    currentAveragePercent: row.current_average_percent,
    preferredInstitutions: JSON.parse(row.preferred_institutions_json) as string[],
    motivationFacts: JSON.parse(row.motivation_facts_json) as string[],
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncVersion: row.sync_version,
    modifiedByDeviceId: row.modified_by_device_id,
  };
}

export function getUserProfile(db: DatabaseSync): UserProfile {
  const row = db
    .prepare('SELECT * FROM user_profile WHERE deleted_at IS NULL LIMIT 1')
    .get() as UserProfileRow | undefined;

  if (!row) {
    throw new Error('Default user_profile row was not initialized.');
  }
  return mapUserProfile(row);
}

export function updateUserProfile(db: DatabaseSync, partial: Partial<UserProfile>): UserProfile {
  const current = getUserProfile(db);
  const next: UserProfile = {
    ...current,
    ...partial,
    id: current.id,
    updatedAt: new Date().toISOString(),
    syncVersion: allocateSyncVersion(db),
    modifiedByDeviceId: getDeviceId(db),
  };

  db.prepare(
    `UPDATE user_profile SET
      default_province = ?,
      default_city = ?,
      include_national = ?,
      fields_of_study_json = ?,
      study_level = ?,
      nqf_level = ?,
      current_average_percent = ?,
      preferred_institutions_json = ?,
      motivation_facts_json = ?,
      updated_at = ?,
      sync_version = ?,
      modified_by_device_id = ?
     WHERE id = ?`
  ).run(
    next.defaultProvince,
    next.defaultCity,
    next.includeNational ? 1 : 0,
    JSON.stringify(next.fieldsOfStudy),
    next.studyLevel,
    next.nqfLevel,
    next.currentAveragePercent,
    JSON.stringify(next.preferredInstitutions),
    JSON.stringify(next.motivationFacts),
    next.updatedAt,
    next.syncVersion,
    next.modifiedByDeviceId,
    next.id
  );

  return next;
}
