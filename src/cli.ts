#!/usr/bin/env node
import "dotenv/config";
import { registerTelemetry } from "ai";
import { Laminar, LaminarAiSdkTelemetry } from "@lmnr-ai/lmnr";

import { runAgent } from "./agent/run.js";

registerTelemetry(new LaminarAiSdkTelemetry());

try {
  await runAgent("What is the current time right now?");
} finally {
  await Laminar.shutdown(); // flushes pending spans
}
