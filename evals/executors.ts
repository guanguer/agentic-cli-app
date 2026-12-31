import { generateText, isStepCount, tool, type ToolSet } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

import { TOOL_SELECTION_MODEL } from "./config.ts";
import { buildInstructions, buildMessages, buildMockedTools } from "./utils.ts";
import type {
  EvalData,
  MultiTurnEvalData,
  MultiTurnResult,
  SingleTurnResult,
} from "./types.ts";
import { runAgent } from "../src/agent/run.ts";
import { AGENT_MODEL } from "../src/config.ts";

type ToolDefinition = {
  description: string;
  parameters: z.ZodObject<z.ZodRawShape>;
};

const TOOL_DEFINITIONS = {
  readFile: {
    description: "Read the content of a file at a specified path",
    parameters: z.object({
      path: z.string().describe("the path to the file that you want to read"),
    }),
  },
  writeFile: {
    description: "Write given content to a file at a given path",
    parameters: z.object({
      path: z
        .string()
        .describe("the path to the file that you want to write to"),
      content: z.string().describe("the content you want to write to the file"),
    }),
  },
  listFiles: {
    description: "List all the files in a directory",
    parameters: z.object({
      path: z
        .string()
        .describe(
          "the path to the directory in which you want to list the files",
        ),
    }),
  },
  deleteFile: {
    description: "Delete a file at the given path",
    parameters: z.object({
      path: z.string().describe("the path to the file that you want to delete"),
    }),
  },
  runCommand: {
    description: "Execute a shell command and return its output",
    parameters: z.object({
      command: z.string().describe("the shell command to execute"),
    }),
  },
} as const satisfies Record<string, ToolDefinition>;

export type ToolName = keyof typeof TOOL_DEFINITIONS;

const isToolName = (name: string): name is ToolName =>
  Object.hasOwn(TOOL_DEFINITIONS, name);

export const singleTurnExecutorWithMocks = async (
  data: EvalData,
): Promise<SingleTurnResult> => {
  const messages = buildMessages(data);

  const tools: ToolSet = {};
  for (const toolName of data.tools) {
    if (!isToolName(toolName)) {
      throw new Error(`Unknown tool in eval data: ${toolName}`);
    }
    const def: ToolDefinition = TOOL_DEFINITIONS[toolName];
    tools[toolName] = tool({
      description: def.description,
      inputSchema: def.parameters,
    });
  }

  const { toolCalls } = await generateText({
    model: anthropic(data.config?.model ?? TOOL_SELECTION_MODEL),
    instructions: buildInstructions(data),
    messages,
    tools,
    stopWhen: isStepCount(1),
    temperature: data.config?.temperature ?? undefined,
  });

  const calls = toolCalls.map((tc) => ({
    toolName: tc.toolName,
    args: tc.input,
  }));

  const toolNames = toolCalls.map((tc) => tc.toolName);

  return {
    toolCalls: calls,
    toolNames,
    selectedAny: toolNames.length > 0,
  };
};

/**
 * Multi-turn executor with mocked tools.
 * Runs the app's own agent loop, with tools returning fixed values
 */
export const multiTurnWithMocks = async (
  data: MultiTurnEvalData,
): Promise<MultiTurnResult> => {
  const toolCallOrder: string[] = [];

  const { text, messages, stopReason, error } = await runAgent(
    data.messages ?? buildMessages(data),
    {
      model: anthropic(data.config?.model ?? AGENT_MODEL),
      tools: buildMockedTools(data.mockTools),
      maxSteps: data.config?.maxSteps,
      callbacks: { onToolCallStart: ({ name }) => toolCallOrder.push(name) },
    },
  );

  // Fail the case instead of scoring an answer that was never given
  if (stopReason === "error") throw error;

  return { text, messages, stopReason, toolCallOrder };
};
