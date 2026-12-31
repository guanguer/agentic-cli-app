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
}

/** Why the agent stopped working on a user message. */
export type StopReason =
  "complete" | "max-steps" | "length" | "content-filter" | "aborted" | "error";
