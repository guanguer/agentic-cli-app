import { evaluate } from "@lmnr-ai/lmnr";

import { forbiddenToolsScore, llmJudge, toolOrderScore } from "./evaluators.ts";
import type {
  MultiTurnDatasetEntry,
  MultiTurnEvalData,
  MultiTurnResult,
  MultiTurnTarget,
} from "./types.ts";
import dataset from "./data/agent-multiturn.json" with { type: "json" };
import { multiTurnWithMocks } from "./executors.ts";

evaluate<MultiTurnEvalData, MultiTurnTarget, MultiTurnResult>({
  data: dataset as unknown as MultiTurnDatasetEntry[],
  executor: multiTurnWithMocks,
  evaluators: {
    outputQuality: (output, target) => (target ? llmJudge(output, target) : 0),
    toolOrder: (output, target) =>
      target ? toolOrderScore(output, target) : 0,
    forbiddenTools: (output, target) =>
      target ? forbiddenToolsScore(output, target) : 0,
  },
  config: {
    projectApiKey: process.env.LMNR_PROJECT_API_KEY,
  },
  groupName: "agent-multiturn",
});
