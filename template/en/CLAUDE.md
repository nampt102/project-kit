# CLAUDE.md

@AGENTS.md

## Claude Code specifics
- At session start: read `openspec/status.md`, then follow `AGENTS.md`.
- At the end of a step/session: run the `project-sync` skill (or `/project-sync`) to update progress, KB and ADRs.
- Multi-step work: use Claude's task list within a session; durable state always goes in `openspec/status.md`.
