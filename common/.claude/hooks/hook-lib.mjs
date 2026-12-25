// Shared by the hooks.
import { execFileSync } from "node:child_process";

export async function readInput() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return JSON.parse(raw);
  } catch {
    block("hook could not read its input"); // fail closed
  }
}
export function block(reason) {
  process.stderr.write(`BLOCKED: ${reason}\n`);
  process.exit(2);
}
export function ask(input, reason) {
  // Only a block is documented to hold in bypassPermissions mode, so nobody would be asked there.
  if (input.permission_mode === "bypassPermissions") block(`${reason}: needs a person, and nobody is asked in bypass mode`);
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
