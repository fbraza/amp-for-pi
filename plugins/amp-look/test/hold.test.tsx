// The switches on page stand-ins: off by default, and `<html>` follows the person's preferences live; with Amp's colors
// on, the browser's bar wears them, and open terminals hear of every change.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { waitFor } from "@testing-library/dom";
import { BAR_COLOR } from "../look/browser-bar.ts";
import { SWITCHES, THEME } from "../look/preferences.ts";
import { REMEMBERED_LOOKS, REMEMBERED_THEME } from "../look/remembered.ts";
import { THEMES } from "../look/themes.ts";
import web from "../web.tsx";

const BAR_COLORS = THEMES["lights-out"].canvas;

let page: PageStandIns;
async function opened(): Promise<PageStandIns> {
	const standIns = await pageStandIns(
		{ builtIns: ["chrome", "preferences", "things"], facets: [{ name: "fbraza.amp-look", facet: web }] },
		context,
	);
	standIns.render(<main />);
	return standIns;
}

beforeEach(async () => {
	localStorage.clear();
	page = await opened();
});
afterEach(() => page.close(context));

const look = (): string | undefined => document.documentElement.dataset.ampLook;

/** The page's `theme-color` tags in order, ours marked: what the browser's bar takes the first that applies of. */
const barTags = (): string[] =>
	[...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(
		(meta) => `${meta.hasAttribute(BAR_COLOR) ? "amp " : ""}${meta.content}${meta.media ? ` ${meta.media}` : ""}`,
	);

/** Ours of them. */
const ampTags = (): string[] => barTags().filter((tag) => tag.startsWith("amp "));

it("wears each part only while the person has it on", async () => {
	assert.equal(look(), undefined);
	page.behavior.setPreference(SWITCHES.skin, "on");
	await waitFor(() => assert.equal(look(), "skin"));
	page.behavior.setPreference(SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "skin shapes"));
	page.behavior.setPreference(SWITCHES.skin, "off");
	await waitFor(() => assert.equal(look(), "shapes"));
	page.behavior.setPreference(SWITCHES.shapes, "off");
	await waitFor(() => assert.equal(look(), undefined));
	assert.deepEqual(page.errors, []);
});

it("wears the person's theme while Amp's colors are on, the bar with it", async () => {
	const theme = (): string | undefined => document.documentElement.dataset.ampLookTheme;
	page.behavior.setPreference(THEME, "reibey-red");
	page.behavior.setPreference(SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "shapes"));
	assert.equal(theme(), undefined);
	page.behavior.setPreference(SWITCHES.skin, "on");
	await waitFor(() => assert.equal(theme(), "reibey-red"));
	await waitFor(() => assert.match(ampTags().join(), new RegExp(THEMES["reibey-red"].canvas.dark)));
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_THEME), "reibey-red"));
	page.behavior.setPreference(THEME, "downtown");
	await waitFor(() => assert.equal(theme(), "downtown"));
	await waitFor(() => assert.match(ampTags().join(), new RegExp(THEMES.downtown.canvas.dark)));
	assert.equal(ampTags().length, 2);
	page.behavior.setPreference(SWITCHES.skin, "off");
	await waitFor(() => assert.equal(theme(), undefined));
	assert.deepEqual(page.errors, []);
});

it("gives way to the person's switches over what the browser remembered", async () => {
	await page.close(context);
	localStorage.setItem(REMEMBERED_LOOKS, "skin shapes");
	page = await opened();
	// Both are off by default: once they answer, the remembered look leaves the page and the storage.
	await waitFor(() => assert.equal(look(), undefined));
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_LOOKS), ""));
	page.behavior.setPreference(SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_LOOKS), "shapes"));
});

it("gives the browser's bar Amp's canvas while its colors are on, ahead of Pi's", async () => {
	const pis = barTags();
	page.behavior.setPreference(SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "shapes"));
	assert.deepEqual(barTags(), pis);

	page.behavior.setPreference(SWITCHES.skin, "on");
	const system = [
		`amp ${BAR_COLORS.light} (prefers-color-scheme: light)`,
		`amp ${BAR_COLORS.dark} (prefers-color-scheme: dark)`,
	];
	await waitFor(() => assert.deepEqual(barTags(), [...system, ...pis]));

	// The chrome's own tag for a chosen theme comes after ours.
	page.behavior.setPreference(Theme, "dark");
	await waitFor(() => assert.equal(barTags()[0], `amp ${BAR_COLORS.dark}`));
	assert.equal(ampTags().length, 1);
	assert.ok(barTags().length > 1, "the chrome's tag is there, behind ours");

	// A tag put first later (the chrome's made after ours, another plugin's): ours go first again.
	const later = document.createElement("meta");
	later.name = "theme-color";
	later.content = "#123456";
	document.head.prepend(later);
	await waitFor(() => assert.deepEqual(barTags().slice(0, 2), [`amp ${BAR_COLORS.dark}`, "#123456"]));
	later.remove();

	page.behavior.setPreference(SWITCHES.skin, "off");
	await waitFor(() => assert.deepEqual(ampTags(), []));
	assert.deepEqual(page.errors, []);
});

it("tells open terminals each time the look changes, the page's scheme left as it was", async () => {
	const root = document.documentElement;
	for (const theme of ["system", "light"] as const) {
		page.behavior.setPreference(Theme, theme);
		const scheme = theme === "system" ? null : theme;
		await waitFor(() => assert.equal(root.getAttribute("data-color-scheme"), scheme));
		// What Pi's terminals watch (`watchTheme`): the attribute's writes, the records batched as the page makes them.
		let told = 0;
		const watch = new MutationObserver(() => told++);
		watch.observe(root, { attributes: true, attributeFilter: ["data-color-scheme"] });
		page.behavior.setPreference(SWITCHES.skin, "on");
		await waitFor(() => assert.equal(look(), "skin"));
		await waitFor(() => assert.ok(told > 0, `${theme}: on`));
		told = 0;
		page.behavior.setPreference(SWITCHES.skin, "off");
		await waitFor(() => assert.equal(look(), undefined));
		await waitFor(() => assert.ok(told > 0, `${theme}: off`));
		watch.disconnect();
		assert.equal(root.getAttribute("data-color-scheme"), scheme);
	}
});
