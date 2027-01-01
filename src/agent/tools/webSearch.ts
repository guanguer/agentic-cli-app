import { anthropic } from "@ai-sdk/anthropic";

/**
 * Web search run by Anthropic. Only direct calls are allowed: otherwise the
 * model may search from a code sandbox, whose container ID runAgent() would
 * have to send back on every call.
 */
export const webSearch = anthropic.tools.webSearch_20260318({
  allowedCallers: ["direct"],
  maxUses: 5, // per model call; searches are billed
});
