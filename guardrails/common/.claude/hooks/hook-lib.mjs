// Shared by the hooks. Unreadable input blocks the call (fail closed).
import { execFileSync } from "node:child_process";

export async function readInput() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return JSON.parse(raw);
  } catch {
    block("hook could not read its input");
  }
}
export function block(reason) {
  process.stderr.write(`BLOCKED: ${reason}\n`);
  process.exit(2);
}
export function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: reason },
    }),
  );
  process.exit(0);
}
export function git(cwd, ...args) {
  try {
    return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trimEnd();
  } catch {
    return null;
  }
}
// Drops plain quoted commit messages so words in them do not trigger rules.
export const commandOf = (input) =>
  String(input?.tool_input?.command ?? "").replace(
    /(\bgit\b[^;&|\n]*?\bcommit\b[^;&|\n]*?\s-a?m\s+)("[^"$`]*"|'[^']*')/gi,
    "$1MSG",
  );
