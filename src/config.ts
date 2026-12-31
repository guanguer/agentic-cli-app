/** Model used by the agent. Override with AGENT_MODEL. */
export const AGENT_MODEL = process.env.AGENT_MODEL || "claude-sonnet-5-5";

/** Maximum model calls per user message, so a confused model can't loop forever. */
export const MAX_STEPS = 20;
