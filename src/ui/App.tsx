import { useCallback, useState } from "react";
import { Box, Text, useApp } from "ink";
import { ModelMessage } from "ai";

import { Input } from "./components/Input.tsx";
import { Message, MessageList } from "./components/MessageList.tsx";
import { runAgent } from "../agent/run.ts";
import { Spinner } from "./components/Spinner.tsx";

export function App() {
  const { exit } = useApp();
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationHistory, setConversationHistory] = useState<
    ModelMessage[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(
    async (userInput: string) => {
      if (
        userInput.toLocaleLowerCase() === "exit" ||
        userInput.toLocaleLowerCase() === "quit"
      ) {
        exit();
        return;
      }

      setMessages((prev) => [...prev, { role: "user", content: userInput }]);
      setIsLoading(true);

      try {
        const newHistory = await runAgent(userInput, {
          onComplete: (response) => {
            if (response) {
              setMessages((prev) => [
                ...prev,
                { role: "assistant", content: response },
              ]);
            }
          },
        });
        setConversationHistory(newHistory);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `Error: ${errorMessage}` },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [conversationHistory, exit],
  );

  return (
    <Box flexDirection="column" padding={1}>
      <Box marginBottom={1}>
        <Text bold color="magenta">
          🤖 AI Agent
        </Text>
        <Text dimColor> (type "exit" to quit)</Text>
      </Box>

      <Box flexDirection="column" marginBottom={1}>
        <MessageList messages={messages} />
        {isLoading && (
          <Box marginTop={1}>
            <Spinner />
          </Box>
        )}
      </Box>
      <Input onSubmit={handleSubmit}></Input>
    </Box>
  );
}
