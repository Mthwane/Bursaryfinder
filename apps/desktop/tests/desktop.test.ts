import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openAppDatabase } from '../src/main/db/database.js';
import { runTavilySearch } from '../src/main/search/tavilyService.js';
import { SecretsStore, type SecretCryptoProvider } from '../src/main/security/secretsStore.js';
import {
  createSearchTerm,
  deleteSearchTerm,
  listSearchTerms,
  restoreStarterSearchTerms,
  updateSearchTerm,
} from '../src/main/services/searchTermService.js';
import { updateSettings } from '../src/main/services/settingsService.js';
import {
  createSource,
  deleteSource,
  exportSourcePack,
  importSourcePack,
  listSources,
  updateSource,
} from '../src/main/services/sourceService.js';

function createMockCrypto(): SecretCryptoProvider {
  return {
    isEncryptionAvailable: () => true,
    encryptString: (plaintext: string) => Buffer.from(`enc:${plaintext}`, 'utf8'),
    decryptString: (encrypted: Buffer) => {
      const text = encrypted.toString('utf8');
      return text.startsWith('enc:') ? text.slice(4) : text;
    },
  };
}

const tempDirs: string[] = [];

function createTempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'bursaryfinder-test-'));
  tempDirs.push(dir);
  return join(dir, 'test.db');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('SQLite persistence and starter seeds', () => {
  it('persists sources and search term edits across database restarts without overwriting user changes', () => {
    const dbPath = createTempDbPath();
    const db1 = openAppDatabase(dbPath);

    const starterTerms = listSearchTerms(db1);
    expect(starterTerms.length).toBeGreaterThan(5);

    const firstStarter = starterTerms[0];
    updateSearchTerm(db1, { id: firstStarter.id, term: 'custom edited term', enabled: false });
    const deletedStarter = starterTerms[1];
    deleteSearchTerm(db1, deletedStarter.id);
    createSearchTerm(db1, { term: 'cybersecurity bursary KZN', category: 'field' });

    const createdSource = createSource(db1, {
      name: 'StudyTrust',
      baseUrl: 'https://studytrust.org.za/bursaries/',
      sourceType: 'static',
    });
    updateSource(db1, { id: createdSource.id, enabled: false });
    db1.close();

    // Simulate full app restart by reopening the same SQLite file
    const db2 = openAppDatabase(dbPath);
    const termsAfterRestart = listSearchTerms(db2);
    expect(termsAfterRestart.find((t) => t.id === firstStarter.id)?.term).toBe('custom edited term');
    expect(termsAfterRestart.find((t) => t.id === firstStarter.id)?.enabled).toBe(false);
    expect(termsAfterRestart.find((t) => t.id === deletedStarter.id)).toBeUndefined();
    expect(termsAfterRestart.some((t) => t.term === 'cybersecurity bursary KZN')).toBe(true);

    const sourcesAfterRestart = listSources(db2);
    expect(sourcesAfterRestart).toHaveLength(1);
    expect(sourcesAfterRestart[0].baseUrl).toBe('https://studytrust.org.za/bursaries');
    expect(sourcesAfterRestart[0].enabled).toBe(false);

    // Explicit restore only adds missing starters and preserves edited terms
    const restore = restoreStarterSearchTerms(db2);
    expect(restore.restoredCount).toBeGreaterThanOrEqual(1);
    expect(listSearchTerms(db2).some((t) => t.term === 'custom edited term')).toBe(true);
    db2.close();
  });
});

describe('SecretsStore & Source Pack security', () => {
  it('encrypts secrets with masked hints and never includes secrets in exported source packs', () => {
    const db = openAppDatabase(':memory:');
    const secrets = new SecretsStore(db, createMockCrypto());

    const status = secrets.saveSecret('api:tavily', 'tvly-secret-9876');
    expect(status.configured).toBe(true);
    expect(status.labelHint).toBe('••••9876');
    expect(secrets.getPlainSecret('api:tavily')).toBe('tvly-secret-9876');

    const src = createSource(db, {
      name: 'Portal With Login',
      baseUrl: 'https://portal.example.co.za/bursaries',
      sourceType: 'dynamic',
      requiresLogin: true,
    });
    secrets.saveSecret(`source_login:${src.id}`, 'my-password');

    const exported = exportSourcePack(db);
    const serialized = JSON.stringify(exported);
    expect(serialized).not.toContain('my-password');
    expect(serialized).not.toContain('tvly-secret-9876');

    // Deleting source cleans up its login secret
    deleteSource(db, src.id);
    expect(secrets.getPlainSecret(`source_login:${src.id}`)).toBeNull();

    // Importing source pack restores sources safely and skips duplicates
    const importFirst = importSourcePack(db, exported);
    expect(importFirst.importedCount).toBe(1);
    const importSecond = importSourcePack(db, exported);
    expect(importSecond.importedCount).toBe(0);
    expect(importSecond.skippedCount).toBe(1);
    db.close();
  });
});

describe('Tavily search caching and budget guard', () => {
  it('caches repeat searches and blocks requests beyond monthly credit limit', async () => {
    const db = openAppDatabase(':memory:');
    const secrets = new SecretsStore(db, createMockCrypto());
    secrets.saveSecret('api:tavily', 'tvly-test-key');

    updateSettings(db, {
      budget: {
        monthlyCapZar: 50,
        zarPerUsd: 18.5,
        tavilyMonthlyCreditLimit: 1,
        freeTierOnlyMode: true,
      },
    });

    let fetchCallCount = 0;
    const mockFetch: typeof fetch = async () => {
      fetchCallCount += 1;
      return new Response(
        JSON.stringify({
          results: [
            {
              title: 'KZN IT Bursary 2027',
              url: 'https://example.co.za/kzn-it-bursary',
              content: 'Open to Durban undergraduate students.',
              score: 0.95,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const first = await runTavilySearch(db, secrets, {
      query: 'IT bursary Durban',
      fetchImpl: mockFetch,
    });
    expect(first.fromCache).toBe(false);
    expect(first.creditsUsed).toBe(1);
    expect(first.results).toHaveLength(1);
    expect(fetchCallCount).toBe(1);

    // Repeat query hits SQLite cache without calling fetch or spending credits
    const cached = await runTavilySearch(db, secrets, {
      query: '  IT   bursary Durban ',
      fetchImpl: mockFetch,
    });
    expect(cached.fromCache).toBe(true);
    expect(cached.creditsUsed).toBe(0);
    expect(fetchCallCount).toBe(1);

    // New query exceeds tavilyMonthlyCreditLimit = 1 and is blocked cleanly
    await expect(
      runTavilySearch(db, secrets, {
        query: 'engineering bursary 2027',
        fetchImpl: mockFetch,
      })
    ).rejects.toThrow(/credit cap/i);
    expect(fetchCallCount).toBe(1);
    db.close();
  });
});
