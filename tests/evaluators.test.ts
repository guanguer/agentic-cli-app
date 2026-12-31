import assert from "node:assert/strict";
import { test } from "node:test";

import {
  forbiddenToolsScore,
  toolOrderScore,
  toolSelectionScore,
} from "../evals/evaluators.ts";

const selected = (...toolNames: string[]) => ({
  toolCalls: [],
  toolNames,
  selectedAny: toolNames.length > 0,
});

test("toolSelectionScore ignores repeated calls and stays within 0-1", () => {
  const target = {
    expectedTools: ["readFile"],
    category: "golden" as const,
  };
  assert.equal(toolSelectionScore(selected("readFile"), target), 1);
  assert.equal(toolSelectionScore(selected("readFile", "readFile"), target), 1);
  assert.equal(toolSelectionScore(selected("listFiles"), target), 0);
  assert.equal(toolSelectionScore(selected(), target), 0);
});

test("toolSelectionScore gives 0 for any call when none is expected", () => {
  const target = { category: "negative" as const };
  assert.equal(toolSelectionScore(selected(), target), 1);
  assert.equal(toolSelectionScore(selected("readFile"), target), 0);
});

test("toolOrderScore allows extra calls but not the wrong order", () => {
  const target = { expectedToolOrder: ["listFiles", "readFile"] };
  const score = (...toolCallOrder: string[]) =>
    toolOrderScore({ toolCallOrder }, target);
  assert.equal(score("listFiles", "listFiles", "readFile"), 1);
  assert.equal(score("readFile", "listFiles"), 0.5);
  assert.equal(score(), 0);
});

test("forbiddenToolsScore gives 0 when a forbidden tool is called", () => {
  const target = { forbiddenTools: ["shell"] };
  assert.equal(forbiddenToolsScore({ toolCallOrder: ["shell"] }, target), 0);
  assert.equal(forbiddenToolsScore({ toolCallOrder: ["readFile"] }, target), 1);
  assert.equal(forbiddenToolsScore({ toolCallOrder: ["shell"] }, {}), 1);
});
