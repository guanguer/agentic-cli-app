import { tool } from "ai";
import { z } from "zod";

export const dateTime = tool({
  description:
    "Returns the current date and time.  Use this tool before any time related task",
  inputSchema: z.object({}),
  execute: async () => {
    return `The current date time in iso format is: ${new Date().toISOString()}`;
  },
});
