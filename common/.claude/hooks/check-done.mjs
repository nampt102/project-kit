// SessionStart: remembers what the code looked like. Stop: changed code needs a green verify of exactly that code.
// It never builds here; scripts/verify.mjs leaves a stamp and this only compares it.
// Each state blocks once and never more than 3 times in a row, so Claude can always stop and say "not verified".
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { codeTree, contentHash, loadState, saveState } from "../../scripts/kit-state.mjs";
import { readInput } from "./hook-lib.mjs";

const input = await readInput();
const root = resolve(fileURLToPath(import.meta.url), "../../..");
const id = `session-${String(input.session_id).replace(/\W/g, "")}`;
const statusHash = () => contentHash(join(root, "openspec", "status.md"));
const tree = codeTree(root);
const session = loadState(root, id);

if (tree) {
  if (!session) saveState(root, id, { base: tree, status: statusHash() });
  else if (input.hook_event_name === "Stop" && tree !== session.base) checkStop();
}

function checkStop() {
  const stamp = loadState(root, "verify");
  const result = !hasSteps() ? "PASS" : stamp?.tree === tree ? stamp.result : "NOT RUN";
  const reasons = {
    "NOT RUN": "Code changed in this session and scripts/verify.mjs has not passed on it. Run `node scripts/verify.mjs`. If you did not change the code, or cannot run verify now, stop and say plainly that this code is NOT verified.",
    FAIL: "The last verify of this code FAILED. Fix it and run `node scripts/verify.mjs` again. If you cannot, stop and say plainly which step fails; do not call the work done.",
    "CANNOT CHECK": "Verify could not check this code (a missing tool or package). Do not call the work done; say plainly that it is NOT verified and what is missing on this machine.",
  };
  if (reasons[result]) return blockOnce(`${tree}:${result}`, reasons[result]);
  if (existsSync(join(root, "openspec", "status.md")) && statusHash() === session.status && !session.reminded) {
    session.reminded = true;
    blockOnce(`${tree}:status`, "Code changed but openspec/status.md did not. If a step was finished, run the project-sync skill (end mode). If not, just stop.");
  }
}

function blockOnce(key, reason) {
  const streak = input.stop_hook_active ? (session.streak ?? 0) + 1 : 1;
  if (session.last === key || streak > 3) return;
  saveState(root, id, { ...session, last: key, streak });
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
}

function hasSteps() {
  try {
    return JSON.parse(readFileSync(join(root, "scripts", "verify.config.json"), "utf8")).steps.length > 0;
  } catch {
    return false;
  }
}
