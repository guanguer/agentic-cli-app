import "dotenv/config";
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

import { SYSTEM_PROMPT } from "./system/prompt";

const MODEL_NAME = "claude-sonnet-5-5";

export const runAgent = async (userMessage: string) => {
  const { text } = await generateText({
    model: anthropic(MODEL_NAME),
    prompt: userMessage,
    system: SYSTEM_PROMPT,
  });

  console.log(text);
};

runAgent("Hello, can you hear me?");
