import type { ModelLimits } from "../../types.ts";

/**
 * Default threshold for context window usage (80%)
 */
export const DEFAULT_THRESHOLD = 0.8;

/**
 * Model limits registry
 *
 * contextWindow is a 400K budget we chose; these models support up to 1M.
 * inputLimit is contextWindow - outputLimit.
 */
const MODEL_LIMITS: Record<string, ModelLimits> = {
  "claude-sonnet-5-5": {
    inputLimit: 272_000,
    outputLimit: 128_000,
    contextWindow: 400_000,
  },
  "claude-haiku-5-5": {
    inputLimit: 272_000,
    outputLimit: 128_000,
    contextWindow: 400_000,
  },
  "claude-opus-5-6": {
    inputLimit: 272_000,
    outputLimit: 128_000,
    contextWindow: 400_000,
  },
};

/**
 * Default limits used when model is not found in registry
 */
const DEFAULT_LIMITS: ModelLimits = {
  inputLimit: 128_000,
  outputLimit: 16_000,
  contextWindow: 128_000,
};

/**
 * Get token limits for a specific model.
 * Falls back to default limits if model not found.
 */
export function getModelLimits(model: string): ModelLimits {
  // Direct match
  if (MODEL_LIMITS[model]) {
    return MODEL_LIMITS[model];
  }

  // Check for other variants
  if (model.startsWith("claude-")) {
    return MODEL_LIMITS["claude-sonnet-5-5"];
  }

  return DEFAULT_LIMITS;
}

/**
 * Check if token usage exceeds the threshold
 */
export function isOverThreshold(
  totalTokens: number,
  contextWindow: number,
  threshold: number = DEFAULT_THRESHOLD,
): boolean {
  return totalTokens >= contextWindow * threshold;
}

/**
 * Calculate usage percentage
 */
export function calculateUsagePercentage(
  totalTokens: number,
  contextWindow: number,
): number {
  return (totalTokens / contextWindow) * 100;
}
