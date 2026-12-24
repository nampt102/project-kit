// Once per session: files changed but openspec/status.md did not.
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git, readInput } from "./hook-lib.mjs";

const input = await readInput();
const marker = join(tmpdir(), `project-kit-status-${String(input.session_id).replace(/\W/g, "")}`);
if (!input.stop_hook_active && !existsSync(marker)) {
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd;
  const changed = (git(root, "status", "--porcelain", "-uall") ?? "").split("\n").filter(Boolean);
  if (changed.length && !changed.some((line) => line.endsWith("openspec/status.md"))) {
    writeFileSync(marker, "");
    process.stdout.write(
      JSON.stringify({
        decision: "block",
        reason:
          "Files changed but openspec/status.md was not updated. If a step was finished, run scripts/verify.mjs and the project-sync skill (end mode). If this turn changed nothing or you are waiting for the user, just stop.",
      }),
    );
  }
}
