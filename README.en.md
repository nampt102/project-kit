# project-kit

A shared starter for new projects where **progress, knowledge base, decisions and memory live in the repo**, usable with any AI tool. Built on [OpenSpec](https://github.com/Fission-AI/OpenSpec) (tried with 1.14.3) plus a thin layer. Tiếng Việt: [README.md](README.md).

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
Requires Node ≥ 20.19 and `npm i -g @fission-ai/openspec`.
```bash
node D:\WORKING\SOURCECODE\project-kit\scripts\init-project.mjs <project-dir> --lang en
```
- `--lang vi` (default: Vietnamese with English technical terms) or `--lang en` (all English).
- `--tools` (default `claude,codex,cursor,agents`): tool list passed to `openspec init`.
- The script **never overwrites** existing files (e.g. a project's own `AGENTS.md`); skipped files are listed so you can merge by hand.

Then fill in `openspec/status.md` and the `context` in `openspec/config.yaml` (stack, conventions), and work per `AGENTS.md`.

## Workflow
1. Session start: the tool reads `openspec/status.md` (Claude: `project-sync` start mode).
2. Larger changes: `/opsx:propose` → approval → `/opsx:apply`.
3. End of step/session: update `status.md`, KB, ADRs (Claude: `project-sync` end mode). When done and deployed, `/opsx:archive`.
4. Periodically: `project-sync` check mode to catch KB drift.

## Notes
- OpenSpec sends anonymous telemetry by default. Disable: `openspec config set telemetry.enabled false`.
- OpenSpec 1.x no longer has the 0.x `project.md`/`AGENTS.md`; project context lives in `openspec/config.yaml`. Projects on 0.x must run `openspec init` to upgrade (see OpenSpec docs).
- No tool is forced to follow the protocol; `AGENTS.md` and the skill are instructions. To enforce, add a hook or CI check that `status.md` was updated.
