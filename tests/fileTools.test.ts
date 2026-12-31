import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import nodePath from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import type { ToolSet } from "ai";
import type { z } from "zod";

import {
  deleteFile,
  listFiles,
  readFile,
  writeFile,
} from "../src/agent/tools/file.ts";

const originalCwd = process.cwd();
let temp: string;
let outside: string;

// The tools work in temp/project; temp/outside must stay out of reach
beforeEach(async () => {
  temp = await fs.mkdtemp(nodePath.join(os.tmpdir(), "file-tools-"));
  outside = nodePath.join(temp, "outside");
  await fs.mkdir(outside);
  await fs.writeFile(nodePath.join(outside, "secret.txt"), "secret");
  await fs.mkdir(nodePath.join(temp, "project"));
  process.chdir(nodePath.join(temp, "project"));
});

afterEach(async () => {
  process.chdir(originalCwd);
  await fs.rm(temp, { recursive: true });
});

/** Run a tool as the SDK does: parse the input, then execute. */
const run = async (tool: ToolSet[string], input: unknown) => {
  const args = (tool.inputSchema as z.ZodType).parse(input);
  return (await tool.execute!(args as never, {
    toolCallId: "test",
    messages: [],
    context: {} as never,
  })) as string;
};

test("writes, reads, lists and deletes files", async () => {
  await run(writeFile, { path: "src/deep/a.txt", content: "one\ntwo\n" });
  assert.equal(await run(readFile, { path: "src/deep/a.txt" }), "one\ntwo\n");

  await run(writeFile, { path: "b.txt", content: "" });
  assert.equal(await run(readFile, { path: "b.txt" }), "");
  await fs.symlink("b.txt", "c.txt");
  assert.equal(
    await run(listFiles, {}),
    "[file] b.txt\n[link] c.txt\n[dir] src",
  );

  await run(deleteFile, { path: "src/deep/a.txt" });
  assert.equal(
    await run(listFiles, { path: "src/deep" }),
    "Directory src/deep is empty",
  );
});

test("accepts absolute paths inside the working directory", async () => {
  const path = nodePath.resolve("a.txt");
  await run(writeFile, { path, content: "hi" });
  assert.equal(await run(readFile, { path }), "hi");
});

test("throws when the file does not exist", async () => {
  await assert.rejects(run(readFile, { path: "nope.txt" }), /ENOENT/);
  await assert.rejects(run(deleteFile, { path: "nope.txt" }), /ENOENT/);
  await assert.rejects(run(listFiles, { path: "nope" }), /ENOENT/);
});

test("rejects paths outside the working directory", async () => {
  await fs.symlink(outside, "link");
  const error = /outside the working directory/;

  for (const dir of ["../outside", outside, "link"]) {
    const path = `${dir}/secret.txt`;
    await assert.rejects(run(readFile, { path }), error);
    await assert.rejects(run(writeFile, { path, content: "x" }), error);
    await assert.rejects(run(deleteFile, { path }), error);
    await assert.rejects(run(listFiles, { path: dir }), error);
    await assert.rejects(
      run(writeFile, { path: `${dir}/new/file.txt`, content: "x" }),
      error,
    );
  }
  assert.deepEqual(await fs.readdir(outside), ["secret.txt"]);
  assert.equal(
    await fs.readFile(nodePath.join(outside, "secret.txt"), "utf-8"),
    "secret",
  );
});

test("does not write through a broken symlink", async () => {
  await fs.symlink(nodePath.join(outside, "new.txt"), "link.txt");
  await assert.rejects(
    run(writeFile, { path: "link.txt", content: "x" }),
    /broken symbolic link/,
  );
  assert.deepEqual(await fs.readdir(outside), ["secret.txt"]);
});

test("deletes a symlink but not its target", async () => {
  await fs.symlink(nodePath.join(outside, "secret.txt"), "link.txt");
  await run(deleteFile, { path: "link.txt" });
  assert.deepEqual(await fs.readdir("."), []);
  assert.deepEqual(await fs.readdir(outside), ["secret.txt"]);
});

test("protects .env files and .git", async () => {
  await fs.writeFile(".env", "KEY=1");
  await fs.symlink(".env", "alias");
  await fs.mkdir(".git/hooks", { recursive: true });

  for (const path of [".env", ".ENV", ".env.local", "alias", ".git/config"]) {
    await assert.rejects(run(readFile, { path }), /protected/, path);
  }
  await assert.rejects(
    run(writeFile, { path: ".git/hooks/pre-commit", content: "x" }),
    /protected/,
  );
  await assert.rejects(run(deleteFile, { path: ".env" }), /protected/);

  await fs.writeFile(".env-example", "KEY=");
  assert.equal(await run(readFile, { path: ".env-example" }), "KEY=");
});

test("reads a long file in parts", async () => {
  await fs.writeFile("long.txt", "1\n2\n3\n4\n");
  assert.equal(
    await run(readFile, { path: "long.txt", offset: 2, limit: 2 }),
    "2\n3\n\n[Showing lines 2-3 of 4. Continue with offset 4]",
  );
  assert.equal(await run(readFile, { path: "long.txt", offset: 4 }), "4\n");
  await assert.rejects(
    run(readFile, { path: "long.txt", offset: 5 }),
    /only has 4 lines/,
  );
});

test("caps the size of a result", async () => {
  const wide = "x".repeat(30_000);
  await fs.writeFile("wide.txt", `${wide}\n${wide}\n`);
  const first = await run(readFile, { path: "wide.txt" });
  assert.match(first, /Showing lines 1-1 of 2. Continue with offset 2/);

  await fs.writeFile("one-line.txt", "x".repeat(60_000));
  const cut = await run(readFile, { path: "one-line.txt" });
  assert.match(cut, /Line 1 was cut at 50000 characters/);
  assert.ok(cut.length < 51_000);
});

test("rejects binary files and directories", async () => {
  await fs.writeFile("image.bin", Buffer.from([1, 0, 2]));
  await assert.rejects(run(readFile, { path: "image.bin" }), /binary/);
  await assert.rejects(run(readFile, { path: "." }), /not a file/);
});
