import type { DatabaseSync } from 'node:sqlite';
import type { SecretStatus } from '@bursaryfinder/shared';

export interface SecretCryptoProvider {
  isEncryptionAvailable(): boolean;
  encryptString(plaintext: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export function maskSecretForHint(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (trimmed.length <= 4) {
    return '••••';
  }
  return `••••${trimmed.slice(-4)}`;
}

/**
 * Encrypts API keys and credentials at rest using Electron's safeStorage (Windows DPAPI).
 * Plaintext secrets are strictly kept inside the Electron main process and never exposed over IPC.
 */
export class SecretsStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly crypto: SecretCryptoProvider
  ) {}

  isAvailable(): boolean {
    return this.crypto.isEncryptionAvailable();
  }

  saveSecret(secretKey: string, plaintextValue: string, labelHint?: string): SecretStatus {
    if (!this.crypto.isEncryptionAvailable()) {
      throw new Error('OS-level encryption (Electron safeStorage) is not available on this system.');
    }
    const cleanKey = secretKey.trim();
    const cleanSecret = plaintextValue.trim();
    if (!cleanKey || !cleanSecret) {
      throw new Error('Secret key and value must not be empty.');
    }

    const encryptedBuf = this.crypto.encryptString(cleanSecret);
    const encryptedB64 = encryptedBuf.toString('base64');
    const hint = labelHint?.trim() || maskSecretForHint(cleanSecret);
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT OR REPLACE INTO local_secrets (secret_key, encrypted_blob_b64, label_hint, updated_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(cleanKey, encryptedB64, hint, now);

    return {
      secretKey: cleanKey,
      configured: true,
      labelHint: hint,
      updatedAt: now,
    };
  }

  /**
   * Decrypts a secret for Main-process service callers only (never return this over IPC).
   */
  getPlainSecret(secretKey: string): string | null {
    const row = this.db
      .prepare('SELECT encrypted_blob_b64 FROM local_secrets WHERE secret_key = ?')
      .get(secretKey) as { encrypted_blob_b64: string } | undefined;

    if (!row) {
      return null;
    }
    if (!this.crypto.isEncryptionAvailable()) {
      throw new Error('OS-level encryption (Electron safeStorage) is not available to decrypt secrets.');
    }
    const buffer = Buffer.from(row.encrypted_blob_b64, 'base64');
    return this.crypto.decryptString(buffer);
  }

  listStatuses(): SecretStatus[] {
    const rows = this.db
      .prepare('SELECT secret_key, label_hint, updated_at FROM local_secrets ORDER BY secret_key ASC')
      .all() as Array<{ secret_key: string; label_hint: string | null; updated_at: string }>;

    return rows.map((row) => ({
      secretKey: row.secret_key,
      configured: true,
      labelHint: row.label_hint,
      updatedAt: row.updated_at,
    }));
  }

  deleteSecret(secretKey: string): void {
    this.db.prepare('DELETE FROM local_secrets WHERE secret_key = ?').run(secretKey);
  }
}
