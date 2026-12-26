// Checks every template and writes index.json. With --check it writes nothing,
// and fails when index.json isn't what it would have written.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTemplates, toIndex } from "./templates.js";

const root = join(import.meta.dirname, "..");
const path = join(root, "index.json");

const { templates, problems } = readTemplates(join(root, "templates"));
const readme = readFileSync(join(root, "README.md"), "utf8");
for (const { id } of templates) {
  if (!readme.includes(`(templates/${id})`)) {
    problems.push(`${id}: add it to the list in README.md`);
  }
}
if (problems.length === 0) {
  const { text, problem } = toIndex(templates);
  if (problem) {
    problems.push(problem);
  } else if (!process.argv.includes("--check")) {
    writeFileSync(path, text);
  } else if (!existsSync(path) || readFileSync(path, "utf8") !== text) {
    problems.push("index.json is out of date. Run: npm run build");
  }
}

for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exitCode = 1;
else console.log(`${templates.length} templates, no problems.`);
