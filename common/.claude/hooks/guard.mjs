// Runs before every shell command and file access.
// Blocks what must never happen, sends risky work to a person, stays silent otherwise.
import path from "node:path";
import { ask, block, git, readInput } from "./hook-lib.mjs";

const input = await readInput();
const t = input.tool_input ?? {};
const cmd = withoutMessages(String(t.command ?? ""));

// ---- Secrets
const target = [t.file_path, t.path, t.glob, cmd].filter(Boolean).join("\n").replace(/\\/g, "/");
if (/(?:^|[\/\s"'=<])\.env(?!\.(?:example|sample|template)\b)(?:\.[\w-]+)*(?=$|[\s"';|&)])/m.test(target)) block("no access to .env files");
if (/(?:^|[\/\s"'=<])secrets\//m.test(target)) block("no access to secrets/");
if (/appsettings\.Production\.json/i.test(target)) block("no access to production settings");

const content = [t.content, t.new_string, cmd].filter(Boolean).join("\n");
// A password counts only inside a connection string, so code such as `user.Password = model.Password;` passes.
const KEY = String.raw`(?:server|data source|host|user id|uid|username|database|initial catalog)\s*=`;
const PASSWORD = String.raw`(?:password|pwd)\s*=\s*(?![$%{<*]|TODO|xxx|your)[^;"'\s]{4,}`;
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS key"],
  [/\b(?:gh[opsu]|github_pat)_[A-Za-z0-9_]{20,}/, "a GitHub token"],
  [new RegExp(String.raw`\b${KEY}[^"'\n]{0,400};\s*${PASSWORD}|\b${PASSWORD};[^"'\n]{0,400}\b${KEY}`, "i"), "a password in a connection string"],
];
for (const [re, name] of secrets) if (re.test(content)) block(`content has ${name}; use an environment variable`);

// ---- The gate itself: only a person changes how "done" is checked
const GATE = String.raw`(?:\.claude\/(?:hooks\/|settings\.json)|scripts\/(?:verify\.(?:mjs|config\.json)|kit-state\.mjs))`;
const gateFile = new RegExp(GATE).test(String(t.file_path ?? "").replace(/\\/g, "/")) && ["Edit", "Write"].includes(input.tool_name);
const gateShell = new RegExp(String.raw`(?:>|\btee\b|\bsed\b[^;|\n]*\s-i|\b(?:Set|Add|Clear)-Content\b|\bOut-File\b|\b(?:rm|mv|cp|Remove-Item|Move-Item|Copy-Item)\b)[^;|\n]*${GATE}`, "i").test(cmd.replace(/\\/g, "/"));
if (gateFile || gateShell) ask(input, "changes the guard or the verify gate");

if (cmd) {
  // Text that is only searched for is not run.
  const run = cmd.replace(/(^|[;&|\n]\s*)(?:grep|rg|findstr|Select-String|git\s+(?:log|grep|diff|show))\b(?![^;&|\n]*(?:\$\(|`))[^;&|\n]*/gi, "$1");
  guardGit(run);
  guardRisky(run);
}

function guardGit(text) {
  // git [-C dir] [-c key=value] <subcommand>
  const GIT = String.raw`\bgit(?:\.exe)?(?:\s+-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+))*\s+`;
  const REST = String.raw`\b[^;&|\n]*`;
  const END = String.raw`(?=$|[\s;&|])`;
  const has = (re) => new RegExp(GIT + re, "i").test(text);

  if (has(`push${REST}` + String.raw`\s(?:--force(?:-with-lease|-if-includes)?\b|--mirror\b|-[a-z]*f[a-z]*\b|\+\S)`)) block("no force push");
  if (has(`push${REST}` + String.raw`[\s:](?:refs\/heads\/)?(?:main|master)` + END)) block("no direct push to main/master; open a PR");
  if (has(`reset${REST}--hard`)) block("no git reset --hard");
  if (has(`clean${REST}` + String.raw`\s(?:-[a-z]*f|--force)`)) block("no git clean -f");
  if (has(`(?:commit|push)${REST}--no-verify`)) block("do not skip git hooks");
  if (has(`add${REST}` + String.raw`\s(?:-f\b|--force\b)`)) block("do not force-add ignored files");

  const addAll = has(`add${REST}` + String.raw`\s(?:-A|--all|\.|\*)` + END);
  if (addAll || has(String.raw`(?:commit|push|merge)\b`)) {
    const m =
      text.match(/\bgit(?:\.exe)?\s+-C\s+(?:"([^"]*)"|'([^']*)'|(\S+))/) ??
      text.match(/(?:^|[;&|]\s*)(?:cd|Set-Location)\s+(?:"([^"]*)"|'([^']*)'|([^\s;&|]+))/i);
    const cwd = path.resolve(input.cwd ?? ".", m ? (m[1] ?? m[2] ?? m[3]) : ".");
    // The first commit of a new repository is allowed.
    if (git(cwd, "rev-parse", "--verify", "HEAD") !== null) {
      if (addAll) block("add files by name, not with . / -A / *");
      const branch = git(cwd, "branch", "--show-current");
      const switches = has(String.raw`(?:switch|checkout)\s+-[cCbB]\b`);
      if (/^(main|master)$/.test(branch ?? "") && !switches) block(`on ${branch}; create a feature/ or fix/ branch first`);
    }
  }
  if (has(String.raw`(?:checkout|restore)\s+(?:--\s+|\S+\s+--\s+)?\.` + END) || has(String.raw`stash\s+(?:drop|clear)\b`)) ask(input, "throws away uncommitted work");
}

function guardRisky(text) {
  const rules = [
    [/\b(drop|truncate)\s+(table|database|schema|view|procedure)\b/i, "SQL that destroys data or structure"],
    [/\bdelete\s+from\s+(?![^;]*\bwhere\b)/i, "DELETE without WHERE"],
    [/\bdotnet\s+ef\s+database\s+(update|drop)\b/i, "EF database change"],
    [/\b(sqlcmd|Invoke-Sqlcmd)\b/i, "direct SQL Server command"],
    [/\b(iisreset|appcmd|(Start|Stop|Restart)-(WebAppPool|Website|IISSite))\b/i, "IIS operation"],
    [/\bnpm\s+publish\b|\bdotnet\s+nuget\s+push\b/i, "package publish"],
    [/\b(dotnet\s+publish|msdeploy|robocopy)\b/i, "possible deployment"],
    [/\bgh\s+pr\s+merge\b/i, "merging a PR"],
  ];
  for (const [re, why] of rules) if (re.test(text)) ask(input, why);

  const deletes = [
    /(?<![-\w.])(?<!git\s)rm\s[^;&|\n]*?(?:(?<=\s)-\w*r\w*|--recursive)(?=$|[\s;&|])[^;&|\n]*/gi,
    /(?<![-\w.])(?:Remove-Item|ri|rd|rmdir|del|erase)\s[^;&|\n]*?(?<=\s)(?:-r(?:e\w*)?|\/{1,2}s)(?=$|[\s;&|])[^;&|\n]*/gi,
    /\bfind\s[^;&|\n]*\s-delete\b/gi,
  ];
  for (const re of deletes) for (const [found] of text.matchAll(re)) if (!onlyBuildOutput(found)) ask(input, "recursive delete");
}

// `rm -rf bin obj` is daily work; asking every time teaches people to switch the guard off.
function onlyBuildOutput(command) {
  const [name, ...rest] = command.trim().split(/\s+/);
  if (name === "find") return false;
  const targets = rest.filter((a) => !/^-|^\/{1,2}[a-z]$/i.test(a)).flatMap((a) => a.split(",")).filter(Boolean);
  const safe = /^(?:\.\/)?(?:[\w.-]+\/)*(?:bin|obj|node_modules|dist|build|coverage|TestResults|\.next|\.dart_tool)\/?$/;
  return targets.length > 0 && targets.every((a) => { const p = a.replace(/\\/g, "/").replace(/^["']|["']$/g, ""); return safe.test(p) && !p.includes(".."); });
}

// Commit messages and PR texts are words, not commands. Text that the shell would expand is left in.
function withoutMessages(command) {
  const TEXT = String.raw`"[^"$` + "`" + String.raw`]*"|'[^']*'|"\$\(cat <<-?\s*'(\w+)'\r?\n[\s\S]*?\n\s*\2\s*\)"|@'\r?\n[\s\S]*?\n'@`;
  const re = new RegExp(String.raw`((?:\bgit\b[^;&|\n]*?\bcommit\b|\bgh\s+(?:pr|issue|release)\b)[^;&|\n]*?\s(?:-a?m|--message|--body|--title|--notes|-b|-t)[\s=]+)(?:${TEXT})`, "i");
  let next = command;
  for (let before = null; before !== next; ) {
    before = next;
    next = next.replace(re, "$1MSG");
  }
  return next;
}
