# agentic-cli-app

An agentic command-line app powered by Claude, built with TypeScript and the [Vercel AI SDK](https://ai-sdk.dev/docs/introduction).

> **Status:** early, initial version. The agent loop is a work in progress.

## Requirements

- Node.js (a recent LTS version)
- An [Anthropic API key](https://console.anthropic.com/)

## Setup

Install dependencies:

```bash
npm install
```

Set your Anthropic API key as an environment variable named `ANTHROPIC_API_KEY`:

```bash
export ANTHROPIC_API_KEY="your-api-key"
```

Never commit your key. `.env` is already listed in `.gitignore`.

## Running

```bash
npx tsx src/agent/run.ts
```

## Project structure

```
src/
├── agent/
│   ├── run.ts            # runAgent(): sends the user message to Claude via generateText
│   └── system/
│       └── prompt.ts     # SYSTEM_PROMPT for the agent
└── types.ts              # Shared types: AgentCallbacks, tool approval, token usage
```

## Tech stack

- **[Vercel AI SDK](https://ai-sdk.dev)** (`ai`) for model calls (`generateText`)
- **Anthropic provider** for Claude models (currently `claude-sonnet-5-5`)
- **TypeScript**, with **ESLint** and **Prettier**

## Scripts

| Command          | Description                          |
| ---------------- | ------------------------------------ |
| `npm run format` | Format `src/` with Prettier          |
| `npm run lint`   | Lint the project with ESLint         |
