// Risky operations always go to a person.
import { ask, commandOf, readInput } from "./hook-lib.mjs";

const cmd = commandOf(await readInput());
const rules = [
  [/\b(drop|truncate)\s+(table|database|schema|view|procedure)\b/i, "SQL that destroys data or structure"],
  [/\bdelete\s+from\s+(?![^;]*\bwhere\b)/i, "DELETE without WHERE"],
  [/\bdotnet\s+ef\s+database\s+(update|drop)\b/i, "EF database change"],
  [/\b(sqlcmd|Invoke-Sqlcmd)\b/i, "direct SQL Server command"],
  [/\b(iisreset|appcmd|(Start|Stop|Restart)-(WebAppPool|Website))\b/i, "IIS operation"],
  [/\brm\s+(-\w+\s+)*-\w*r|\bRemove-Item\b[^;|\n]*-Recurse/i, "recursive delete"],
  [/\bnpm\s+publish\b|\bdotnet\s+nuget\s+push\b/i, "package publish"],
  [/\b(dotnet\s+publish|msdeploy|robocopy)\b/i, "possible deployment"],
];
for (const [re, why] of rules) if (re.test(cmd)) ask(why);
