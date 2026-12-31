import assert from "node:assert/strict";
import { test } from "node:test";
import { simulateReadableStream, tool, type ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

import { runAgent } from "../src/agent/run.ts";
import type { ToolCallEnd } from "../src/types.ts";

type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>;
type Chunk =
  StreamResult["stream"] extends ReadableStream<infer Part> ? Part : never;

const history: ModelMessage[] = [{ role: "user", content: "hi" }];

const text = (delta: string): Chunk[] => [
  { type: "text-start", id: "t" },
  { type: "text-delta", id: "t", delta },
  { type: "text-end", id: "t" },
];
const call = (toolCallId: string, input = "{}"): Chunk => ({
  type: "tool-call",
  toolCallId,
  toolName: "lookup",
  input,
});
const end = (unified: "stop" | "tool-calls" | "length"): Chunk => ({
  type: "finish",
  finishReason: { unified, raw: undefined },
  usage: {
    inputTokens: {
      total: 1,
      noCache: 1,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: { total: 1, text: 1, reasoning: undefined },
  },
});

/** Model that streams one list of chunks per call, repeating the last. */
const mockModel = (...steps: Chunk[][]) => {
  let step = 0;
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: steps[Math.min(step++, steps.length - 1)]!,
      }),
    }),
  });
};

const lookup = (execute: () => Promise<unknown>) => ({
  lookup: tool({ description: "Look up", inputSchema: z.object({}), execute }),
});

const roles = (messages: ModelMessage[]) => messages.map((m) => m.role);

test("returns a plain reply without changing the caller's history", async () => {
  const tokens: string[] = [];
  const result = await runAgent(history, {
    model: mockModel([...text("hello"), end("stop")]),
    callbacks: { onToken: (token) => tokens.push(token) },
  });

  assert.equal(result.stopReason, "complete");
  assert.equal(result.text, "hello");
  assert.deepEqual(tokens, ["hello"]);
  assert.deepEqual(roles(result.messages), ["user", "assistant"]);
  assert.equal(history.length, 1);
});

test("runs parallel calls to one tool and reports each by id", async () => {
  const ended: ToolCallEnd[] = [];
  const result = await runAgent(history, {
    model: mockModel(
      [call("a"), call("b"), end("tool-calls")],
      [...text("done"), end("stop")],
    ),
    tools: lookup(async () => ({ ok: true })),
    callbacks: { onToolCallEnd: (c) => ended.push(c) },
  });

  assert.equal(result.text, "done");
  assert.deepEqual(ended.map((c) => c.id).sort(), ["a", "b"]);
  assert.equal(ended[0]?.result, '{"ok":true}');
  assert.deepEqual(roles(result.messages), [
    "user",
    "assistant",
    "tool",
    "assistant",
  ]);
});

test("reports a failing tool and lets the model continue", async () => {
  const ended: ToolCallEnd[] = [];
  const result = await runAgent(history, {
    model: mockModel(
      [call("a"), end("tool-calls")],
      [...text("sorry"), end("stop")],
    ),
    tools: lookup(async () => {
      throw new Error("boom");
    }),
    callbacks: { onToolCallEnd: (c) => ended.push(c) },
  });

  assert.deepEqual(ended, [{ id: "a", result: "boom", isError: true }]);
  assert.equal(result.stopReason, "complete");
});

test("keeps completed steps and partial text after a stream error", async () => {
  const result = await runAgent(history, {
    model: mockModel(
      [call("a"), end("tool-calls")],
      [...text("partial"), { type: "error", error: new Error("network") }],
    ),
    tools: lookup(async () => "ok"),
  });

  assert.equal(result.stopReason, "error");
  assert.match(String(result.error), /network/);
  assert.deepEqual(roles(result.messages), [
    "user",
    "assistant",
    "tool",
    "assistant",
  ]);
  assert.equal(result.messages.at(-1)?.content, "partial");
});

test("stops at the step limit", async () => {
  const model = mockModel([call("a"), end("tool-calls")]);
  const result = await runAgent(history, {
    model,
    tools: lookup(async () => "ok"),
    maxSteps: 3,
  });

  assert.equal(result.stopReason, "max-steps");
  assert.equal(model.doStreamCalls.length, 3);
});

test("reports a truncated reply", async () => {
  const result = await runAgent(history, {
    model: mockModel([...text("cut"), end("length")]),
  });
  assert.equal(result.stopReason, "length");
  assert.deepEqual(roles(result.messages), ["user", "assistant"]);
});

test("abort during a reply keeps the partial text", async () => {
  const controller = new AbortController();
  const result = await runAgent(history, {
    model: mockModel([...text("partial"), ...text("more"), end("stop")]),
    signal: controller.signal,
    callbacks: { onToken: () => controller.abort() },
  });

  assert.equal(result.stopReason, "aborted");
  assert.match(String(result.messages.at(-1)?.content), /^partial/);
});

test("abort while a tool runs drops the unfinished call", async () => {
  const controller = new AbortController();
  const result = await runAgent(history, {
    model: mockModel([call("a"), end("tool-calls")]),
    tools: lookup(() => {
      controller.abort();
      return new Promise((resolve) => setTimeout(resolve, 50, "late"));
    }),
    signal: controller.signal,
  });

  assert.equal(result.stopReason, "aborted");
  assert.deepEqual(roles(result.messages), ["user"]);
});
