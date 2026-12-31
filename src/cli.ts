#!/usr/bin/env node
import "dotenv/config";
import React from "react";
import { render } from "ink";
import { registerTelemetry } from "ai";
import { LaminarAiSdkTelemetry } from "@lmnr-ai/lmnr";

import { App } from "./ui/App.tsx";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error(
    "ANTHROPIC_API_KEY is not set. Add it to a .env file in the current directory, or export it in your shell.",
  );
  process.exit(1);
}

// Tracing is optional: the Laminar integration throws without a key.
if (process.env.LMNR_PROJECT_API_KEY) {
  registerTelemetry(new LaminarAiSdkTelemetry());
}

render(React.createElement(App));
