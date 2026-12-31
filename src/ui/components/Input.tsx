import { useState } from "react";
import { Box, Text, useInput, usePaste } from "ink";

interface InputProps {
  onSubmit: (value: string) => void;
  disabled?: boolean;
}

export function Input({ onSubmit, disabled = false }: InputProps) {
  const [value, setValue] = useState("");

  useInput((input, key) => {
    if (disabled) return;

    if (key.return) {
      if (value.trim()) {
        onSubmit(value);
        setValue("");
      }
      return;
    }

    if (key.backspace || key.delete) {
      setValue((prev) => prev.slice(0, -1));
      return;
    }

    if (input && !key.ctrl && !key.meta) {
      setValue((prev) => prev + input);
    }
  });

  // Pasted newlines are kept as text instead of submitting the message
  usePaste((text) => setValue((prev) => prev + text.replace(/\r\n?/g, "\n")), {
    isActive: !disabled,
  });

  return (
    <Box>
      <Text color="blue" bold>
        {"> "}
      </Text>
      <Text>{value}</Text>
      {!disabled && <Text color="gray">▌</Text>}
    </Box>
  );
}
