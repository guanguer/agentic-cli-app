import { readFile, writeFile, listFiles, deleteFile } from "./file.ts";
import { dateTime } from "./dateTime.ts";

// All tools combined for the agent
export const tools = {
  readFile,
  writeFile,
  listFiles,
  deleteFile,
  dateTime,
};
