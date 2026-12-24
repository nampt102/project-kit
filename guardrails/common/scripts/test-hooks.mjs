#!/usr/bin/env node
// Feeds sample tool calls to the hooks in throwaway repositories and checks the decision.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const hooks = resolve(fileURLToPath(import.meta.url), "../../.claude/hooks");
const tmp = mkdtempSync(join(tmpdir(), "hooks-"));
const g = (cwd, ...a) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...a], { stdio: "ignore" });
const repo = (name, branch, commit) => {
  const dir = join(tmp, name);
  mkdirSync(dir);
  g(dir, "init");
  g(dir, "symbolic-ref", "HEAD", `refs/heads/${branch}`);
  if (commit) g(dir, "commit", "--allow-empty", "--no-verify", "-m", "init");
  return dir;
};
const empty = repo("empty", "main", false);
const main = repo("main", "main", true);
const feature = repo("feature", "feature/x", true);

let failed = 0;
function check(hook, tool_input, expected, cwd = feature, extra = {}) {
  const r = spawnSync(process.execPath, [join(hooks, `${hook}.mjs`)], {
    input: JSON.stringify({ session_id: `test${process.pid}`, cwd, tool_input, ...extra }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd, TMPDIR: tmp, TEMP: tmp, TMP: tmp },
  });
  const got =
    r.status === 2 ? "block"
    : r.status !== 0 ? `crash ${r.status}`
    : r.stdout.includes('"ask"') ? "ask"
    : r.stdout.includes('"block"') ? "remind"
    : "pass";
  if (got !== expected) failed++;
  console.log(`[${got === expected ? "PASS" : "FAIL"}] ${hook}: ${Object.values(tool_input).join(" ") || "(stop)"} -> ${got}`);
}
const cmd = (command) => ({ command });

check("guard-git", cmd("git push --force origin feature/x"), "block");
check("guard-git", cmd("git push origin main"), "block");
check("guard-git", cmd("git push origin HEAD:main"), "block");
check("guard-git", cmd("git push -u origin feature/main-menu"), "pass");
check("guard-git", cmd("git reset --hard HEAD~1"), "block");
check("guard-git", cmd("git clean -fd"), "block");
check("guard-git", cmd("git commit --no-verify -m x"), "block");
check("guard-git", cmd("git add ."), "block");
check("guard-git", cmd("git add .gitignore src/A.cs"), "pass");
check("guard-git", cmd("git add ."), "pass", empty);
check("guard-git", cmd("git commit -m init"), "pass", empty);
check("guard-git", cmd("git commit -m x"), "block", main);
check("guard-git", cmd(`git -C "${main}" commit -m x`), "block");
check("guard-git", cmd("git switch -c feature/y && git commit -m x"), "pass", main);
check("guard-git", cmd("git commit -m x"), "pass");
check("guard-approvals", cmd('sqlcmd -Q "DROP TABLE x"'), "ask");
check("guard-approvals", cmd("iisreset"), "ask");
check("guard-approvals", cmd("rm -rf build"), "ask");
check("guard-approvals", cmd("dotnet ef database update"), "ask");
check("guard-approvals", cmd("dotnet build"), "pass");
check("guard-approvals", cmd('git commit -m "drop table cleanup"'), "pass");
check("guard-secrets", cmd("cat .env"), "block");
check("guard-secrets", { file_path: "C:\\app\\.env.local" }, "block");
check("guard-secrets", { file_path: "C:\\app\\.env.example" }, "pass");
check("guard-secrets", { file_path: "src/appsettings.Production.json" }, "block");
check("guard-secrets", { file_path: "a.cs", content: "Server=x;Password=Abc12345;" }, "block");
check("guard-secrets", { file_path: "a.cs", content: "Server=x;Password=${DB_PASSWORD};" }, "pass");
check("guard-secrets", cmd('git commit -m "support .env files"'), "pass");
check("status-reminder", {}, "pass");
writeFileSync(join(feature, "a.txt"), "x");
check("status-reminder", {}, "pass", feature, { stop_hook_active: true });
check("status-reminder", {}, "remind");
check("status-reminder", {}, "pass");
mkdirSync(join(main, "openspec"));
writeFileSync(join(main, "openspec", "status.md"), "x");
check("status-reminder", {}, "pass", main, { session_id: "other" });

rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `${failed} FAILED` : "All hooks PASS");
process.exit(failed ? 1 : 0);
