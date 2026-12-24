import path from "node:path";
import { block, commandOf, git, readInput } from "./hook-lib.mjs";

const input = await readInput();
const cmd = commandOf(input);
// git [-C dir] [-c key=value] <subcommand>
const GIT = String.raw`\bgit(?:\.exe)?(?:\s+-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+))*\s+`;
const REST = String.raw`\b[^;&|\n]*`;
const END = String.raw`(?=$|[\s;&|])`;
const has = (re) => new RegExp(GIT + re, "i").test(cmd);

if (has(`push${REST}` + String.raw`(?:\s--force(?:-with-lease)?\b|\s-f\b|\s\+\S)`)) block("no force push");
if (has(`push${REST}` + String.raw`[\s:](?:main|master)` + END)) block("no direct push to main/master; open a PR");
if (has(`reset${REST}--hard`)) block("no git reset --hard");
if (has(`clean${REST}` + String.raw`\s(?:-[a-z]*f|--force)`)) block("no git clean -f");
if (has(`(?:commit|push)${REST}--no-verify`)) block("do not skip git hooks");
if (has(`add${REST}` + String.raw`\s(?:-f\b|--force\b)`)) block("do not force-add ignored files");

const addAll = has(`add${REST}` + String.raw`\s(?:-A|--all|\.|\*)` + END);
const writes = has(String.raw`(?:commit|push|merge)\b`);
if (addAll || writes) {
  const m =
    cmd.match(/\bgit(?:\.exe)?\s+-C\s+(?:"([^"]*)"|'([^']*)'|(\S+))/) ??
    cmd.match(/(?:^|[;&|]\s*)(?:cd|Set-Location)\s+(?:"([^"]*)"|'([^']*)'|([^\s;&|]+))/i);
  const cwd = path.resolve(input.cwd ?? ".", m ? (m[1] ?? m[2] ?? m[3]) : ".");
  // The first commit of a new repository is allowed.
  if (git(cwd, "rev-parse", "--verify", "HEAD") !== null) {
    if (addAll) block("add files by name, not with . / -A / *");
    const branch = git(cwd, "branch", "--show-current");
    const switches = has(String.raw`(?:switch|checkout)\s+-[cCbB]\b`);
    if (/^(main|master)$/.test(branch ?? "") && !switches) block(`on ${branch}; create a feature/ or fix/ branch first`);
  }
}
