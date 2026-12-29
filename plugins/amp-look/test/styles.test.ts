// What the stylesheets may rely on. After an update of Pi Roam (bump the dev dependency) these name what moved: a
// token or an attribute that is gone would otherwise show as a part of the page looking like Pi again.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { ICON_SHEET } from "../look/icon-sheet.ts";
import { LOOKS, type Look } from "../look/looks.ts";

type Sheet = { readonly look: Look; readonly name: string; readonly css: string };

const STYLES = fileURLToPath(new URL("../styles/", import.meta.url));

/** Every stylesheet, comments left out; its folder names the part it belongs to. */
const SHEETS: readonly Sheet[] = LOOKS.filter((look) => look !== "icons").flatMap((look) =>
	readdirSync(join(STYLES, look)).map((file) => ({
		look,
		name: `${look}/${file}`,
		css: uncommented(readFileSync(join(STYLES, look, file), "utf8")),
	})),
);

function uncommented(css: string): string {
	return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** A file of a package installed beside the plugin. */
const installed = (path: string): string =>
	fileURLToPath(new URL(`../../../node_modules/@earendil-works/${path}`, import.meta.url));

/** Attributes not Pi Roam's to keep: ours, Base UI's state, and the dbachelder.threads plugin's. */
const NOT_PI_ROAMS = /^data-(amp-look|disabled|threads-)/;

/** A list of selectors split at its own commas, not those inside `:is(…)`. */
function selectors(list: string): string[] {
	return list.split(/,(?![^(]*\))/).map((selector) => selector.trim());
}

/** The text of every source file of `directory` with one of `extensions`. */
function sources(directory: string, extensions: RegExp): string {
	return readdirSync(directory, { recursive: true, encoding: "utf8" })
		.filter((file) => extensions.test(file))
		.map((file) => readFileSync(join(directory, file), "utf8"))
		.join("\n");
}

it("scopes every rule by its part of the look", () => {
	// The icons' sheet is a script's text, adopted by the page (`look/icons.ts`).
	const icons: Sheet = { look: "icons", name: "look/icon-sheet.ts", css: uncommented(ICON_SHEET) };
	for (const { look, name, css } of [...SHEETS, icons]) {
		const lists = [...css.matchAll(/([^{};]+)\{/g)].map(([, list = ""]) => list.trim());
		for (const list of lists.filter((list) => !list.startsWith("@")))
			for (const selector of selectors(list))
				assert.match(selector, new RegExp(`^html(:root)?\\[data-amp-look~="${look}"\\]`), `${name}: ${selector}`);
	}
});

it("names only tokens the brand declares", () => {
	const brand = readFileSync(installed("design-tokens/dist/pi/tokens.css"), "utf8");
	const declared = new Set(brand.match(/--semantic-[a-z0-9-]+(?=:)/g));
	for (const { name, css } of SHEETS)
		assert.deepEqual(
			(css.match(/--semantic-[a-z0-9-]+/g) ?? []).filter((token) => !declared.has(token)),
			[],
			name,
		);
});

/** Kurowire, whose grid `skin/kurowire.css` colors. */
const KUROWIRE = fileURLToPath(new URL("../../../node_modules/kurowire/", import.meta.url));

it("sets only variables Kurowire's stylesheets still read", () => {
	const read = sources(KUROWIRE, /\.css$/);
	const css = SHEETS.find(({ name }) => name === "skin/kurowire.css")?.css ?? "";
	const set = [...css.matchAll(/(--kurowire-[a-z-]+):/g)].map(([, name = ""]) => name);
	assert.ok(set.length > 0);
	assert.deepEqual(
		set.filter((name) => !new RegExp(`var\\(\\s*${name}(?![a-z-])`).test(read)),
		[],
	);
});

it("anchors only on attributes Pi Roam's pages and Kurowire's still write, and on the class of Elanor's tip", () => {
	const written =
		sources(installed("pi-roam/plugins"), /\.tsx?$/) +
		sources(installed("elanor-react/dist"), /\.js$/) +
		sources(KUROWIRE, /\.tsx?$/);
	const anchors = new Set(SHEETS.flatMap(({ css }) => [...css.matchAll(/\[(data-[a-z-]+)/g)].map(([, a = ""]) => a)));
	assert.deepEqual(
		[...anchors].filter((anchor) => !NOT_PI_ROAMS.test(anchor) && !new RegExp(`${anchor}(?![a-z-])`).test(written)),
		[],
	);
	// Elanor's tip has no attribute of its own: it is found by its module's class.
	const tooltip = readFileSync(installed("elanor-react/dist/tooltip/tooltip.module.css.js"), "utf8");
	assert.match(tooltip, /"popup":"tooltip-module_popup__/);
	const tips = SHEETS.find(({ name }) => name === "skin/tooltips.css");
	assert.ok(tips?.css.includes('[class*="tooltip-module_popup"]'));
});
