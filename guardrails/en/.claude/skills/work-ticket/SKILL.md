---
name: work-ticket
description: Take one ticket from request to review, through OpenSpec and the agents.
disable-model-invocation: true
argument-hint: <ticket id or description>
---
Ticket: $ARGUMENTS

1. `project-sync` start mode. Read the ticket (through MCP if available, otherwise ask for its text).
2. If the request is not measurable, or lacks error or permission cases: ask and STOP. Never invent them.
3. Small bug: state the fix briefly. Larger change: the `openspec-propose` skill. Wait for approval.
4. Create a branch. Agent `coder` or `fe-coder` works through `tasks.md`.
5. Agent `tester`, then agent `reviewer`. Fix blockers/majors; if any remain after 2 rounds, tell the user.
6. `node scripts/verify.mjs` must exit 0.
7. `project-sync` end mode. Report: files changed, scenarios with evidence, verify result, rollback, remaining risks.

Do not push, archive or change the ticket's status without approval.
