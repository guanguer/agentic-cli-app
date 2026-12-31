import { tool } from "ai";
import { z } from "zod";
import fs from "node:fs/promises";
import nodePath from "node:path";

import { resolvePath } from "./resolvePath.ts";

// These tools throw on failure: the agent loop reports the error to both the
// model and the UI.

const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Limits on one readFile result, which is resent on every later step. */
const MAX_LINES = 2000;
const MAX_CHARS = 50_000;

export const readFile = tool({
  description:
    "Read a text file in the working directory. Long files are truncated; use offset and limit to read the rest.",
  inputSchema: z.object({
    path: z.string().describe("The path to the file to read"),
    offset: z
      .number()
      .int()
      .min(1)
      .default(1)
      .describe("The first line to read, counted from 1"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MAX_LINES)
      .default(MAX_LINES)
      .describe("The maximum number of lines to read"),
  }),
  execute: async ({ path, offset, limit }) => {
    const file = await resolvePath(path);
    const stats = await fs.stat(file);
    if (!stats.isFile()) throw new Error(`${path} is not a file`);
    if (stats.size > MAX_FILE_BYTES) {
      throw new Error(`${path} is too large to read (${stats.size} bytes)`);
    }

    const content = await fs.readFile(file, "utf-8");
    if (content.includes("\0")) throw new Error(`${path} is a binary file`);

    const lines = content.split(/(?<=\n)/); // keeps the line breaks
    if (offset > lines.length) {
      throw new Error(`${path} only has ${lines.length} lines`);
    }

    let text = "";
    let next = offset - 1;
    const end = Math.min(lines.length, next + limit);
    while (next < end && text.length + lines[next]!.length <= MAX_CHARS) {
      text += lines[next++];
    }

    if (next === offset - 1) {
      // A single line over the limit: show its start, so reading can move on
      text = lines[next++]!.slice(0, MAX_CHARS);
      text += `\n[Line ${offset} was cut at ${MAX_CHARS} characters]`;
    }
    if (next < lines.length) {
      text += `\n[Showing lines ${offset}-${next} of ${lines.length}. Continue with offset ${next + 1}]`;
    }
    return text;
  },
});

export const writeFile = tool({
  description:
    "Write a file in the working directory. Creates the file and its parent directories if needed, and overwrites any existing content.",
  inputSchema: z.object({
    path: z.string().describe("The path to the file to write to"),
    content: z.string().describe("The content to write to the file"),
  }),
  execute: async ({ path, content }) => {
    const file = await resolvePath(path);
    await fs.mkdir(nodePath.dirname(file), { recursive: true });
    await fs.writeFile(file, content, "utf-8");
    return `Wrote ${content.length} characters to ${path}`;
  },
});

export const listFiles = tool({
  description:
    "List the files and directories in a directory inside the working directory.",
  inputSchema: z.object({
    path: z.string().describe("The path to the directory to list").default("."),
  }),
  execute: async ({ path }) => {
    const entries = await fs.readdir(await resolvePath(path), {
      withFileTypes: true,
    });
    if (entries.length === 0) return `Directory ${path} is empty`;

    return entries
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry) => {
        const type = entry.isDirectory()
          ? "[dir]"
          : entry.isSymbolicLink()
            ? "[link]"
            : "[file]";
        return `${type} ${entry.name}`;
      })
      .join("\n");
  },
});

export const deleteFile = tool({
  description:
    "Permanently delete a file in the working directory. This cannot be undone.",
  inputSchema: z.object({
    path: z.string().describe("The path to the file to delete"),
  }),
  execute: async ({ path }) => {
    // Delete a symlink itself, not the file it points to
    await fs.unlink(await resolvePath(path, { followLink: false }));
    return `Deleted ${path}`;
  },
});
