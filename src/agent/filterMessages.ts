import type { AssistantModelMessage, ModelMessage } from "ai";

const hasUsableContent = ({ content }: AssistantModelMessage): boolean => {
  if (typeof content === "string") {
    return content.trim() !== "";
  }

  // Any part carrying text counts (text and reasoning parts). Tool calls must
  // be kept too: the API rejects a tool result without its matching call. So
  // must results of provider tools (like webSearch), which can arrive alone.
  return content.some(
    (part) =>
      part.type === "tool-call" ||
      part.type === "tool-result" ||
      ("text" in part && part.text.trim() !== ""),
  );
};

/**
 * Filter conversation history to only include compatible message formats.
 * Provider tools (like webSearch) may return messages with formats that
 * cause issues when passed back to subsequent API calls.
 */
export const filterCompatibleMessages = (
  messages: ModelMessage[],
): ModelMessage[] =>
  messages.filter((msg) => {
    switch (msg.role) {
      case "user":
      case "system":
      case "tool":
        return true;
      case "assistant":
        return hasUsableContent(msg);
      default:
        return false;
    }
  });
