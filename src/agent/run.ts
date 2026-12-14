import { generateText, ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { SYSTEM_PROMPT } from "./system/prompt.js";
import { tools } from "./tools/index.js";
import { executeTool } from "./executeTools.js";
import { AgentCallbacks } from "../types.js";

const MODEL_NAME = "claude-sonnet-5-5";

export async function runAgent(
  userMessage: string,
  callbacks: AgentCallbacks,
): Promise<ModelMessage[]> {
  const messages: ModelMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ];

  const { text, toolCalls } = await generateText({
    model: anthropic(MODEL_NAME),
    prompt: userMessage,
    system: SYSTEM_PROMPT,
    tools,
  });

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

  callbacks.onComplete(text);
  return messages;
}
