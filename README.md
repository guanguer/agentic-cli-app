# agentic-cli-app

An agentic command-line app powered by Claude, built with TypeScript and the [Vercel AI SDK](https://ai-sdk.dev/docs/introduction).

> Inspired by and following [Scott Moss](https://github.com/Hendrixer)'s [agents-v2](https://github.com/Hendrixer/agents-v2). See [Credits](#credits).

> **Status:** early, initial version. The agent loop is a work in progress.

## Requirements

- Node.js 22.12 or later
- An [Anthropic API key](https://console.anthropic.com/)
- Optional: a [Laminar](https://www.lmnr.ai) project API key, for tracing the agent's model calls. Required to run the evals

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

   | Variable               | Required   | Description                                                     |
   | ---------------------- | ---------- | --------------------------------------------------------------- |
   | `ANTHROPIC_API_KEY`    | Yes        | Your Anthropic API key, used to call Claude                     |
   | `LMNR_PROJECT_API_KEY` | Evals only | Your Laminar project API key. Without it, the CLI runs untraced |
   | `AGENT_MODEL`          | No         | Claude model for the agent. Defaults to `claude-sonnet-5-5`     |

   > **Privacy:** when `LMNR_PROJECT_API_KEY` is set, your prompts, tool results and the agent's replies are sent to Laminar.

   The app loads these automatically with [`dotenv`](https://github.com/motdotla/dotenv). Never commit your `.env` file; it is already listed in `.gitignore`.

## Running

### In development (no build)

```bash
npm run dev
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

> **Note:** `.env` is read from the **current working directory**. Run `agi` from the project folder, or export the variables in your shell, otherwise the keys won't be found.

### Using it

Type a message and press Enter. The agent remembers the conversation until you exit.

- `Esc` cancels the current reply. The text received so far is kept.
- `exit`, `quit` or `Ctrl+C` closes the app.
- The agent stops after 20 model calls per message (`MAX_STEPS` in `src/config.ts`).
- The box below the input shows an estimate of how much of the context budget is used. If a conversation is over the threshold (80%) when you send a message, the earlier messages are replaced with a summary.

### Tools

| Tool                                               | Description                                                            |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `readFile`, `writeFile`, `listFiles`, `deleteFile` | Work with files inside the current directory, except `.env` and `.git` |
| `webSearch`                                        | Searches the web through Anthropic                                     |
| `dateTime`                                         | Returns the current date and time                                      |

> **Note:** the agent uses these tools without asking for confirmation, including to overwrite and delete files.

Web search must be enabled in your organization's [Console settings](https://console.anthropic.com/settings/privacy), and searches are billed by Anthropic.

## Evals

The `evals/` folder holds [Laminar](https://docs.lmnr.ai/evaluations/introduction) evaluations that check whether the model picks the right tools and gives good answers. Run them with:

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
  - `negative`: 1 if no tool was called, 0 if any was
- **`agent-multiturn.eval.ts`** (group `agent-multiturn`): runs the app's own agent loop (`runAgent`) and default model on `data/agent-multiturn.json`, with tools that return fixed values. Each case gets three scores from 0 to 1:
  - `outputQuality`: a Claude judge (`claude-opus-5-6`) grades the final answer
  - `toolOrder`: share of `expectedToolOrder` called in that order
  - `forbiddenTools`: 0 if any of `forbiddenTools` was called

To add tool selection cases, append entries to `evals/data/file-tools.json`. Each entry has `data` (the `prompt`, the `tools` to offer, and an optional `systemPrompt` or `config` override), a `target` (`expectedTools`, `category`) and optional `metadata.description`.

## Commands

| Command             | Description                                                |
| ------------------- | ---------------------------------------------------------- |
| `npm run dev`       | Run the CLI from source                                    |
| `npm run build`     | Compile `src/` to `dist/` using `tsconfig.build.json`      |
| `npm test`          | Run the unit tests (offline, with a mock model)            |
| `npm run typecheck` | Type-check the whole project                               |
| `npm run lint`      | Lint the project with ESLint                               |
| `npm run format`    | Format the code with Prettier (`format:check` only checks) |
| `npm run eval`      | Run the Laminar evals in `evals/` (makes paid API calls)   |
| `npm link`          | Install the `agi` command globally (run after building)    |
| `agi`               | Run the CLI (after `npm run build` and `npm link`)         |

## Project structure

```
.
├── .github/workflows/ci.yml     # Type check, lint, format, test and build
├── evals/
│   ├── *.eval.ts                # Eval definitions (run by `npm run eval`)
│   ├── executors.ts             # Run the model or the agent with mocked tools
│   ├── evaluators.ts            # Scoring functions and the LLM judge
│   ├── config.ts                # Models used by the evals
│   └── data/                    # Prompts and expected results
├── tests/                       # Unit tests
└── src/
    ├── cli.ts                   # Entry point: loads .env, checks keys, renders the UI
    ├── config.ts                # Agent model and step limit
    ├── types.ts                 # Agent callbacks and stop reasons
    ├── agent/
    │   ├── run.ts               # runAgent(): the agent loop
    │   ├── filterMessages.ts    # Drops empty messages from the history
    │   ├── formatToolOutput.ts  # Turns tool results into display text
    │   ├── context/             # Token estimates, model limits and compaction
    │   ├── system/prompt.ts     # System prompt
    │   └── tools/               # Tools available to the agent
    └── ui/
        ├── App.tsx              # Layout and keyboard handling
        ├── hooks/useAgent.ts    # Conversation state; connects the UI to runAgent()
        └── components/          # Input, messages, tool calls, spinner, token usage
```

## Tech stack

- **[Vercel AI SDK](https://ai-sdk.dev)** (`ai`) for streaming model calls (`streamText`) and tools
- **[Ink](https://github.com/vadimdemedes/ink)** and React for the terminal UI
- **Anthropic provider** (`@ai-sdk/anthropic`) for Claude models (currently `claude-sonnet-5-5`)
- **[Laminar](https://www.lmnr.ai)** (`@lmnr-ai/lmnr`) for tracing
- **dotenv** for loading environment variables
- **TypeScript**, with **ESLint** and **Prettier**

## Credits

This project is inspired by and follows [Scott Moss](https://github.com/Hendrixer)'s [agents-v2](https://github.com/Hendrixer/agents-v2) repository. Thanks to Scott for the original work and for teaching how to build agents.
