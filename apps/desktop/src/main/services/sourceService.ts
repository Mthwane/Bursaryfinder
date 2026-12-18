import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  isSafeExternalUrl,
  normalizeWebUrl,
  type CreateSourceInput,
  type ExtractionRules,
  type Source,
  type SourcePackExport,
  type UpdateSourceInput,
} from '@bursaryfinder/shared';
import { allocateSyncVersion, getDeviceId } from '../db/database.js';
import { logActivity } from './activityService.js';

interface SourceRow {
  id: string;
  name: string;
  base_url: string;
  source_type: Source['sourceType'];
  check_frequency_cron: string;
  requires_login: number;
  extraction_rules_json: string | null;
  robots_policy: Source['robotsPolicy'];
  enabled: number;
  is_suggested: number;
  health_status: Source['healthStatus'];
  consecutive_failures: number;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_etag: string | null;
  last_modified_header: string | null;
  last_content_hash: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_version: number;
  modified_by_device_id: string;
}

function mapSource(row: SourceRow): Source {
  return {
    id: row.id,
    name: row.name,
    baseUrl: row.base_url,
    sourceType: row.source_type,
    checkFrequencyCron: row.check_frequency_cron,
    requiresLogin: Boolean(row.requires_login),
    extractionRules: row.extraction_rules_json
      ? (JSON.parse(row.extraction_rules_json) as ExtractionRules)
      : null,
    robotsPolicy: row.robots_policy,
    enabled: Boolean(row.enabled),
    isSuggested: Boolean(row.is_suggested),
    healthStatus: row.health_status,
    consecutiveFailures: row.consecutive_failures,
    lastCheckedAt: row.last_checked_at,
    lastSuccessAt: row.last_success_at,
    lastEtag: row.last_etag,
    lastModifiedHeader: row.last_modified_header,
    lastContentHash: row.last_content_hash,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncVersion: row.sync_version,
    modifiedByDeviceId: row.modified_by_device_id,
  };
}

function validateAndNormalizeSourceUrl(url: string): string {
  if (!isSafeExternalUrl(url)) {
    throw new Error('Source URL must start with http:// or https://');
  }
  return normalizeWebUrl(url);
}

export function listSources(db: DatabaseSync): Source[] {
  const rows = db
    .prepare('SELECT * FROM sources WHERE deleted_at IS NULL ORDER BY created_at DESC')
    .all() as unknown as SourceRow[];
  return rows.map(mapSource);
}

export function getSourceById(db: DatabaseSync, id: string): Source | null {
  const row = db
    .prepare('SELECT * FROM sources WHERE id = ? AND deleted_at IS NULL')
    .get(id) as unknown as SourceRow | undefined;
  return row ? mapSource(row) : null;
}

export function createSource(db: DatabaseSync, input: CreateSourceInput): Source {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Source name is required.');
  }

  const normalizedUrl = validateAndNormalizeSourceUrl(input.baseUrl);
  const now = new Date().toISOString();
  const id = randomUUID();
  const syncVersion = allocateSyncVersion(db);
  const deviceId = getDeviceId(db);

  db.prepare(
    `INSERT INTO sources (
      id, name, base_url, source_type, check_frequency_cron, requires_login,
      extraction_rules_json, enabled, health_status, created_at, updated_at,
      sync_version, modified_by_device_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    name,
    normalizedUrl,
    input.sourceType,
    input.checkFrequencyCron?.trim() || '0 9 * * *',
    input.requiresLogin ? 1 : 0,
    input.extractionRules ? JSON.stringify(input.extractionRules) : null,
    input.enabled === false ? 0 : 1,
    input.sourceType === 'manual' ? 'manual_only' : 'healthy',
    now,
    now,
    syncVersion,
    deviceId
  );

  logActivity(db, {
    level: 'info',
    category: 'system',
    sourceId: id,
    message: `Added source "${name}"`,
    details: { baseUrl: normalizedUrl, sourceType: input.sourceType },
  });

  const created = getSourceById(db, id);
  if (!created) {
    throw new Error('Failed to retrieve newly created source.');
  }
  return created;
}

export function updateSource(db: DatabaseSync, input: UpdateSourceInput): Source {
  const existing = getSourceById(db, input.id);
  if (!existing) {
    throw new Error(`Source not found: ${input.id}`);
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('Source name cannot be empty.');
  }

  const nextUrl =
    input.baseUrl !== undefined ? validateAndNormalizeSourceUrl(input.baseUrl) : existing.baseUrl;
  const nextType = input.sourceType ?? existing.sourceType;
  const nextRules =
    input.extractionRules !== undefined ? input.extractionRules : existing.extractionRules;
  const nextEnabled = input.enabled !== undefined ? input.enabled : existing.enabled;
  const nextRequiresLogin =
    input.requiresLogin !== undefined ? input.requiresLogin : existing.requiresLogin;
  const nextCron = input.checkFrequencyCron?.trim() || existing.checkFrequencyCron;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE sources SET
      name = ?,
      base_url = ?,
      source_type = ?,
      check_frequency_cron = ?,
      requires_login = ?,
      extraction_rules_json = ?,
      enabled = ?,
      updated_at = ?,
      sync_version = ?,
      modified_by_device_id = ?
     WHERE id = ?`
  ).run(
    nextName,
    nextUrl,
    nextType,
    nextCron,
    nextRequiresLogin ? 1 : 0,
    nextRules ? JSON.stringify(nextRules) : null,
    nextEnabled ? 1 : 0,
    now,
    allocateSyncVersion(db),
    getDeviceId(db),
    existing.id
  );

  const updated = getSourceById(db, existing.id);
  if (!updated) {
    throw new Error('Failed to load updated source.');
  }
  return updated;
}

/**
 * Soft-deletes a source using a tombstone timestamp so future LAN sync replicates deletions.
 */
export function deleteSource(db: DatabaseSync, id: string): void {
  const existing = getSourceById(db, id);
  if (!existing) {
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE sources
     SET deleted_at = ?, updated_at = ?, enabled = 0, sync_version = ?, modified_by_device_id = ?
     WHERE id = ?`
  ).run(now, now, allocateSyncVersion(db), getDeviceId(db), id);

  // Clean up any associated local credential so no orphaned secret remains
  db.prepare('DELETE FROM local_secrets WHERE secret_key = ?').run(`source_login:${id}`);

  logActivity(db, {
    level: 'info',
    category: 'system',
    sourceId: id,
    message: `Deleted source "${existing.name}"`,
  });
}

/**
 * Exports a credential-free JSON source pack safe to share with other students.
 */
export function exportSourcePack(db: DatabaseSync): SourcePackExport {
  const sources = listSources(db);
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    sources: sources.map((source) => ({
      name: source.name,
      baseUrl: source.baseUrl,
      sourceType: source.sourceType,
      checkFrequencyCron: source.checkFrequencyCron,
      requiresLogin: source.requiresLogin,
      extractionRules: source.extractionRules,
    })),
  };
}

export function importSourcePack(
  db: DatabaseSync,
  pack: SourcePackExport
): { importedCount: number; skippedCount: number } {
  if (pack.schemaVersion !== 1 || !Array.isArray(pack.sources)) {
    throw new Error('Invalid source pack format.');
  }

  const existingUrls = new Set(listSources(db).map((s) => s.baseUrl));
  let importedCount = 0;
  let skippedCount = 0;

  for (const item of pack.sources) {
    if (!item.name || !item.baseUrl || !isSafeExternalUrl(item.baseUrl)) {
      skippedCount += 1;
      continue;
    }

    const normalized = normalizeWebUrl(item.baseUrl);
    if (existingUrls.has(normalized)) {
      skippedCount += 1;
      continue;
    }

    createSource(db, {
      name: item.name,
      baseUrl: normalized,
      sourceType: item.sourceType,
      checkFrequencyCron: item.checkFrequencyCron,
      requiresLogin: item.requiresLogin,
      extractionRules: item.extractionRules,
    });
    existingUrls.add(normalized);
    importedCount += 1;
  }

  return { importedCount, skippedCount };
}
