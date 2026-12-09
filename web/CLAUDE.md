@AGENTS.md

## Claude Code specifics

- Keep this project strictly serverless (`zyncdin.json` `profile: "static-spa"`): no database, no background jobs, and no server secrets.
- Do not override Strata style tokens in `src/app/strata-tokens.css`.
- Run `bun run check` after edits.
