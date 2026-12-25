// The skin's colors stay readable (WCAG AA, 4.5:1) where one of its tokens is text on another, in light and dark.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

type Scheme = "light" | "dark";

const SHEET = readFileSync(new URL("../styles/skin/colors.css", import.meta.url), "utf8");

/** Each token's opaque `light-dark()` pair; the translucent ones are no text and no fill under text. */
const TOKENS: ReadonlyMap<string, Readonly<Record<Scheme, string>>> = new Map(
	[...SHEET.matchAll(/--semantic-color-([a-z0-9-]+): light-dark\((#[0-9a-f]{3,6}), (#[0-9a-f]{3,6})\);/g)].map(
		([, name = "", light = "", dark = ""]) => [name, { light, dark }],
	),
);

/** A `#rgb` or `#rrggbb` color's relative luminance (WCAG 2). */
function luminance(hex: string): number {
	const long = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit).join("") : hex.slice(1);
	const [r = 0, g = 0, b = 0] = [0, 2, 4].map((at) => {
		const channel = Number.parseInt(long.slice(at, at + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(text: string, fill: string, scheme: Scheme): number {
	const [a, b] = [text, fill].map((name) => {
		const color = TOKENS.get(name);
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
];

it("keeps text on fills at 4.5:1 or better", () => {
	const low = PAIRS.flatMap(([text, fill]) =>
		(["light", "dark"] as const)
			.map((scheme) => ({ text, fill, scheme, ratio: contrast(text, fill, scheme) }))
			.filter(({ ratio }) => ratio < 4.5),
	);
	assert.deepEqual(low, []);
});
