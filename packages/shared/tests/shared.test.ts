import { describe, expect, it } from 'vitest';
import {
  canSpendAiCost,
  canSpendTavilyCredits,
  DEFAULT_BUDGET_CONFIG,
  isSafeExternalUrl,
  normalizeWebUrl,
} from '../src/index.js';

describe('urlValidator', () => {
  it('allows http and https URLs and rejects unsafe schemes', () => {
    expect(isSafeExternalUrl('https://www.bursaries.co.za/it-2027')).toBe(true);
    expect(isSafeExternalUrl('http://example.com')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('file:///C:/Windows/System32')).toBe(false);
    expect(isSafeExternalUrl('not a url')).toBe(false);
  });

  it('strips tracking query params and fragments when normalizing', () => {
    const cleaned = normalizeWebUrl('https://example.co.za/bursary/?utm_source=google&id=42#top');
    expect(cleaned).toBe('https://example.co.za/bursary?id=42');
  });
});

describe('budgetGuard', () => {
  const baseUsage = {
    monthKey: '2026-12',
    tavilyCreditsUsed: 999,
    aiTokensIn: 0,
    aiTokensOut: 0,
    aiCostUsd: 0,
    totalCostZar: 45,
  };

  it('blocks Tavily requests that exceed the monthly credit limit', () => {
    const ok = canSpendTavilyCredits(baseUsage, DEFAULT_BUDGET_CONFIG, 1);
    expect(ok.allowed).toBe(true);
    expect(ok.remainingTavilyCredits).toBe(0);

    const blocked = canSpendTavilyCredits(baseUsage, DEFAULT_BUDGET_CONFIG, 2);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain('credit cap');
  });

  it('blocks paid AI calls when freeTierOnlyMode is enabled or ZAR cap is exceeded', () => {
    const blockedFreeMode = canSpendAiCost(baseUsage, DEFAULT_BUDGET_CONFIG, 0.05);
    expect(blockedFreeMode.allowed).toBe(false);

    const paidAllowedConfig = { ...DEFAULT_BUDGET_CONFIG, freeTierOnlyMode: false };
    const withinCap = canSpendAiCost(baseUsage, paidAllowedConfig, 0.2);
    expect(withinCap.allowed).toBe(true);

    const overCap = canSpendAiCost(baseUsage, paidAllowedConfig, 0.5);
    expect(overCap.allowed).toBe(false);
    expect(overCap.reason).toContain('R50.00');
  });
});
