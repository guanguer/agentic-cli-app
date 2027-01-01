import assert from "node:assert/strict";
import { test } from "node:test";
import type { ModelMessage } from "ai";

import { filterCompatibleMessages } from "../src/agent/filterMessages.ts";

test("drops empty assistant messages and keeps tool calls and results", () => {
  const user: ModelMessage = { role: "user", content: "hi" };
  const toolCall: ModelMessage = {
    role: "assistant",
    content: [
      { type: "tool-call", toolCallId: "a", toolName: "lookup", input: {} },
    ],
  };
  const toolResult: ModelMessage = {
    role: "assistant",
    content: [
      {
        type: "tool-result",
        toolCallId: "b",
        toolName: "webSearch",
        output: { type: "json", value: [] },
      },
    ],
  };
  const empty: ModelMessage[] = [
    { role: "assistant", content: "  " },
    { role: "assistant", content: [] },
    { role: "assistant", content: [{ type: "text", text: "" }] },
  ];

  assert.deepEqual(
    filterCompatibleMessages([user, ...empty, toolCall, toolResult]),
    [user, toolCall, toolResult],
  );
});
