# project-kit

A shared frame for working with AI in a repo: **progress, knowledge and decisions live in the repo**, and "done" needs evidence. Built on [OpenSpec](https://github.com/Fission-AI/OpenSpec); the kit only adds a thin layer. Tiếng Việt: [README.md](README.md). Changes between versions: [CHANGELOG.md](CHANGELOG.md) (Vietnamese).

## One thing per stage
| Stage | What to use |
|---|---|
| Start a session | `AGENTS.md` (one page) and `openspec/status.md` |
| Clarify the request | OpenSpec `explore`, `propose`; wait for approval before coding |
| Code | Follow the approved change, smallest diff |
| Test | Agent `tester`: expected results come from the spec, only the part being changed |
| Fix a bug | Skill `fix-bug`: reproduce first, then fix |
| The "done" gate | `scripts/verify.mjs`, plus a Stop hook that speaks up when code changed and verify is not green |
| Run the real app | `/run`, `/verify`, `/run-skill-generator`, built into Claude Code |
| Review | Agent `reviewer`: is every spec scenario covered. Built-in `/code-review`: bugs in the code |
| Open a PR | PR template: what ran, what was not checked, how to roll back |
| Dangerous commands | `guard.mjs`: blocks, or asks a person |
| End a session | Skill `project-sync`: progress, KB, ADR; a mistake made twice becomes an automatic check |
| Upgrade the kit | `scripts/update-project.mjs` |

## Install into a project
Needs Node ≥ 22.20, Git, `npm i -g @fission-ai/openspec@2.4.2`, and Claude Code 2.1.295 or later, so that a broken guard blocks instead of letting commands through.
```bash
node D:\WORKING\SOURCECODE\project-kit\scripts\init-project.mjs <project-dir> --lang en
```
- `--lang vi` (default) or `en`. `--tools` is the tool list for `openspec init`, default `claude,codex,cursor,agents`.
- Existing project files are **never overwritten**; the kit's version is placed next to them as `.kit-new` for you to merge. `.claude/settings.json` is merged automatically; an existing `.gitignore` is left as is.

Then, in the project:
1. Fill `openspec/status.md` and the `context` part of `openspec/config.yaml`.
2. Review the steps in `scripts/verify.config.json` (found from `.sln` and `package.json`).
3. Run `node scripts/check-hooks.mjs`, then `node scripts/verify.mjs`.
4. Commit `.claude/`, `.agents/` and `.project-kit.json`, then open Claude Code at the project root.

## Upgrade a project
```bash
node scripts/update-project.mjs <project-dir>            # shows changes, writes nothing
node scripts/update-project.mjs <project-dir> --apply    # writes
```
Untouched files are replaced; files the project edited stay, with the new version next to them as `<file>.kit-new`. Works from v1 and v2.

## The verify gate
| Result | Exit | Meaning |
|---|---|---|
| `PASS (12 tests ran)` | 0 | Every step is green |
| `PASS (NO TESTS RAN…)` | 0 | It builds; the business logic is **not** proven |
| `FAIL` | 1 | A step is red |
| `NOT CONFIGURED` | 2 | No steps yet |
| `CANNOT CHECK` | 3 | A tool or package is missing on this machine |

- A step is `{ "name", "run", "cwd", "minTests" }`. Once there is a test project, set `minTests: 1` so that a run without tests is red.
- A red step the team accepts for now goes in `knownRed`. Only people edit that list.
- Old .NET Framework projects may need `msbuild` instead of `dotnet build`.
- No tests yet: start with the build. Do not back-fill old code; `tester` creates the first test project at the first bug fix or new logic.

## Limits
- Hooks run only in Claude Code and only know the command patterns written in them. You still need branch protection and human review.
- The Stop hook reminds, it does not force: Claude can still stop after saying plainly that the code is not verified.
- In bypass permissions mode nobody is asked, so work that needs a question is blocked.
- OpenSpec sends anonymous telemetry by default. Turn it off: `openspec config set telemetry.enabled false`.

## Change the kit
`node scripts/test-kit.mjs` tries installs and upgrades in temporary folders. When kit content changes, raise `version` in `package.json` and add to the CHANGELOG.

Ideas distilled and rewritten from [OpenSpec](https://github.com/Fission-AI/OpenSpec), [mattpocock/skills](https://github.com/mattpocock/skills) and [pstack-claude](https://github.com/michael-denyer/pstack-claude).
