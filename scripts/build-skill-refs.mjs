import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { otherModelsPrompt, skillFiles } from "./skill-files.mjs";

const root = new URL("../skill/callbackd/", import.meta.url).pathname;
for (const [path, text] of Object.entries(skillFiles())) {
  mkdirSync(dirname(root + path), { recursive: true });
  writeFileSync(root + path, text);
}
console.log(`wrote ${Object.keys(skillFiles()).length} skill reference files`);
// The Other models prompt, served by the site at /callbackd-prompt.md.
writeFileSync(new URL("../public/callbackd-prompt.md", import.meta.url), otherModelsPrompt());
console.log("wrote public/callbackd-prompt.md");
