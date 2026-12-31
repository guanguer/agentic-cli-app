import z from "zod";
import { generateText, Output } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { JUDGE_MODEL } from "./config.ts";
import type {
  EvalTarget,
  SingleTurnResult,
  MultiTurnResult,
  MultiTurnTarget,
} from "./types.ts";

const judgeSchema = z.object({
  score: z
    .number()
    .min(1)
    .max(10)
    .describe("Score from 1-10 where 10 is perfect"),
  reason: z.string().describe("Brief explanation for the score"),
});

export const llmJudge = async (
  result: MultiTurnResult,
  target: MultiTurnTarget,
) => {
  const { output } = await generateText({
    model: anthropic(JUDGE_MODEL),
    output: Output.object({
      schema: judgeSchema,
      name: "evaluation",
      description: "Evaluation of an AI agent response",
    }),
    reasoning: "high",
    instructions: {
      role: "system",
      content: `You are an evaluation judge. Score the agent's response on a scale of 1-10.
    
    Scoring criteria:
    - 10: Response fully addresses the task using tool results correctly
    - 7-9: Response is mostly correct with minor issues
    - 4-6: Response partially addresses the task
    - 1-3: Response is mostly incorrect or irrelevant`,
    },
    messages: [
      {
        role: "user",
        content: `Task: ${target.originalTask}
        Tools Called: ${JSON.stringify(result.toolCallOrder)}
        Tool Results provided: ${JSON.stringify(target.mockToolResults)}

        Agent's final answer:
        ${result.text}

        Evaluate if this response correctly uses the tool results to answer the task
        `,
      },
    ],
  });
  return output.score / 10;
};

/**
 * Evaluator: F1 score for tool selection, between 0 and 1.
 * With no expected tools, any tool call scores 0.
 */
export function toolSelectionScore(
  output: SingleTurnResult,
  target: EvalTarget,
): number {
  if (!target.expectedTools?.length) {
    return output.selectedAny ? 0 : 1;
  }

  const expected = new Set(target.expectedTools);
  const selected = new Set(output.toolNames);

  const hits = [...selected].filter((t) => expected.has(t)).length;
  const precision = selected.size > 0 ? hits / selected.size : 0;
  const recall = hits / expected.size;

  if (precision + recall === 0) return 0;
  return (2 * precision * recall) / (precision + recall);
}

/**
 * Evaluator: share of the expected tools that were called in the expected
 * order. Extra calls in between are allowed.
 */
export function toolOrderScore(
  output: Pick<MultiTurnResult, "toolCallOrder">,
  target: Pick<MultiTurnTarget, "expectedToolOrder">,
): number {
  const expected = target.expectedToolOrder ?? [];
  if (expected.length === 0) return 1;

  let matched = 0;
  for (const name of output.toolCallOrder) {
    if (name === expected[matched]) matched++;
  }
  return matched / expected.length;
}

/** Evaluator: 0 if any forbidden tool was called, otherwise 1. */
export function forbiddenToolsScore(
  output: Pick<MultiTurnResult, "toolCallOrder">,
  target: Pick<MultiTurnTarget, "forbiddenTools">,
): number {
  const forbidden = new Set(target.forbiddenTools);
  return output.toolCallOrder.some((name) => forbidden.has(name)) ? 0 : 1;
}
