# project-kit

A shared starter for new projects where **progress, knowledge base, decisions and memory live in the repo**, usable with any AI tool. Built on [OpenSpec](https://github.com/Fission-AI/OpenSpec) (tried with 1.14.3, 2.0.0 and 2.4.2) plus a thin layer. Tiếng Việt: [README.md](README.md).

## What's inside
| Part | Role |
|---|---|
| `AGENTS.md` | Session start/end protocol for every tool (Claude, Codex, Cursor, Copilot...) |
| `CLAUDE.md` | Imports `AGENTS.md`, adds Claude-specific notes |
| `openspec/status.md` | **Read first**: phase, step in progress, blockers, next steps, progress table |
| `openspec/decisions/` | Decision log (ADR), one file per decision |
| `openspec/kb/` | Knowledge base: architecture, data model, glossary... (grow it as needed, each file < ~300 lines) |
| `openspec/specs/`, `changes/` | Behavior specs and change proposals (OpenSpec); `changes/archive/` replaces a CHANGELOG |
| `.claude/skills/project-sync`, `.agents/skills/project-sync` | Skill: load context at start, sync progress/KB/ADR at end, check KB drift against code |

## Use on a new project
Requires Node ≥ 22.20 (needed by OpenSpec 2.1+ from npm) and `npm i -g @fission-ai/openspec`.
```bash
node D:\WORKING\SOURCECODE\project-kit\scripts\init-project.mjs <project-dir> --lang en
```
- `--lang vi` (default: Vietnamese with English technical terms) or `--lang en` (all English).
- `--tools` (default `claude,codex,cursor,agents`): tool list passed to `openspec init`.
- `--with-guardrails`: adds a control layer for Claude Code (see below). Rerun the script on a project that already has the kit to add it later.
- The script **never overwrites** existing files (e.g. a project's own `AGENTS.md`); skipped files are listed so you can merge by hand.

Then fill in `openspec/status.md` and the `context` in `openspec/config.yaml` (stack, conventions), and work per `AGENTS.md`.

## Control layer (`--with-guardrails`, optional)
Recommended for projects with several people, a database or a production environment. Small projects do fine without it.

| Part | Role |
|---|---|
| `.claude/hooks/`, `.claude/settings.json` | Block force push, commits on `main`, reading/writing secrets; ask a person before SQL, IIS or recursive deletes; remind to update `status.md` |
| `scripts/verify.mjs`, `verify.config.json` | Build/test gate. The script detects `.sln` and `package.json`; review the steps. Old .NET Framework projects may need `msbuild` |
| `.claude/agents/` | `coder`, `fe-coder`, `tester`, `reviewer` |
| `/work-ticket <id>` | One ticket end to end: request → proposal → approval → code → test → review → sync |
| `.claude/rules/guardrails.md` | Short rules Claude loads every session |
| `.mcp.example.json` | MCP sample for Jira and SQL Server. Keep what you need and rename to `.mcp.json`. Point SQL at dev/test only, read-only ([guide](https://learn.microsoft.com/sql/mcp)) |

After install: `node scripts/test-hooks.mjs`, then `node scripts/verify.mjs`, then open Claude Code at the project root.
Hooks run only in Claude Code and only block the patterns written in them; you still need branch protection and human review.

## Workflow
1. Session start: the tool reads `openspec/status.md` (Claude: `project-sync` start mode).
2. Larger changes: `openspec-propose` skill → approval → `openspec-apply-change`.
3. End of step/session: update `status.md`, KB, ADRs (Claude: `project-sync` end mode). When done and deployed, `openspec-archive-change`.
4. Periodically: `project-sync` check mode to catch KB drift.

## Notes
- OpenSpec sends anonymous telemetry by default. Disable: `openspec config set telemetry.enabled false`.
- OpenSpec 1.x no longer has the 0.x `project.md`/`AGENTS.md`; project context lives in `openspec/config.yaml`. Projects on 0.x must run `openspec init` to upgrade (see OpenSpec docs).
- No tool is forced to follow the protocol; `AGENTS.md` and the skill are instructions. `--with-guardrails` adds a hook that reminds (does not force) updating `status.md`; to enforce it, add a CI check.
- OpenSpec 2.x creates symlinks for skills, and since 2.1 installs them in your home folder by default. The script installs them in the repo and replaces symlinks with copies, so Windows clones work. Commit both `.claude/` and `.agents/`.
