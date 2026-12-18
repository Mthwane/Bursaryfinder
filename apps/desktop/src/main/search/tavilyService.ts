import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  calculateTavilyCredits,
  canSpendTavilyCredits,
  getMonthKey,
  isSafeExternalUrl,
  type ApiUsageSummary,
  type TavilySearchResponse,
  type TavilySearchResult,
} from '@bursaryfinder/shared';
import type { SecretsStore } from '../security/secretsStore.js';
import { logActivity } from '../services/activityService.js';
import { getSettings } from '../services/settingsService.js';

const TAVILY_ENDPOINT = 'https://api.tavily.com/search';
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function getMonthlyUsageSummary(db: DatabaseSync, monthKey = getMonthKey()): ApiUsageSummary {
  const row = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN service = 'tavily' THEN credits_used ELSE 0 END), 0) AS tavily_credits,
        COALESCE(SUM(CASE WHEN service = 'ai' THEN tokens_in ELSE 0 END), 0) AS ai_tokens_in,
        COALESCE(SUM(CASE WHEN service = 'ai' THEN tokens_out ELSE 0 END), 0) AS ai_tokens_out,
        COALESCE(SUM(CASE WHEN service = 'ai' THEN cost_usd ELSE 0 END), 0) AS ai_cost_usd,
        COALESCE(SUM(cost_zar), 0) AS total_cost_zar
       FROM api_usage_log
       WHERE month_key = ?`
    )
    .get(monthKey) as {
    tavily_credits: number;
    ai_tokens_in: number;
    ai_tokens_out: number;
    ai_cost_usd: number;
    total_cost_zar: number;
  };

  return {
    monthKey,
    tavilyCreditsUsed: Number(row.tavily_credits ?? 0),
    aiTokensIn: Number(row.ai_tokens_in ?? 0),
    aiTokensOut: Number(row.ai_tokens_out ?? 0),
    aiCostUsd: Number(row.ai_cost_usd ?? 0),
    totalCostZar: Number(row.total_cost_zar ?? 0),
  };
}

function hashQuery(normalizedQuery: string, maxResults: number): string {
  return createHash('sha256').update(`tavily:basic:${maxResults}:${normalizedQuery}`).digest('hex');
}

export interface TavilySearchOptions {
  query: string;
  maxResults?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Executes a cached, budget-guarded Tavily web search using the user's encrypted API key.
 */
export async function runTavilySearch(
  db: DatabaseSync,
  secrets: SecretsStore,
  options: TavilySearchOptions
): Promise<TavilySearchResponse> {
  const cleanQuery = options.query.trim().replace(/\s+/g, ' ');
  if (!cleanQuery) {
    throw new Error('Search query cannot be empty.');
  }

  const maxResults = Math.max(1, Math.min(10, options.maxResults ?? 5));
  const queryHash = hashQuery(cleanQuery.toLowerCase(), maxResults);
  const nowIso = new Date().toISOString();

  // 1. Return valid cached search results without spending credits
  const cached = db
    .prepare('SELECT response_json FROM search_cache WHERE query_hash = ? AND expires_at > ?')
    .get(queryHash, nowIso) as { response_json: string } | undefined;

  if (cached) {
    const parsedResults = JSON.parse(cached.response_json) as TavilySearchResult[];
    return {
      query: cleanQuery,
      results: parsedResults,
      fromCache: true,
      creditsUsed: 0,
    };
  }

  // 2. Ensure API key is configured
  const apiKey = secrets.getPlainSecret('api:tavily');
  if (!apiKey) {
    throw new Error('Tavily API key is not configured. Add it in the Credentials tab first.');
  }

  // 3. Enforce monthly credit / budget cap before hitting network
  const creditsNeeded = calculateTavilyCredits('basic');
  const settings = getSettings(db);
  const monthKey = getMonthKey();
  const usage = getMonthlyUsageSummary(db, monthKey);
  const guard = canSpendTavilyCredits(usage, settings.budget, creditsNeeded);

  if (!guard.allowed) {
    logActivity(db, {
      level: 'warn',
      category: 'search',
      message: guard.reason ?? 'Tavily search blocked by monthly budget cap.',
    });
    throw new Error(guard.reason ?? 'Monthly search budget cap reached.');
  }

  // 4. Call Tavily REST API
  const fetchFn = options.fetchImpl ?? fetch;
  const response = await fetchFn(TAVILY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: apiKey,
      query: cleanQuery,
      search_depth: 'basic',
      max_results: maxResults,
      include_answer: false,
      include_raw_content: false,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    logActivity(db, {
      level: 'error',
      category: 'search',
      message: `Tavily request failed with HTTP ${response.status}`,
      details: { query: cleanQuery, status: response.status },
    });
    throw new Error(`Tavily API returned HTTP ${response.status}: ${errorBody.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      content?: string;
      score?: number;
      published_date?: string;
    }>;
  };

  const results: TavilySearchResult[] = (payload.results ?? [])
    .filter((item) => item.url && isSafeExternalUrl(item.url))
    .map((item) => ({
      title: String(item.title ?? 'Untitled listing'),
      url: String(item.url),
      content: String(item.content ?? ''),
      score: Number(item.score ?? 0),
      publishedDate: item.published_date,
    }));

  const expiresAt = new Date(Date.now() + DEFAULT_CACHE_TTL_MS).toISOString();
  db.prepare(
    `INSERT OR REPLACE INTO search_cache (
      query_hash, provider, normalized_query, response_json, credits_used, fetched_at, expires_at
    ) VALUES (?, 'tavily', ?, ?, ?, ?, ?)`
  ).run(queryHash, cleanQuery.toLowerCase(), JSON.stringify(results), creditsNeeded, nowIso, expiresAt);

  db.prepare(
    `INSERT INTO api_usage_log (
      id, month_key, service, operation, credits_used, tokens_in, tokens_out, cost_usd, cost_zar, created_at
    ) VALUES (?, ?, 'tavily', 'basic_search', ?, 0, 0, 0, 0, ?)`
  ).run(randomUUID(), monthKey, creditsNeeded, nowIso);

  logActivity(db, {
    level: 'info',
    category: 'search',
    message: `Tavily search "${cleanQuery}" returned ${results.length} result(s)`,
    details: { creditsUsed: creditsNeeded, resultCount: results.length },
  });

  return {
    query: cleanQuery,
    results,
    fromCache: false,
    creditsUsed: creditsNeeded,
  };
}
