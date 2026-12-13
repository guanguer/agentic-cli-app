import { tools } from "./tools/index.js";

export type Toolname = keyof typeof tools;

export const executeTool = async (name: string, args: unknown) => {
  const tool = tools[name as Toolname];

  if (!tool) {
    return "Unknown tool, this does not exist";
  }

  const execute = tool.execute;

  if (!execute) {
    return "This is not a registered tool";
  }

  const result = await execute(args as Parameters<typeof execute>[0], {
    toolCallId: "",
    messages: [],
    context: {},
  });

  return String(result);
};
