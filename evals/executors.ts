import { generateText, stepCountIs, tool, ToolSet } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

import { buildInstructions, buildMessages } from "./utils.ts";
import type { EvalData, SingleTurnResult } from "./types.ts";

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

const MODEL_NAME = "claude-haiku-5-5";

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
    if (def) {
      tools[toolName] = tool({
        description: def.description,
        inputSchema: def.parameters,
      });
    }
  }

  const { toolCalls } = await generateText({
    model: anthropic(data.config?.model ?? MODEL_NAME),
    instructions: buildInstructions(data),
    messages,
    tools,
    stopWhen: stepCountIs(1),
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
