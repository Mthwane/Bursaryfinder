import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { ActivityLogEntry } from '@bursaryfinder/shared';

export interface LogActivityInput {
  level: ActivityLogEntry['level'];
  category: ActivityLogEntry['category'];
  sourceId?: string | null;
  message: string;
  details?: Record<string, unknown>;
}

export function logActivity(db: DatabaseSync, input: LogActivityInput): ActivityLogEntry {
  const entry: ActivityLogEntry = {
    id: randomUUID(),
    level: input.level,
    category: input.category,
    sourceId: input.sourceId ?? null,
    message: input.message,
    detailsJson: input.details ? JSON.stringify(input.details) : null,
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO activity_log (id, level, category, source_id, message, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.id,
    entry.level,
    entry.category,
    entry.sourceId,
    entry.message,
    entry.detailsJson,
    entry.createdAt
  );

  return entry;
}

export function listActivityLogs(db: DatabaseSync, limit = 100): ActivityLogEntry[] {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT id, level, category, source_id, message, details_json, created_at
       FROM activity_log
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(safeLimit) as Array<{
    id: string;
    level: ActivityLogEntry['level'];
    category: ActivityLogEntry['category'];
    source_id: string | null;
    message: string;
    details_json: string | null;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    level: row.level,
    category: row.category,
    sourceId: row.source_id,
    message: row.message,
    detailsJson: row.details_json,
    createdAt: row.created_at,
  }));
}
