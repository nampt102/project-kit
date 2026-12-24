# AGENTS.md

Shared workflow for **every AI tool** (Claude Code, Codex, Cursor, Copilot...) and every human on this project.
The source of truth lives in the repo's markdown files, not in any single tool's private memory.

## Start of every session (mandatory)
1. Read `openspec/status.md`: current phase, step in progress, blockers, next step.
2. Read `openspec/config.yaml` (context, conventions) and the `openspec/kb/` files relevant to the work.
3. Run `openspec list` to see open changes; read `proposal.md` / `tasks.md` of the relevant change.
4. If the planned work conflicts with a decision in `openspec/decisions/`, stop and ask.

## While working
- Behavior, architecture, schema or API changes: create a **change proposal** with OpenSpec (the `openspec-propose` skill) and **wait for approval** before coding.
- Small bug fixes, typos, config, tests for existing behavior: do directly, no proposal.
- Do not guess how the system or a library behaves: read the code and mark unknowns "(unverified)".
- New decision (technology choice, change of direction, accepted trade-off): write one file in `openspec/decisions/`.
- If `scripts/verify.mjs` exists: run `node scripts/verify.mjs` and report "done" only when it exits 0.

## End of every step or session (mandatory)
1. Update `openspec/status.md` (step status, blockers, next step, "Recent" section).
2. Update `openspec/kb/` if knowledge changed (architecture, data model, glossary...); never let the KB drift from the code.
3. Tick `tasks.md` of the active change; when done and deployed, ask the user before using the `openspec-archive-change` skill.
4. Add an ADR to `openspec/decisions/` if a new decision was made.
- Claude Code: use the `project-sync` skill for the steps above. Other tools: follow this list as written.

## General conventions
- Docs in English. Keep each KB file under ~300 lines; split by module when longer.
- Never commit secrets (passwords, tokens, API keys); use environment variables and `.env.example`.
- Do not keep progress or decisions anywhere other than the repo.
