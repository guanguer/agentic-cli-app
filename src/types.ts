export interface ToolCallStart {
  id: string;
  name: string;
  args: unknown;
}

export interface ToolCallEnd {
  id: string;
  result: string;
  isError: boolean;
}

export interface AgentCallbacks {
  onToken?: (token: string) => void;
  onToolCallStart?: (call: ToolCallStart) => void;
  onToolCallEnd?: (call: ToolCallEnd) => void;
  /** Called after each model call whose tools have all finished. */
  onStepEnd?: () => void;
  onTokenUsage?: (usage: TokenUsageInfo) => void;
}

/** Token limits of a model. */
export interface ModelLimits {
  /** Most input tokens that still leave room for a full-length response. */
  inputLimit: number;
  /** Most tokens the model can generate in one response. */
  outputLimit: number;
  /** Token budget shared by input and output. May be set below the model's real maximum. */
  contextWindow: number;
}

/** Why the agent stopped working on a user message. */
export type StopReason =
  "complete" | "max-steps" | "length" | "content-filter" | "aborted" | "error";

export interface TokenUsageInfo {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  contextWindow: number;
  threshold: number;
  percentage: number;
}
