import { evaluate } from "@lmnr-ai/lmnr";

import { toolSelectionScore } from "./evaluators.ts";
import type {
  EvalData,
  EvalTarget,
  SingleTurnDatasetEntry,
  SingleTurnResult,
} from "./types.ts";
import dataset from "./data/file-tools.json" with { type: "json" };
import { singleTurnExecutorWithMocks } from "./executors.ts";

evaluate<EvalData, EvalTarget, SingleTurnResult>({
  data: dataset as SingleTurnDatasetEntry[],
  executor: singleTurnExecutorWithMocks,
  evaluators: {
    toolSelectionScore: (output, target) => {
      if (!target) return 0;
      if (target.category === "secondary") return 1;
      return toolSelectionScore(output, target);
    },
  },
  groupName: "file-tools-selection",
});
