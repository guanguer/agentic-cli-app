# agentic-cli-app

An agentic command-line app powered by Claude, built with TypeScript and the [Vercel AI SDK](https://ai-sdk.dev/docs/introduction).

> Inspired by and following [Scott Moss](https://github.com/Hendrixer)'s [agents-v2](https://github.com/Hendrixer/agents-v2). See [Credits](#credits).

> **Status:** early, initial version. The agent loop is a work in progress.

## Requirements

- Node.js (a recent LTS version)
- An [Anthropic API key](https://console.anthropic.com/)
- A [Laminar](https://www.lmnr.ai) project API key (used for tracing the agent's model calls)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your `.env` file from the example and fill in your keys:

   ```bash
   cp .env-example .env
   ```

   Then edit `.env`:

   ```dotenv
   ANTHROPIC_API_KEY=your_anthropic_api_key
   LMNR_PROJECT_API_KEY=your_laminar_api_key
   ```

   | Variable               | Description                                      |
   | ---------------------- | ------------------------------------------------ |
   | `ANTHROPIC_API_KEY`    | Your Anthropic API key, used to call Claude      |
   | `LMNR_PROJECT_API_KEY` | Your Laminar project API key, used for telemetry |

   The app loads these automatically with [`dotenv`](https://github.com/motdotla/dotenv). Never commit your `.env` file; it is already listed in `.gitignore`.

## Running

### In development (no build)

```bash
npx tsx src/cli.ts
```

### From the compiled build

Compile the TypeScript sources in `src/` to JavaScript in `dist/`:

```bash
npm run build
node dist/cli.js
```

### As a global `agi` command

After building, link the package so the `agi` command is available in your terminal:

```bash
npm run build
npm link
agi
```

- `npm link` creates a global symlink to this project, so you only need to run it once. After changing the code, just run `npm run build` again and `agi` picks up the new version.
- To remove the global command: `npm unlink -g agentic-cli-app`.

> **Note:** `.env` is read from the **current working directory**. Run `agi` from the project folder, or export `ANTHROPIC_API_KEY` and `LMNR_PROJECT_API_KEY` in your shell, otherwise the keys won't be found.

For now, the CLI sends a fixed prompt to the agent ("What is the current time right now?"), which exercises the `dateTime` tool.

## Evals

The `evals/` folder holds [Laminar](https://docs.lmnr.ai/evaluations/introduction) evaluations that check whether the model picks the right tools for a prompt. Run them with:

```bash
npm run eval
```

This runs `npx lmnr eval`, which finds every `*.eval.ts` file in `evals/` and runs it. To run a single eval file, pass its path:

```bash
npm run eval -- evals/file-tools.eval.ts
```

Both `ANTHROPIC_API_KEY` and `LMNR_PROJECT_API_KEY` must be set (in `.env` or your shell). Results are printed in the terminal and uploaded to your Laminar project, where you can compare runs.

### What's included

- **`file-tools.eval.ts`** (group `file-tools-selection`): single-turn tool selection. Each prompt in `data/file-tools.json` is sent once to Claude (`claude-haiku-5-5` by default) with mocked file tools (`readFile`, `writeFile`, `listFiles`, `deleteFile`, `runCommand`). The tools are never executed; the eval only records which tools the model chose.
- **`toolSelectionScore`** scores each case from 0 to 1:
  - `golden`: F1 of precision and recall against `expectedTools`
  - `secondary`: always 1 (ambiguous prompts, tracked but not scored)
  - `negative`: 1 if no tool was called, 0.5 if any was

To add cases, append entries to `evals/data/file-tools.json`. Each entry has `data` (the `prompt`, the `tools` to offer, and an optional `systemPrompt` or `config` override), a `target` (`expectedTools`, `category`) and optional `metadata.description`.

## Commands

| Command          | Description                                             |
| ---------------- | ------------------------------------------------------- |
| `npm run build`  | Compile `src/` to `dist/` using `tsconfig.build.json`   |
| `npm run format` | Format `src/` with Prettier                             |
| `npm run lint`   | Lint the project with ESLint                            |
| `npm run eval`   | Run the Laminar evals in `evals/`                       |
| `npm link`       | Install the `agi` command globally (run after building) |
| `agi`            | Run the CLI (after `npm run build` and `npm link`)      |

## Project structure

```
.
├── .env-example            # Template for your .env file
├── tsconfig.build.json     # TypeScript config used by `npm run build`
├── dist/                   # Compiled output (generated, git-ignored)
├── evals/
│   ├── file-tools.eval.ts  # Tool selection eval for the file tools (run by `npm run eval`)
│   ├── executors.ts        # Runs one model turn with mocked tools and records the tool calls
│   ├── evaluators.ts       # Scoring functions (toolSelectionScore)
│   ├── utils.ts            # Builds messages, the system prompt and mocked tools
│   ├── types.ts            # Types for eval datasets, targets and results
│   └── data/
│       └── file-tools.json # Prompts and expected tools for file-tools.eval.ts
└── src/
    ├── cli.ts              # CLI entry point (the `agi` command): loads .env, sets up telemetry, runs the agent
    └── agent/
        ├── run.ts          # runAgent(): sends the user message to Claude and executes tool calls
        ├── executeTools.ts # executeTool(): looks up and runs a tool by name
        ├── system/
        │   └── prompt.ts   # SYSTEM_PROMPT for the agent
        └── tools/
            ├── index.ts    # All tools available to the agent
            └── dateTime.ts # Returns the current date and time
```

## Tech stack

- **[Vercel AI SDK](https://ai-sdk.dev)** (`ai`) for model calls (`generateText`) and tools
- **Anthropic provider** (`@ai-sdk/anthropic`) for Claude models (currently `claude-sonnet-5-5`)
- **[Laminar](https://www.lmnr.ai)** (`@lmnr-ai/lmnr`) for tracing
- **dotenv** for loading environment variables
- **TypeScript**, with **ESLint** and **Prettier**

## Credits

This project is inspired by and follows [Scott Moss](https://github.com/Hendrixer)'s [agents-v2](https://github.com/Hendrixer/agents-v2) repository. Thanks to Scott for the original work and for teaching how to build agents.
