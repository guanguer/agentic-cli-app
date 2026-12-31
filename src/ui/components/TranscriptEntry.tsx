import { Box, Text } from "ink";

import type { TranscriptItem } from "../hooks/useAgent.ts";
import { Message } from "./Message.tsx";
import { ToolCall } from "./ToolCall.tsx";

const renderItem = (item: TranscriptItem) => {
  switch (item.type) {
    case "user":
    case "assistant":
      return <Message role={item.type} content={item.content} />;
    case "tool": {
      const { name, status, result } = item.call;
      return <ToolCall name={name} status={status} result={result} />;
    }
    case "notice":
      return <Text color="yellow">{item.content}</Text>;
    case "error":
      return <Text color="red">Error: {item.content}</Text>;
  }
};

export function TranscriptEntry({ item }: { item: TranscriptItem }) {
  return (
    <Box paddingX={1} flexDirection="column">
      {renderItem(item)}
    </Box>
  );
}
