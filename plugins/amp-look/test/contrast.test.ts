// The skin's colors stay readable (WCAG AA, 4.5:1) where one of its tokens is text on another, in light and dark, and
// each theme's canvas in the stylesheets is the one the browser's bar wears (`look/themes.ts`).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { DEFAULT_THEME, THEME_IDS, THEMES, type ThemeId } from "../look/themes.ts";

type Scheme = "light" | "dark";

const read = (name: string): string => readFileSync(new URL(`../styles/skin/${name}`, import.meta.url), "utf8");

type Tokens = ReadonlyMap<string, Readonly<Record<Scheme, string>>>;

/** Each token's opaque `light-dark()` pair; the translucent ones are no text and no fill under text. */
const tokens = (css: string): Tokens =>
	new Map(
		[
			...css.matchAll(
				/--(?:semantic-color|amp-look)-([a-z0-9-]+): light-dark\((#[0-9a-f]{3,6}), (#[0-9a-f]{3,6})\);/g,
			),
		].map(([, name = "", light = "", dark = ""]) => [name, { light, dark }]),
	);

const BASE = tokens(read("colors.css"));

const BLOCKS: ReadonlyMap<string, string> = new Map(
	[...read("themes.css").matchAll(/\[data-amp-look-theme="([a-z-]+)"\] \{([^}]*)\}/g)].map(
		([, id = "", body = ""]) => [id, body],
	),
);

/** What a page wearing `theme` sees: `colors.css`, and what the theme's block sets over it. */
const themeTokens = (theme: ThemeId): Tokens => new Map([...BASE, ...tokens(BLOCKS.get(theme) ?? "")]);

/** A `#rgb` or `#rrggbb` color's relative luminance (WCAG 2). */
function luminance(hex: string): number {
	const long = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit).join("") : hex.slice(1);
	const [r = 0, g = 0, b = 0] = [0, 2, 4].map((at) => {
		const channel = Number.parseInt(long.slice(at, at + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(all: Tokens, text: string, fill: string, scheme: Scheme): number {
	const [a, b] = [text, fill].map((name) => {
		const color = all.get(name);
		assert.ok(color, `no opaque token ${name}`);
		return luminance(color[scheme]);
	}) as [number, number];
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const STATES = ["", "-hover", "-active"] as const;

/** Text token, and the fill it is drawn on. */
const PAIRS: readonly (readonly [text: string, fill: string])[] = [
	...["", "-information", "-negative", "-positive", "-warning", "-neutral"].flatMap((role) =>
		STATES.map((state) => ["text-on-primary-fill", `background-fill-primary${role}${state}`] as const),
	),
	...STATES.map(
		(state) => ["text-on-secondary-fill-information", `background-fill-secondary-information${state}`] as const,
	),
	...["", "-comment", "-function", "-keyword", "-number", "-string", "-type", "-variable", "-punctuation"].map(
		(part) => [`text-code${part}`, "background-fill-secondary"] as const,
	),
	["text-primary", "background-canvas"],
	["text-secondary", "background-canvas"],
	["text-link", "background-canvas"],
	// The two tones of a desktop, and the composer.
	...["shell", "panel", "composer"].flatMap((fill) =>
		["text-primary", "text-secondary", "text-link"].map((text) => [text, fill] as const),
	),
	// The fainter text, a secondary fact beside a muted name: still readable on every surface.
	...["background-canvas", "shell", "panel", "composer"].map((fill) => ["text-faint", fill] as const),
];

for (const theme of THEME_IDS) {
	it(`keeps text on fills at 4.5:1 or better: ${theme}`, () => {
		const all = themeTokens(theme);
		const low = PAIRS.flatMap(([text, fill]) =>
			(["light", "dark"] as const)
				.map((scheme) => ({ text, fill, scheme, ratio: contrast(all, text, fill, scheme) }))
				.filter(({ ratio }) => ratio < 4.5),
		);
		assert.deepEqual(low, []);
	});
}

for (const theme of THEME_IDS) {
	it(`draws the faint text a step under the secondary one on the sidebar's surface: ${theme}`, () => {
		const all = themeTokens(theme);
		for (const scheme of ["light", "dark"] as const) {
			const secondary = contrast(all, "text-secondary", "shell", scheme);
			const faint = contrast(all, "text-faint", "shell", scheme);
			assert.ok(faint < secondary - 0.4, `${scheme}: faint ${faint.toFixed(2)}, secondary ${secondary.toFixed(2)}`);
		}
	});
}

it("has a block for every theme but the default, its canvas the one the browser's bar wears", () => {
	assert.deepEqual(
		[...BLOCKS.keys()],
		THEME_IDS.filter((id) => id !== DEFAULT_THEME),
	);
	for (const theme of THEME_IDS) {
		const canvas = themeTokens(theme).get("background-canvas");
		assert.ok(canvas);
		// `colors.css` writes white and black short.
		const long = (hex: string) => (hex.length === 4 ? hex.replace(/[0-9a-f]/g, "$&$&") : hex);
		assert.deepEqual({ light: long(canvas.light), dark: long(canvas.dark) }, THEMES[theme].canvas, theme);
	}
});
