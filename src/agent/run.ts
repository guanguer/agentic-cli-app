import { streamText, ModelMessage } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { SYSTEM_PROMPT } from "./system/prompt.ts";
import { tools } from "./tools/index.ts";
import { AGENT_MODEL } from "../config.ts";
import type { AgentCallbacks } from "../types.ts";
import { filterCompatibleMessages } from "./filterMessages.ts";

export async function runAgent(
  userMessage: string,
  conversationHistory: ModelMessage[],
  callbacks: AgentCallbacks,
): Promise<ModelMessage[]> {
  const workingHistory = filterCompatibleMessages(conversationHistory);

  const messages: ModelMessage[] = [
    ...workingHistory,
    { role: "user", content: userMessage },
  ];

  let fullResponse = "";

  while (true) {
    const result = streamText({
      model: anthropic(AGENT_MODEL),
      instructions: SYSTEM_PROMPT,
      messages,
      tools,
      onError: () => {}, // errors are rethrown from the stream below
    });

    for await (const chunk of result.stream) {
      switch (chunk.type) {
        case "text-delta":
          fullResponse += chunk.text;
          callbacks.onToken(chunk.text);
          break;
        case "tool-call":
          callbacks.onToolCallStart(chunk.toolName, chunk.input);
          break;
        case "tool-result":
          callbacks.onToolCallEnd(chunk.toolName, String(chunk.output));
          break;
        case "tool-error":
          callbacks.onToolCallEnd(
            chunk.toolName,
            `Error: ${String(chunk.error)}`,
          );
          break;
        case "error":
          throw chunk.error;
      }
    }

    // Includes both the tool calls and their results
    messages.push(...(await result.responseMessages));

    if ((await result.finishReason) !== "tool-calls") break;
  }

  callbacks.onComplete(fullResponse);
  return messages;
}
