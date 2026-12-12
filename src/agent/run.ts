import "dotenv/config";
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { SYSTEM_PROMPT } from "./system/prompt";
import { tools } from "./tools";
import { executeTool } from "./executeTools";

const MODEL_NAME = "claude-sonnet-5-5";

export const runAgent = async (userMessage: string) => {
  const { text, toolCalls } = await generateText({
    model: anthropic(MODEL_NAME),
    prompt: userMessage,
    system: SYSTEM_PROMPT,
    tools,
  });

  console.log(text, toolCalls);

  const toolResults = [];
  for (const tc of toolCalls) {
    const result = await executeTool(tc.toolName, tc.input);
    toolResults.push({
      toolCallId: tc.toolCallId,
      toolName: tc.toolName,
      result,
    });
    console.log(result);
  }
};

runAgent("What is the current time right now?");
