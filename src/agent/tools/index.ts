import { readFile, writeFile, listFiles, deleteFile } from "./file.ts";
import { dateTime } from "./dateTime.ts";
import { webSearch } from "./webSearch.ts";

// All tools combined for the agent
export const tools = {
  webSearch,
  readFile,
  writeFile,
  listFiles,
  deleteFile,
  dateTime,
};
