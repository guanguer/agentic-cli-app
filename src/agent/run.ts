import {
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ToolSet,
} from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { SYSTEM_PROMPT } from "./system/prompt.ts";
import { tools as defaultTools } from "./tools/index.ts";
import { filterCompatibleMessages } from "./filterMessages.ts";
import { formatToolOutput } from "./formatToolOutput.ts";
import { AGENT_MODEL, MAX_STEPS } from "../config.ts";
import type { AgentCallbacks, StopReason } from "../types.ts";
import {
  estimateMessagesTokens,
  getModelLimits,
  isOverThreshold,
  calculateUsagePercentage,
  compactConversation,
  DEFAULT_THRESHOLD,
} from "./context/index.ts";

export interface AgentOptions {
  model?: LanguageModel;
  tools?: ToolSet;
  maxSteps?: number;
  signal?: AbortSignal;
  callbacks?: AgentCallbacks;
}

export interface AgentResult {
  /** The conversation so far. Safe to send back, whatever the stop reason. */
  messages: ModelMessage[];
  /** Text of the last step: the final reply, unless the agent was stopped. */
  text: string;
  stopReason: StopReason;
  /** Set when stopReason is "error". */
  error?: unknown;
}

/**
 * Answer the last user message in `history`, calling tools as needed.
 * Failures and cancellation are reported through `stopReason`, not thrown, so
 * the caller always gets back the steps that did complete.
 */
export async function runAgent(
  history: ModelMessage[],
  {
    model = anthropic(AGENT_MODEL),
    tools = defaultTools,
    maxSteps = MAX_STEPS,
    signal,
    callbacks = {},
  }: AgentOptions = {},
): Promise<AgentResult> {
  const modelLimits = getModelLimits(
    typeof model === "string" ? model : model.modelId,
  );

  let messages = filterCompatibleMessages(history);
  let stepText = "";
  let stepDone = false;

  const finish = (stopReason: StopReason, error?: unknown): AgentResult => {
    // Keep the text the user saw from an interrupted step, but not its tool
    // calls, which may have no matching results.
    if (!stepDone && stepText.trim()) {
      messages.push({ role: "assistant", content: stepText });
    }
    return { messages, text: stepText, stopReason, error };
  };

  const reportTokenUsage = () => {
    if (callbacks.onTokenUsage) {
      const usage = estimateMessagesTokens(messages);
      callbacks.onTokenUsage({
        inputTokens: usage.input,
        outputTokens: usage.output,
        totalTokens: usage.total,
        contextWindow: modelLimits.contextWindow,
        threshold: DEFAULT_THRESHOLD,
        percentage: calculateUsagePercentage(
          usage.total,
          modelLimits.contextWindow,
        ),
      });
    }
  };

  try {
    // Summarize only what came before the message being answered
    const previous = messages.slice(0, -1);
    const { total } = estimateMessagesTokens(messages);
    if (
      previous.length > 0 &&
      isOverThreshold(total, modelLimits.contextWindow)
    ) {
      const compacted = await compactConversation(previous, model, signal);
      messages = [...compacted, ...messages.slice(-1)];
    }

    for (let step = 0; step < maxSteps; step++) {
      stepText = "";
      stepDone = false;

      const result = streamText({
        model,
        instructions: SYSTEM_PROMPT,
        messages,
        tools,
        abortSignal: signal,
        onError: () => {}, // errors are rethrown from the stream below
      });

      for await (const chunk of result.stream) {
        switch (chunk.type) {
          case "text-delta":
            stepText += chunk.text;
            callbacks.onToken?.(chunk.text);
            break;
          case "tool-call":
            callbacks.onToolCallStart?.({
              id: chunk.toolCallId,
              name: chunk.toolName,
              args: chunk.input,
            });
            break;
          case "tool-result":
            callbacks.onToolCallEnd?.({
              id: chunk.toolCallId,
              result: formatToolOutput(chunk.output),
              isError: false,
            });
            break;
          case "tool-error":
            callbacks.onToolCallEnd?.({
              id: chunk.toolCallId,
              result: formatToolOutput(chunk.error),
              isError: true,
            });
            break;
          case "abort":
            return finish("aborted");
          case "error":
            throw chunk.error;
        }
      }

      // Includes both the tool calls and their results
      messages.push(...(await result.responseMessages));
      stepDone = true;
      reportTokenUsage();
      callbacks.onStepEnd?.();

      // Anthropic can pause a long web search. The SDK reports that as "stop",
      // but the reply only continues once the conversation is sent back.
      if ((await result.rawFinishReason) === "pause_turn") continue;

      const finishReason = await result.finishReason;
      switch (finishReason) {
        case "tool-calls":
          break;
        case "length":
        case "content-filter":
          return finish(finishReason);
        default:
          return finish("complete");
      }
    }
    return finish("max-steps");
  } catch (error) {
    return signal?.aborted ? finish("aborted") : finish("error", error);
  }
}
