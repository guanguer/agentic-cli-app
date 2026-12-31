import { Box, Text } from "ink";

interface MessageProps {
  role: "user" | "assistant";
  content: string;
  /** Show a cursor after the text while it is still arriving. */
  streaming?: boolean;
}

export function Message({ role, content, streaming = false }: MessageProps) {
  const isUser = role === "user";
  return (
    <Box flexDirection="column" marginTop={1}>
      <Text color={isUser ? "blue" : "green"} bold>
        {isUser ? "› You" : "› Assistant"}
      </Text>
      <Box marginLeft={2}>
        <Text>
          {content}
          {streaming && <Text color="gray">▌</Text>}
        </Text>
      </Box>
    </Box>
  );
}
