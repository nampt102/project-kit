#!/usr/bin/env node
// Gate: runs every step in verify.config.json and says what that does and does not prove.
// Exit 0 = pass, 1 = failure, 2 = not configured, 3 = could not check (missing tool or package).
// Step: { "name", "run", "cwd"?, "minTests"? }. minTests fails a step that ran fewer tests than that.
// A failing step listed in "knownRed" is reported but does not fail the gate. Only people edit that list.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { codeTree, saveState } from "./kit-state.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const { steps = [], knownRed = [] } = JSON.parse(readFileSync(resolve(here, "verify.config.json"), "utf8"));
if (!steps.length) {
  console.log("VERIFY: NOT CONFIGURED (add steps to scripts/verify.config.json)");
  process.exit(2);
}

const tree = codeTree(root); // taken first: code changed while verify runs is not covered
const results = [];
for (const step of steps) {
  // What builds on a step that could not be checked would only fail for the same reason.
  const waits = results.find((r) => r.result === "CANNOT CHECK" && r.cwd === (step.cwd ?? "."));
  results.push(waits ? { name: step.name, result: "NOT RUN", note: `needs ${waits.name}` } : await runStep(step));
}

console.log("");
for (const r of results) console.log(`[${r.result}] ${r.name}${r.note ? ` - ${r.note}` : ""}`);
const has = (result) => results.some((r) => r.result === result);
const result = has("FAIL") ? "FAIL" : has("CANNOT CHECK") ? "CANNOT CHECK" : "PASS";
const testSteps = results.filter((r) => r.isTest && r.result === "PASS");
const tests = testSteps.reduce((sum, r) => sum + (r.tests ?? 0), 0);
const proof =
  tests > 0 ? `${tests} tests ran`
  : testSteps.some((r) => r.tests === null) ? "tests ran, count unknown"
  : "NO TESTS RAN: this does not prove the business logic is right";
console.log(`VERIFY: ${result}${result === "PASS" ? ` (${proof})` : ""}`);
if (!tree || !saveState(root, "verify", { tree, result, tests })) console.log("Not a git repository: the Stop hook cannot see this result.");
process.exit({ PASS: 0, FAIL: 1, "CANNOT CHECK": 3 }[result]);

async function runStep({ name, run, cwd = ".", minTests = 0 }) {
  console.log(`\n=== ${name}: ${run}`);
  const { code, output } = await execute(run, resolve(root, cwd));
  const isTest = minTests > 0 || /(?:^|[\s:\/])(?:test|vitest|jest|pytest)\b/.test(run);
  const tests = isTest ? countTests(run, output) : null;
  const done = (result, note) => ({ name, cwd, result, note, isTest, tests });
  if (code !== 0) {
    if (knownRed.includes(name)) return done("KNOWN-RED", "fails, accepted by the team");
    const missing = missingTool(code, output);
    return missing ? done("CANNOT CHECK", missing) : done("FAIL");
  }
  if (tests !== null && tests < minTests) return done("FAIL", `${tests} tests ran, expected at least ${minTests}`);
  return done("PASS", !isTest ? "" : tests === null ? "could not count the tests" : `${tests} tests`);
}

function execute(run, cwd) {
  return new Promise((done) => {
    // English output, because the counts are read from it.
    const child = spawn(run, { cwd, shell: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, DOTNET_CLI_UI_LANGUAGE: "en", VSLANG: "1033" } });
    let output = "";
    for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
      from.setEncoding("utf8");
      from.on("data", (text) => { output += text; to.write(text); });
    }
    child.on("error", (e) => done({ code: 127, output: String(e) }));
    child.on("close", (code) => done({ code: code ?? 1, output: output.replace(/\x1b\[[0-9;]*m/g, "") }));
  });
}

function missingTool(code, output) {
  if (code === 127 || code === 9009 || /is not recognized as an internal or external command/.test(output)) return "command not found on this machine";
  const nuget = output.match(/error (NU1(?:101|102|103|301|302|303))\b|Unable to load the service index/);
  return nuget ? `NuGet packages could not be restored (${nuget[1] ?? "package source not reachable"})` : "";
}

// null = this runner's output is not known.
function countTests(run, output) {
  const sum = (re) => [...output.matchAll(re)].reduce((n, m) => n + m.slice(1).reduce((a, b) => a + Number(b ?? 0), 0), 0);
  const formats = [
    /(?:Passed|Failed)!\s+-\s+Failed:\s*(\d+),\s*Passed:\s*(\d+)/g, // dotnet test
    /^\s*(?:Test summary:\s*)?total:\s*(\d+)/gm, // dotnet test, newer output
    /^\s*Total tests:\s*(\d+)/gm,
    /^Tests:\s.*?(\d+) total/gm, // jest
    /^\s*Tests\s+.*\((\d+)\)/gm, // vitest
    /^(?:#|\u2139) tests (\d+)/gm, // node --test
    /\+(\d+)[^\n]*: All tests passed!/g, // flutter
    /(\d+) (?:passed|passing)\b/g, // pytest, playwright, mocha
  ];
  for (const re of formats) if (output.search(new RegExp(re.source, re.flags.replace("g", ""))) >= 0) return sum(re);
  return /\bdotnet\s+test\b/.test(run) ? 0 : null; // dotnet test exits 0 in silence when there is no test project
}
