import { tool, type ModelMessage, type ToolSet } from "ai";
import { z } from "zod";

import { SYSTEM_PROMPT } from "../src/agent/system/prompt.ts";
import type { EvalData, MultiTurnEvalData } from "./types.ts";

/**
 * Build mocked tools from data config.
 * Each tool return its configured mockReturn value.
 */
export const buildMockedTools = (
  mockTools: MultiTurnEvalData["mockTools"],
): ToolSet => {
  const tools: ToolSet = {};

  for (const [name, config] of Object.entries(mockTools)) {
    // Build parameter schema dynamically
    const paramSchema: Record<string, z.ZodString> = {};
    for (const paramName of Object.keys(config.parameters)) {
      paramSchema[paramName] = z.string();
    }

    tools[name] = tool({
      description: config.description,
      inputSchema: z.object(paramSchema),
      execute: async () => config.mockReturn,
    });
  }
  return tools;
};

/**
 * Resolve the system prompt (passed via generateText's `instructions` option)
 */
export const buildInstructions = (
  data: EvalData | { systemPrompt?: string },
): string => data.systemPrompt ?? SYSTEM_PROMPT;

/**
 * Build message array from eval data.
 * System prompt is NOT included: AI SDK v7 requires it in `instructions`.
 */
export const buildMessages = (
  data: EvalData | { prompt?: string },
): ModelMessage[] => [{ role: "user", content: data.prompt! }];
