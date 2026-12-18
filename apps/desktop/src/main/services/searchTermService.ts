import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  STARTER_SEARCH_TERMS,
  type CreateSearchTermInput,
  type SearchTerm,
  type UpdateSearchTermInput,
} from '@bursaryfinder/shared';
import { allocateSyncVersion, getDeviceId } from '../db/database.js';

interface SearchTermRow {
  id: string;
  term: string;
  category: SearchTerm['category'];
  enabled: number;
  is_starter: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_version: number;
  modified_by_device_id: string;
}

function mapSearchTerm(row: SearchTermRow): SearchTerm {
  return {
    id: row.id,
    term: row.term,
    category: row.category,
    enabled: Boolean(row.enabled),
    isStarter: Boolean(row.is_starter),
    lastUsedAt: row.last_used_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncVersion: row.sync_version,
    modifiedByDeviceId: row.modified_by_device_id,
  };
}

export function listSearchTerms(db: DatabaseSync): SearchTerm[] {
  const rows = db
    .prepare('SELECT * FROM search_terms WHERE deleted_at IS NULL ORDER BY category ASC, term ASC')
    .all() as unknown as SearchTermRow[];
  return rows.map(mapSearchTerm);
}

export function createSearchTerm(db: DatabaseSync, input: CreateSearchTermInput): SearchTerm {
  const cleanTerm = input.term.trim();
  if (!cleanTerm) {
    throw new Error('Search term must not be empty.');
  }

  const now = new Date().toISOString();
  const id = randomUUID();
  const syncVersion = allocateSyncVersion(db);
  const deviceId = getDeviceId(db);

  db.prepare(
    `INSERT INTO search_terms (
      id, term, category, enabled, is_starter,
      created_at, updated_at, sync_version, modified_by_device_id
    ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)`
  ).run(id, cleanTerm, input.category, input.enabled === false ? 0 : 1, now, now, syncVersion, deviceId);

  const row = db.prepare('SELECT * FROM search_terms WHERE id = ?').get(id) as unknown as SearchTermRow;
  return mapSearchTerm(row);
}

export function updateSearchTerm(db: DatabaseSync, input: UpdateSearchTermInput): SearchTerm {
  const existing = db
    .prepare('SELECT * FROM search_terms WHERE id = ? AND deleted_at IS NULL')
    .get(input.id) as unknown as SearchTermRow | undefined;

  if (!existing) {
    throw new Error(`Search term not found: ${input.id}`);
  }

  const nextTerm = input.term !== undefined ? input.term.trim() : existing.term;
  if (!nextTerm) {
    throw new Error('Search term cannot be empty.');
  }

  const nextCategory = input.category ?? existing.category;
  const nextEnabled = input.enabled !== undefined ? (input.enabled ? 1 : 0) : existing.enabled;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE search_terms
     SET term = ?, category = ?, enabled = ?, updated_at = ?, sync_version = ?, modified_by_device_id = ?
     WHERE id = ?`
  ).run(nextTerm, nextCategory, nextEnabled, now, allocateSyncVersion(db), getDeviceId(db), existing.id);

  const updated = db
    .prepare('SELECT * FROM search_terms WHERE id = ?')
    .get(existing.id) as unknown as SearchTermRow;
  return mapSearchTerm(updated);
}

export function deleteSearchTerm(db: DatabaseSync, id: string): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE search_terms
     SET deleted_at = ?, updated_at = ?, enabled = 0, sync_version = ?, modified_by_device_id = ?
     WHERE id = ? AND deleted_at IS NULL`
  ).run(now, now, allocateSyncVersion(db), getDeviceId(db), id);
}

/**
 * Restores only starter terms that are missing from active rows without altering user edits.
 */
export function restoreStarterSearchTerms(db: DatabaseSync): { restoredCount: number } {
  const activeLower = new Set(listSearchTerms(db).map((t) => t.term.toLowerCase()));
  const now = new Date().toISOString();
  const deviceId = getDeviceId(db);
  let restoredCount = 0;

  const insertStmt = db.prepare(
    `INSERT INTO search_terms (
      id, term, category, enabled, is_starter,
      created_at, updated_at, sync_version, modified_by_device_id
    ) VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?)`
  );

  for (const seed of STARTER_SEARCH_TERMS) {
    if (activeLower.has(seed.term.toLowerCase())) {
      continue;
    }
    insertStmt.run(
      randomUUID(),
      seed.term,
      seed.category,
      now,
      now,
      allocateSyncVersion(db),
      deviceId
    );
    restoredCount += 1;
  }

  return { restoredCount };
}
