import { block, commandOf, readInput } from "./hook-lib.mjs";

const input = await readInput();
const t = input.tool_input ?? {};
const command = commandOf(input);
const target = [t.file_path, t.path, t.glob, command].filter(Boolean).join("\n").replace(/\\/g, "/");
if (/(?:^|[\/\s"'=<])\.env(?!\.example)(?:\.[\w-]+)?(?=$|[\s"';|&)])/m.test(target)) block("no access to .env files");
if (/(?:^|[\/\s"'=<])secrets\//m.test(target)) block("no access to secrets/");
if (/appsettings\.Production\.json/i.test(target)) block("no access to production settings");

const content = [t.content, t.new_string, command].filter(Boolean).join("\n");
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS key"],
  [/\b(ghp|gho|github_pat)_[A-Za-z0-9_]{20,}/, "a GitHub token"],
  [/\b(?:password|pwd)\s*=\s*(?![$%{<*"']|TODO|xxx)[^;"'\s]{4,}\s*;/i, "a password in a connection string"],
];
for (const [re, name] of secrets) if (re.test(content)) block(`content has ${name}; use an environment variable`);
