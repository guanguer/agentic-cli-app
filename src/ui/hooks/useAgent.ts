import { useCallback, useEffect, useRef, useState } from "react";
import type { ModelMessage } from "ai";

import { runAgent, type AgentResult } from "../../agent/run.ts";
import { MAX_STEPS } from "../../config.ts";
import type { TokenUsageInfo } from "../../types.ts";
import type { ToolCallProps } from "../components/ToolCall.tsx";

export interface ActiveToolCall extends ToolCallProps {
  id: string;
}

/** A finished entry in the conversation, which never changes once added. */
export type TranscriptItem =
  | { type: "user" | "assistant" | "notice" | "error"; content: string }
  | { type: "tool"; call: ActiveToolCall };

interface LiveStep {
  text: string;
  toolCalls: ActiveToolCall[];
}

const EMPTY_STEP: LiveStep = { text: "", toolCalls: [] };

const describeStop = ({
  stopReason,
  error,
}: AgentResult): TranscriptItem | undefined => {
  switch (stopReason) {
    case "complete":
      return undefined;
    case "max-steps":
      return {
        type: "notice",
        content: `Stopped after ${MAX_STEPS} steps. Send another message to continue.`,
      };
    case "length":
      return {
        type: "notice",
        content: "The reply was cut off at the model's output limit.",
      };
    case "content-filter":
      return {
        type: "notice",
        content: "The reply was stopped by the content filter.",
      };
    case "aborted":
      return { type: "notice", content: "Cancelled." };
    case "error":
      return {
        type: "error",
        content: error instanceof Error ? error.message : String(error),
      };
  }
};

export function useAgent() {
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [live, setLive] = useState<LiveStep>(EMPTY_STEP);
  const [isLoading, setIsLoading] = useState(false);
  const [tokenUsage, setTokenUsage] = useState<TokenUsageInfo | null>(null);
  const history = useRef<ModelMessage[]>([]);
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback(() => controller.current?.abort(), []);

  // Stop the request when the app exits
  useEffect(() => cancel, [cancel]);

  const submit = useCallback(async (content: string) => {
    if (controller.current) return; // one turn at a time

    const abort = new AbortController();
    controller.current = abort;
    setTranscript((prev) => [...prev, { type: "user", content }]);
    setIsLoading(true);

    let step = EMPTY_STEP;
    const updateStep = (next: LiveStep) => {
      step = next;
      setLive(next);
    };
    /** Move the live step into the transcript. */
    const commitStep = () => {
      const { text, toolCalls } = step;
      const items: TranscriptItem[] = toolCalls.map((call) => ({
        type: "tool",
        call:
          call.status === "pending"
            ? { ...call, status: "error", result: "Did not finish" }
            : call,
      }));
      if (text.trim()) items.unshift({ type: "assistant", content: text });
      setTranscript((prev) => [...prev, ...items]);
      updateStep(EMPTY_STEP);
    };

    const result = await runAgent(
      [...history.current, { role: "user", content }],
      {
        signal: abort.signal,
        callbacks: {
          onToken: (token) => updateStep({ ...step, text: step.text + token }),
          onToolCallStart: (call) =>
            updateStep({
              ...step,
              toolCalls: [...step.toolCalls, { ...call, status: "pending" }],
            }),
          onToolCallEnd: ({ id, result, isError }) =>
            updateStep({
              ...step,
              toolCalls: step.toolCalls.map((call) =>
                call.id === id
                  ? { ...call, status: isError ? "error" : "complete", result }
                  : call,
              ),
            }),
          onStepEnd: commitStep,
          onTokenUsage: setTokenUsage,
        },
      },
    );

    commitStep(); // whatever an interrupted step left behind
    history.current = result.messages;
    const stop = describeStop(result);
    if (stop) setTranscript((prev) => [...prev, stop]);
    controller.current = null;
    setIsLoading(false);
  }, []);

  return { transcript, live, isLoading, tokenUsage, submit, cancel };
}
