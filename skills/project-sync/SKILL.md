---
name: project-sync
description: Keep project progress, knowledge base and decision log in sync with the code. Use at session start to load status, at the end of a step or session ("sync", "update progress", "cập nhật tiến độ", "kết thúc phiên"), or to check whether openspec/kb has drifted from the code.
---

Project memory lives in the repo: `openspec/status.md`, `openspec/kb/`, `openspec/decisions/`, OpenSpec changes. Write in the project's language (see `openspec/config.yaml`). Read before writing; never invent facts. Say what changed and why, not the story of the session.

## Start: load context
Read `openspec/status.md`, `openspec/config.yaml` and the titles in `openspec/decisions/`. Run `openspec list`; read the relevant `proposal.md` and `tasks.md`. Report in 5 lines or fewer: phase, work in progress, blockers, next step.

## End: sync after work
1. **Gather:** `git status`, `git diff --stat`, `git log` since the date in `status.md`.
2. **Tasks:** tick items in `tasks.md` only if they are done and `node scripts/verify.mjs` passes. Never archive a change without asking.
3. **Status:** set the date; edit only the line of the change you worked on, plus next steps, blockers and risks that changed. Keep it to one page. If it is still the empty template, fill in what you can verify and ask for the rest.
4. **KB:** for each area touched, correct the matching `openspec/kb/` file if its facts changed; cite file paths, mark unknowns "(unverified)". Create a file only for lasting knowledge.
5. **Decisions:** only a choice that is hard to reverse gets a file, copied from `decisions/0000-template.md`. Never edit an old one; supersede it.
6. **Repeated mistakes:** did you make a mistake that a person, a test or a review had to correct? Look in `openspec/kb/mistakes.md`.
   - First time: add one line (date, mistake, where).
   - Second time: propose an automatic check, at the earliest place that can catch it: type or compiler setting, lint rule, test, then a step in `verify.config.json`. Prove it catches the old mistake. After the user agrees and it is in, delete the line. Do not add a written rule instead.
7. Show a short summary of the files changed. Do not commit unless asked.

## Check: find drift, write nothing
Compare `openspec/kb/*` and `status.md` with the code: paths, commands, tables, APIs. Report statements that are no longer true (doc says X, code says Y, where), areas with no KB, and decisions the code contradicts. Apply fixes only if the user agrees.
