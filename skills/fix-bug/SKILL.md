---
name: fix-bug
description: Fix a bug from evidence instead of guesses. Use when something is broken, wrong, slow or flaky and the cause is not already proven ("fix this bug", "sửa lỗi", "sao màn hình này sai", a failing test, an error log).
---

Reply in the user's language. Do not edit product code before step 3 is done.

## 1. Reproduce
Get **one command that goes red because of this bug** and green without it: a failing test, a script, an HTTP call, a query on a test database. Use the reported input. Run it and show the output.
- It must show the reported symptom, not merely some error.
- Flaky bug: loop it until it fails often enough to measure.
- Cannot reproduce: **stop**. Say what you tried and ask for what is missing (log, input data, version, access). Do not send a guess as a fix.

## 2. Shrink
Cut data, steps and code until every part left is needed for the red result. Check `git log` on that path: what changed since it last worked?

## 3. Find the cause
Write 3 to 5 possible causes. For each: "if this is it, then ___ will be seen". Test the cheapest first, one change at a time. Tag temporary logs `[DBG]`.
The cause is found when you can switch the bug on and off with it, and it explains the whole symptom.

## 4. Fix
1. Turn the reproduction into a regression test and see it red. The expected value comes from the spec or a business example, not from the code. No test project yet: the `tester` agent creates it. Logic in SQL: keep the query as a manual check and say so.
2. Fix the cause, not the place where it shows, with the smallest change.
3. See the test green, then rerun the command from step 1.
4. Search for the same mistake elsewhere. Report those places; fix them only if asked.

## 5. Close
Remove every `[DBG]` line and throwaway file. Run `node scripts/verify.mjs`.
Report: cause in one sentence, evidence (red before, green after), files changed, what was not checked.
Same kind of mistake as before in this project? Tell the user, so that `project-sync` can turn it into an automatic check.
