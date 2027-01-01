import { generateText, type LanguageModel, type ModelMessage } from "ai";

import { extractMessageText } from "./tokenEstimator.ts";

const SUMMARIZATION_PROMPT = `You are a conversation summarizer.  Your task is to create a concise summary of the conversation so far that preserves:

1. Key decisions and conclusions reached.
2. Important context and facts mentioned.
3. Any pending tasks or questions.
4. The overall goal of the conversation.

Be concise but complete.  The summary should allow the conversation to continue naturally.

Conversation to summarize:
`;

/** Remove encrypted web search content, which only the API can read. */
const withoutEncryptedContent = (message: ModelMessage): ModelMessage =>
  JSON.parse(
    JSON.stringify(message, (key, value: unknown) =>
      key === "encryptedContent" ? undefined : value,
    ),
  ) as ModelMessage;

/**
 * Format messages array as readable text for summarization
 */
function messagesToText(messages: ModelMessage[]): string {
  return messages
    .map((msg) => {
      const role = msg.role.toUpperCase();
      const content = extractMessageText(withoutEncryptedContent(msg));
      return `[${role}]: ${content}`;
    })
    .join("\n\n");
}

/**
 * Compact a conversation by summarizing it with an LLM.
 *
 * Takes the current messages (excluding system prompt) and returns a new
 * messages array with:
 * - A user message containing the summary
 * - An assistant acknowledgment
 *
 * Throws if the request fails, is aborted, or returns an empty summary.
 */
export async function compactConversation(
  messages: ModelMessage[],
  model: LanguageModel,
  signal?: AbortSignal,
): Promise<ModelMessage[]> {
  // Filter out system messages - they're handled separately
  const conversationMessages = messages.filter((msg) => msg.role !== "system");

  if (conversationMessages.length === 0) {
    return [];
  }

  const conversationText = messagesToText(conversationMessages);

  const { text: summary } = await generateText({
    model,
    prompt: `${SUMMARIZATION_PROMPT}${conversationText}`,
    abortSignal: signal,
  });

  // Don't replace the history with nothing
  if (!summary.trim()) {
    throw new Error("Could not compact the conversation: empty summary");
  }

  const compactedMessages: ModelMessage[] = [
    {
      role: "user",
      content: `[CONVERSATION SUMMARY]\n The following content is a summary of the conversation so far:\n ${summary}\n\nPlease continue where we left off`,
    },
    {
      role: "assistant",
      content: `I understand.  I've reviewed the summary of our convo and I'm ready to continue.  How can I help?`,
    },
  ];

  return compactedMessages;
}
