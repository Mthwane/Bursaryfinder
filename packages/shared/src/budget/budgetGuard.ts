import type { ApiUsageSummary, BudgetCheckResult, MonthlyBudgetConfig } from '../types/domain.js';

export function calculateTavilyCredits(searchDepth: 'basic' | 'advanced' = 'basic'): number {
  return searchDepth === 'advanced' ? 2 : 1;
}

export function getMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function estimateRemainingBudget(
  usage: ApiUsageSummary,
  config: MonthlyBudgetConfig
): { remainingTavilyCredits: number; remainingBudgetZar: number } {
  const remainingTavilyCredits = Math.max(0, config.tavilyMonthlyCreditLimit - usage.tavilyCreditsUsed);
  const remainingBudgetZar = Math.max(0, Number((config.monthlyCapZar - usage.totalCostZar).toFixed(2)));
  return { remainingTavilyCredits, remainingBudgetZar };
}

/**
 * Pre-flight guard for Tavily API requests so searches halt before exceeding free credits or budget.
 */
export function canSpendTavilyCredits(
  usage: ApiUsageSummary,
  config: MonthlyBudgetConfig,
  creditsNeeded: number
): BudgetCheckResult {
  const { remainingTavilyCredits, remainingBudgetZar } = estimateRemainingBudget(usage, config);

  if (creditsNeeded <= 0) {
    return { allowed: true, remainingTavilyCredits, remainingBudgetZar };
  }

  if (usage.tavilyCreditsUsed + creditsNeeded > config.tavilyMonthlyCreditLimit) {
    return {
      allowed: false,
      reason: `Monthly Tavily credit cap reached (${usage.tavilyCreditsUsed}/${config.tavilyMonthlyCreditLimit} credits used).`,
      remainingTavilyCredits,
      remainingBudgetZar,
    };
  }

  return {
    allowed: true,
    remainingTavilyCredits: remainingTavilyCredits - creditsNeeded,
    remainingBudgetZar,
  };
}

/**
 * Pre-flight guard for optional AI extraction requests using ZAR spend limits.
 */
export function canSpendAiCost(
  usage: ApiUsageSummary,
  config: MonthlyBudgetConfig,
  estimatedCostUsd: number
): BudgetCheckResult {
  const { remainingTavilyCredits, remainingBudgetZar } = estimateRemainingBudget(usage, config);
  const estimatedCostZar = estimatedCostUsd * config.zarPerUsd;

  if (config.freeTierOnlyMode && estimatedCostUsd > 0) {
    return {
      allowed: false,
      reason: 'Free-tier-only mode is enabled in Settings; paid AI calls are blocked.',
      remainingTavilyCredits,
      remainingBudgetZar,
    };
  }

  if (usage.totalCostZar + estimatedCostZar > config.monthlyCapZar) {
    return {
      allowed: false,
      reason: `Monthly budget cap of R${config.monthlyCapZar.toFixed(2)} would be exceeded.`,
      remainingTavilyCredits,
      remainingBudgetZar,
    };
  }

  return {
    allowed: true,
    remainingTavilyCredits,
    remainingBudgetZar: Math.max(0, Number((remainingBudgetZar - estimatedCostZar).toFixed(2))),
  };
}
