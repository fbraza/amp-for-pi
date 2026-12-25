// What the layout may rely on. After an update of Pi Roam (bump the dev dependency) these name what moved: an attribute
// the coding app, the pane grid or Elanor no longer writes would otherwise show as a part of the frame looking like Pi
// again, or laid out wrong.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const here = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** A file of a package installed beside the plugin. */
const installed = (path: string): string => here(`../../node_modules/@earendil-works/${path}`);

/** The text of every source file of `directory` with one of `extensions`. */
function sources(directory: string, extensions: RegExp): string {
	return readdirSync(directory, { recursive: true, encoding: "utf8" })
		.filter((file) => extensions.test(file))
		.map((file) => readFileSync(join(directory, file), "utf8"))
		.join("\n");
}

/** A selector list's selectors: split at its own commas, not those inside `:is(…)` or `:not(…)` at any depth. */
function selectors(list: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let start = 0;
	for (let at = 0; at < list.length; at++) {
		const char = list[at];
		if (char === "(") depth++;
		else if (char === ")") depth--;
		else if (char === "," && depth === 0) {
			parts.push(list.slice(start, at).trim());
			start = at + 1;
		}
	}
	return [...parts, list.slice(start).trim()];
}

/** A stylesheet's text, its comments left out. */
const sheet = (name: string): string => readFileSync(here(`styles/${name}`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * Attributes Base UI writes from a component's state, so no source names them: `data-collapsed` is Elanor's sidebar's
 * `{ collapsed }` (`SidebarState`), checked below by its type.
 */
const FROM_STATE: ReadonlyMap<string, { readonly types: string; readonly state: RegExp }> = new Map([
	[
		"data-collapsed",
		{ types: "elanor-react/dist/sidebar/sidebar.d.ts", state: /SidebarState = \{\s*readonly collapsed: boolean;/ },
	],
]);

/** The plugin's folders of code, beside its root's entry files. */
const FOLDERS = ["rail", "threads", "picker", "shared", "tabs", "activity"];

const STYLESHEETS = ["layout.css", "threads.module.css", "session-row.module.css", "rail-foot.module.css"];

it("anchors only on attributes Pi Roam's pages still write", () => {
	const written = sources(installed("pi-roam/plugins"), /\.tsx?$/) + sources(installed("elanor-react/dist"), /\.js$/);
	const own = [".", ...FOLDERS].map((folder) => sources(here(folder), /^[^/]*\.tsx?$/)).join("\n");
	const anchors = new Set(
		STYLESHEETS.flatMap((name) => [...sheet(name).matchAll(/\[(data-[a-z-]+)/g)].map(([, a = ""]) => a)),
	);
	const missing = [...anchors].filter((anchor) => {
		const named = new RegExp(`${anchor}(?![a-z-])`);
		return !named.test(written) && !named.test(own) && !FROM_STATE.has(anchor);
	});
	assert.deepEqual(missing, []);
	for (const [anchor, { types, state }] of FROM_STATE)
		assert.match(readFileSync(installed(types), "utf8"), state, `${anchor}: ${types}`);
});

// The fold's marks (`data-amp-fold`, `data-amp-fold-card`) are the rail's own, set while it moves the frame.
it("scopes every rule of the layout by this plugin's rail", () => {
	const lists = [...sheet("layout.css").matchAll(/([^{};]+)\{/g)].map(([, list = ""]) => list.trim());
	for (const list of lists.filter((list) => !list.startsWith("@")))
		for (const selector of selectors(list)) assert.match(selector, /data-amp-(rail|toggle|toolbar|fold)/, selector);
});

it("draws no image from a URL: the page's bundler takes one for a module to import", () => {
	for (const name of STYLESHEETS) assert.doesNotMatch(sheet(name), /url\(/, name);
});
