#!/usr/bin/env node
// Gate: runs every step in verify.config.json. Exit 0 = pass, 1 = new failure, 2 = not configured.
// A failing step listed in "knownRed" is reported but does not fail the gate. Only people edit that list.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const { steps = [], knownRed = [] } = JSON.parse(readFileSync(resolve(here, "verify.config.json"), "utf8"));
if (!steps.length) {
  console.log("VERIFY: NOT CONFIGURED (add steps to scripts/verify.config.json)");
  process.exit(2);
}
const results = steps.map(({ name, run, cwd = "." }) => {
  console.log(`\n=== ${name}: ${run}`);
  const ok = spawnSync(run, { cwd: resolve(root, cwd), shell: true, stdio: "inherit" }).status === 0;
  return { name, result: ok ? "PASS" : knownRed.includes(name) ? "KNOWN-RED" : "FAIL" };
});
console.log("");
for (const r of results) console.log(`[${r.result}] ${r.name}`);
const failed = results.some((r) => r.result === "FAIL");
console.log(`VERIFY: ${failed ? "FAIL" : "PASS"}`);
process.exit(failed ? 1 : 0);
