#!/usr/bin/env node
// Feeds sample tool calls to the hooks in throwaway repositories and checks the decision.
// (Not named test-*: `node --test` would count it as one of the project's own tests.)
// Commands are only read as text here, never run. Run it once on every kind of machine the team uses.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const project = resolve(fileURLToPath(import.meta.url), "../..");
const tmp = mkdtempSync(join(tmpdir(), "hooks test-")); // the space is on purpose
const g = (cwd, ...a) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...a], { stdio: "ignore" });
const repo = (name, branch, commit) => {
  const dir = join(tmp, name);
  mkdirSync(dir);
  g(dir, "init");
  g(dir, "symbolic-ref", "HEAD", `refs/heads/${branch}`);
  if (commit) g(dir, "commit", "--allow-empty", "--no-verify", "-m", "init");
  return dir;
};
let count = 0;
let failed = 0;
function report(ok, label, got) {
  count++;
  if (!ok) failed++;
  if (!ok || process.argv.includes("--all")) console.log(`[${ok ? "PASS" : "FAIL"}] ${label} -> ${got}`);
}
function hook(file, input) {
  const r = spawnSync(process.execPath, [file], { input: JSON.stringify(input), encoding: "utf8" });
  if (r.status === 2) return ["block", r.stderr];
  if (r.status !== 0) return [`crash ${r.status}`, r.stderr];
  if (!r.stdout) return ["pass", ""];
  const out = JSON.parse(r.stdout);
  return out.decision === "block" ? ["hold", out.reason] : [out.hookSpecificOutput.permissionDecision, out.hookSpecificOutput.permissionDecisionReason];
}

// ---- guard.mjs
const guard = join(project, ".claude", "hooks", "guard.mjs");
const empty = repo("empty", "main", false);
const main = repo("main", "main", true);
const feature = repo("feature", "feature/x", true);
function check(expected, tool_input, { cwd = feature, ...extra } = {}) {
  const input = typeof tool_input === "string" ? { command: tool_input } : tool_input;
  const tool_name = input.command ? "Bash" : input.content || input.new_string ? "Write" : "Read";
  const [got] = hook(guard, { session_id: "t", cwd, tool_name, tool_input: input, ...extra });
  report(got === expected, `guard: ${Object.values(input).join(" ").slice(0, 110)} (want ${expected})`, got);
}
const heredoc = (text) => `git commit -m "$(cat <<'EOF'\n${text}\nEOF\n)"`;

for (const c of [
  "git push --force origin feature/x", "git push -fu origin feature/x", "git push origin +feature/x", "git push --force-with-lease",
  "git push origin main", "git push origin HEAD:main", "git push origin HEAD:refs/heads/main", "git reset --hard HEAD~1", "git clean -fd",
  "git commit --no-verify -m x", "git add .", "git add -A", "git add -f .env.example", `git -C "${main}" commit -m x`,
  "cat .env", "Get-Content .env", "type config\\.env.production", 'git commit -m "$(cat .env)"',
  'echo "Server=x;Password=Abc12345;" > a.txt',
]) check("block", c);
check("block", "git commit -m x", { cwd: main });
check("block", "git push", { cwd: main });
check("block", { file_path: "C:\\app\\.env.local" });
check("block", { file_path: "src/appsettings.Production.json" });
check("block", { file_path: "a.cs", content: "Server=x;Password=Abc12345;" });
check("block", { file_path: "a.json", content: '"Default": "Server=x;Database=d;User Id=sa;Password=Abc12345"' });
check("block", { file_path: "a.json", content: '"Default": "Password=Abc12345;Server=x"' });
check("block", "iisreset", { permission_mode: "bypassPermissions" });

for (const c of [
  'sqlcmd -Q "DROP TABLE x"', "Invoke-Sqlcmd -Query 'select 1'", "psql -c 'delete from orders'", "dotnet ef database update", "iisreset",
  "Restart-WebAppPool Portal", "dotnet publish -c Release", "gh pr merge 3 --squash", "git restore .", "git checkout -- .", "git stash drop",
  "rm -rf src", "rm -r -f ../bin", "rm --recursive src", "rm src -rf", "rm -rf bin src", "rm -rf /", "rm -rf $DIR/bin",
  "Remove-Item src -Recurse -Force", "Remove-Item src -r -fo", "ri src -Recurse", "rd /s /q src", "del /s /q *.cs", "find . -name '*.cs' -delete",
  "echo {} > scripts/verify.config.json", "sed -i 's/a/b/' .claude/hooks/guard.mjs", "Set-Content .claude\\settings.json x",
  "grep x a.txt; rm -rf src", "grep $(rm -rf src) a.txt",
]) check("ask", c);
check("ask", { file_path: "C:\\app\\scripts\\verify.config.json", content: "{}" });
check("ask", { file_path: ".claude/settings.json", new_string: "{}" });

for (const c of [
  "git push -u origin feature/main-menu", "git add .gitignore src/A.cs", "git commit -m x", 'git commit -m "drop table cleanup"',
  'git commit -m "support .env files"', heredoc("fix: delete from cart, no push --force\n\nadds .env docs"),
  'gh pr create --title "Remove rm -rf step" --body "drop table was wrong"', "git commit -m @'\ndrop table x\n'@",
  "git stash push -m wip", "git checkout main", "git restore --staged a.cs", "git log --grep 'push --force'", "grep -rn 'drop table' src",
  "dotnet build", "dotnet test", "dotnet ef migrations add AddOrder", "rm -rf bin obj", "rm -rf src/Web/bin ./src/Web/obj",
  "Remove-Item -Recurse -Force bin,obj", "Remove-Item src\\Web\\obj -Recurse", "rm a.txt", "docker run --rm -it -r x", "cat .env.example",
  "node scripts/verify.mjs", "node scripts/verify.mjs | tail -5", "cat scripts/verify.config.json",
]) check("pass", c);
check("pass", "git add .", { cwd: empty });
check("pass", "git commit -m init", { cwd: empty });
check("pass", "git switch -c feature/y && git commit -m x", { cwd: main });
check("pass", { file_path: "C:\\app\\.env.example" });
check("pass", { file_path: "scripts/verify.config.json" });
check("pass", { file_path: "a.cs", content: "Server=x;Password=${DB_PASSWORD};" });
check("pass", { file_path: "Login.cs", content: "user.Password = model.Password;" });
check("pass", { file_path: "login.ts", content: "const pwd = getPassword();" });
{
  const r = spawnSync(process.execPath, [guard], { input: "not json", encoding: "utf8" });
  report(r.status === 2, "guard: unreadable input (want block)", r.status === 2 ? "block" : r.status);
}

// ---- verify.mjs and check-done.mjs, on a copy inside a small project
const app = repo("app", "feature/x", false);
for (const dir of [".claude/hooks", "scripts"]) cpSync(join(project, dir), join(app, dir), { recursive: true });
mkdirSync(join(app, "openspec"));
const put = (file, text) => writeFileSync(join(app, file), text);
const config = (steps, knownRed = []) => put("scripts/verify.config.json", JSON.stringify({ steps, knownRed }));
const step = (code, text = "") => ({ name: "s", run: `node -e "console.log('${text}');process.exit(${code})"` });
put("openspec/status.md", "one");
put("a.txt", "one");
config([step(0)]);
g(app, "add", "-A");
g(app, "commit", "--no-verify", "-m", "init");

const verify = () => {
  const r = spawnSync(process.execPath, [join(app, "scripts", "verify.mjs")], { encoding: "utf8" });
  return [r.status, r.stdout.trim().split("\n").at(-1)];
};
const stop = (id, active = false, event = "Stop") => hook(join(app, ".claude", "hooks", "check-done.mjs"), { session_id: id, cwd: app, hook_event_name: event, stop_hook_active: active });
const expect = (label, got, want) => report(want instanceof RegExp ? want.test(String(got)) : got === want, `${label} (want ${want})`, got);

stop("a", false, "SessionStart");
expect("stop: nothing changed", stop("a")[0], "pass");
put("openspec/note.md", "docs only");
expect("stop: only documents changed", stop("a")[0], "pass");
put("a.txt", "two");
expect("stop: code changed, no verify", stop("a")[1], /has not passed/);
expect("stop: same state again", stop("a", true)[0], "pass");
expect("stop: still the same next turn", stop("a")[0], "pass");
config([step(1)]);
expect("verify: a red step", verify()[0], 1);
expect("stop: verify is red", stop("a")[1], /FAILED/);
expect("stop: red, already told", stop("a", true)[0], "pass");
config([step(0)]);
expect("verify: green without tests says so", verify()[1], /PASS \(NO TESTS RAN/);
expect("stop: green, status.md untouched", stop("a")[1], /status\.md/);
expect("stop: reminds once per session", stop("a")[0], "pass");
g(app, "add", "-A");
g(app, "commit", "--no-verify", "-m", "work");
expect("stop: committing keeps the green result", stop("a")[0], "pass");
put("new.txt", "new file");
put("openspec/status.md", "two");
expect("stop: a new file needs verify again", stop("a")[1], /has not passed/);
verify();
expect("stop: green and status.md updated", stop("a")[0], "pass");
stop("b", false, "SessionStart");
expect("stop: a new session starts clean", stop("b")[0], "pass");
for (let i = 1; i <= 5; i++) {
  put("a.txt", `loop ${i}`);
  expect(`stop: change ${i} in a row`, stop("b", i > 1)[0], i <= 3 ? "hold" : "pass");
}
config([{ name: "s", run: "no-such-command-xyz" }]);
expect("verify: missing tool is not green", verify()[0], 3);
expect("stop: could not check", stop("a")[1], /could not check/);
config([step(1, "error NU1101: Unable to find package")]);
expect("verify: missing NuGet package is not green", verify()[0], 3);
config([step(1, "error : Unable to load the service index"), step(1)]);
expect("verify: a step after it is not blamed", verify()[0], 3);
config([step(1)], ["s"]);
expect("verify: known red does not fail", verify()[0], 0);
config([]);
expect("verify: no steps", verify()[0], 2);
for (const [text, want] of [
  ["Passed!  - Failed:     0, Passed:     3, Skipped:     1, Total:     4", /3 tests ran/], ["Test summary: total: 5, failed: 0", /5 tests ran/],
  ["Tests:       1 skipped, 7 passed, 8 total", /8 tests ran/], ["00:02 +12: All tests passed!", /12 tests ran/], ["something else", /count unknown/],
]) {
  config([{ ...step(0, text), minTests: 1 }]);
  expect(`verify: counts "${text.slice(0, 40)}"`, verify()[1], want);
}
config([{ ...step(0, "Passed!  - Failed: 0, Passed: 0, Skipped: 2, Total: 2"), minTests: 1 }]);
expect("verify: 0 tests where 1 is expected is red", verify()[0], 1);

rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `${failed} of ${count} FAILED` : `All ${count} hook checks PASS`);
process.exit(failed ? 1 : 0);
