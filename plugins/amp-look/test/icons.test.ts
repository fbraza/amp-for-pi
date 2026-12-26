// The icons' stylesheet against the installed Pi Roam: written from `icons/map.ts` as it is now, and no icon of Pi's
// left without one of Lucide's. After an update of Pi Roam: map what is new, then `npm run icons`.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { iconSheet, SHEET } from "../icons/generate.ts";
import { ELANOR_ICONS } from "../icons/map.ts";

/** The names of Elanor's icons that the source files under a package's `directory` import. */
function imported(directory: string): string[] {
	const root = fileURLToPath(new URL(`../../../node_modules/@earendil-works/${directory}`, import.meta.url));
	return readdirSync(root, { recursive: true, encoding: "utf8" })
		.filter((file) => /\.(tsx?|js)$/.test(file))
		.flatMap((file) => [...readFileSync(join(root, file), "utf8").matchAll(/elanor-icons-react\/([a-z0-9-]+)/g)])
		.map(([, name = ""]) => name);
}

it("has the sheet `npm run icons` writes now", () => {
	assert.ok(readFileSync(SHEET, "utf8") === iconSheet(), "run `npm run icons`");
});

it("maps every icon Pi Roam and Elanor's components import, and no other", () => {
	const used = new Set(
		["pi-roam/src", "pi-roam/plugins", "elanor-react/dist", "elanor-markdown/dist"].flatMap(imported),
	);
	assert.deepEqual(Object.keys(ELANOR_ICONS).sort(), [...used].sort());
});
