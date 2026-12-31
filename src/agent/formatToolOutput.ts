/** Turn whatever a tool returned or threw into text the UI can show. */
export const formatToolOutput = (output: unknown): string => {
  if (typeof output === "string") return output;
  if (output instanceof Error) return output.message;
  return JSON.stringify(output) ?? String(output);
};
