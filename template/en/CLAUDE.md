# CLAUDE.md

@AGENTS.md

## Claude Code specifics
- **Tests:** once the code is written, have the `tester` agent write tests from the spec scenarios.
- **Run the real app:** for a change people can see, open the app with `/run` and check it with `/verify`. If the project has no recipe for that yet, create one once with `/run-skill-generator`. The `/verify` command does not replace `scripts/verify.mjs`.
- **Review before opening a PR:** the `reviewer` agent answers "is every spec scenario covered"; `/code-review` looks for bugs in the code. Two separate jobs; do not merge their results.
- Claude's task list is for one session only; durable state goes in the repo.
