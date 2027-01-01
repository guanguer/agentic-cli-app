import { useCallback } from "react";
import { Box, Static, Text, useApp, useInput, useWindowSize } from "ink";

import { Input } from "./components/Input.tsx";
import { Message } from "./components/Message.tsx";
import { Spinner } from "./components/Spinner.tsx";
import { TokenUsage } from "./components/TokenUsage.tsx";
import { ToolCall } from "./components/ToolCall.tsx";
import { TranscriptEntry } from "./components/TranscriptEntry.tsx";
import { useAgent } from "./hooks/useAgent.ts";

const EXIT_COMMANDS = ["exit", "quit"];

export function App() {
  const { exit } = useApp();
  const { rows } = useWindowSize();
  const { transcript, live, isLoading, tokenUsage, submit, cancel } =
    useAgent();

  const handleSubmit = useCallback(
    (value: string) => {
      const userInput = value.trim();
      if (EXIT_COMMANDS.includes(userInput.toLowerCase())) {
        exit();
        return;
      }
      void submit(userInput);
    },
    [exit, submit],
  );

  useInput(
    (_input, key) => {
      if (key.escape) cancel();
    },
    { isActive: isLoading },
  );

  return (
    <>
      {/* Static output is printed once, so long chats don't redraw per token */}
      <Static items={["header" as const, ...transcript]}>
        {(item, index) =>
          item === "header" ? (
            <Box key={index} paddingX={1} marginTop={1}>
              <Text bold color="magenta">
                🤖 AI Agent
              </Text>
              <Text dimColor> (type "exit" to quit)</Text>
            </Box>
          ) : (
            <TranscriptEntry key={index} item={item} />
          )
        }
      </Static>

      {/* Ink can't erase lines that scrolled off the screen, so a live area
          taller than the terminal is printed again on every redraw. Cap its
          height and show the newest lines; Static prints the full text later. */}
      <Box
        flexDirection="column"
        justifyContent="flex-end"
        maxHeight={Math.max(1, rows - 1)}
        overflow="hidden"
      >
        <Box
          flexDirection="column"
          flexShrink={0}
          paddingX={1}
          paddingBottom={1}
        >
          {live.text && (
            <Message role="assistant" content={live.text} streaming />
          )}
          {live.toolCalls.map(({ id, ...call }) => (
            <ToolCall key={id} {...call} />
          ))}
          {isLoading && (
            <Box marginTop={1}>
              <Spinner label="Working... (Esc to cancel)" />
            </Box>
          )}
          <Box marginTop={1}>
            <Input onSubmit={handleSubmit} disabled={isLoading} />
          </Box>
          <TokenUsage usage={tokenUsage} />
        </Box>
      </Box>
    </>
  );
}
