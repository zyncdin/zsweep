# AGENTS.md

## What this project is

`zsweep-web` (`zSweep`) is a lightweight serverless Web3 dApp structured as a Strata `vercel-web3` project (`zyncdin.json` `profile: "static-spa"`, `runtime.deploy: "vercel"`). It runs on Next.js App Router with wagmi/viem and Farcaster/Base Mini App support—with **no backend server, no database, and no background jobs**.

## Non-negotiable rules

- Use `bun` (`bun install`, `bun run`, `bunx`) for all scripts and package management.
- Keep this app serverless and stateless: do not add database drivers, long-lived worker daemons, or server-only secrets.
- Do not override Strata's canonical style tokens in `src/app/strata-tokens.css`; style components exclusively with Strata semantic utilities (`bg-background`, `bg-card`, `bg-surface-3`, `text-foreground`, `text-muted-foreground`, `border-border`, `border-border-strong`, `primary`, `accent`, `success`, `warning`, `destructive`, `shadow-raised`, `shadow-overlay`).
- Only use `NEXT_PUBLIC_*` environment variables for browser/client configuration, and never place private keys or server secrets in `NEXT_PUBLIC_*` variables.
- Keep `vercel.json` aligned with `@zyncdin/deploy-vercel` security headers and `framework: "nextjs"`.
- Run `bun run check` (`biome check .` and `tsc --noEmit`) and `bun run build` before finishing changes.

## Commands

| Command          | Purpose                                               |
| ---------------- | ----------------------------------------------------- |
| `bun install`    | Install dependencies                                  |
| `bun run dev`    | Start Next.js dev server                              |
| `bun run check`  | Lint (`biome check .`) and typecheck (`tsc --noEmit`) |
| `bun run format` | Format with Biome                                     |
| `bun run build`  | Production Next.js build                              |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
