// The switches on a page: only the icons on by default, and `<html>` follows the person's preferences live; with Amp's colors
// on, the browser's bar wears them, and open terminals hear of every change.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { waitFor } from "@testing-library/dom";
import { setPreference } from "../../../test-kit/page.ts";
import { BAR_COLOR } from "../look/browser-bar.ts";
import { SWITCHES, THEME } from "../look/preferences.ts";
import { REMEMBERED_LOOKS, REMEMBERED_THEME } from "../look/remembered.ts";
import { THEMES } from "../look/themes.ts";

const BAR_COLORS = THEMES["lights-out"].canvas;

let page: ComponentPage;

beforeEach(async (test) => {
	// What the browser remembered is there before the page opens.
	if (test.name === REMEMBERING) localStorage.setItem(REMEMBERED_LOOKS, "skin shapes");
	page = await componentPage();
	page.render(<main />);
});

/** The case whose browser remembers a look. */
const REMEMBERING = "gives way to the person's switches over what the browser remembered";

const look = (): string | undefined => document.documentElement.dataset.ampLook;

/** The page's `theme-color` tags in order, ours marked: what the browser's bar takes the first that applies of. */
const barTags = (): string[] =>
	[...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(
		(meta) => `${meta.hasAttribute(BAR_COLOR) ? "amp " : ""}${meta.content}${meta.media ? ` ${meta.media}` : ""}`,
	);

/** Ours of them. */
const ampTags = (): string[] => barTags().filter((tag) => tag.startsWith("amp "));

it("wears each part only while the person has it on", async () => {
	await waitFor(() => assert.equal(look(), "icons"));
	await setPreference(page, SWITCHES.icons, "off");
	await waitFor(() => assert.equal(look(), undefined));
	await setPreference(page, SWITCHES.skin, "on");
	await waitFor(() => assert.equal(look(), "skin"));
	await setPreference(page, SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "skin shapes"));
	await setPreference(page, SWITCHES.skin, "off");
	await waitFor(() => assert.equal(look(), "shapes"));
	await setPreference(page, SWITCHES.shapes, "off");
	await waitFor(() => assert.equal(look(), undefined));
	assert.deepEqual(page.errors, []);
});

it("wears the person's theme while Amp's colors are on, the bar with it", async () => {
	const theme = (): string | undefined => document.documentElement.dataset.ampLookTheme;
	await setPreference(page, SWITCHES.icons, "off");
	await setPreference(page, THEME, "reibey-red");
	await setPreference(page, SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "shapes"));
	assert.equal(theme(), undefined);
	await setPreference(page, SWITCHES.skin, "on");
	await waitFor(() => assert.equal(theme(), "reibey-red"));
	await waitFor(() => assert.match(ampTags().join(), new RegExp(THEMES["reibey-red"].canvas.dark)));
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_THEME), "reibey-red"));
	await setPreference(page, THEME, "downtown");
	await waitFor(() => assert.equal(theme(), "downtown"));
	await waitFor(() => assert.match(ampTags().join(), new RegExp(THEMES.downtown.canvas.dark)));
	assert.equal(ampTags().length, 2);
	await setPreference(page, SWITCHES.skin, "off");
	await waitFor(() => assert.equal(theme(), undefined));
	assert.deepEqual(page.errors, []);
});

it(REMEMBERING, async () => {
	// Colors and shapes are off by default: once the switches answer, the remembered look leaves the page and the storage.
	await waitFor(() => assert.equal(look(), "icons"));
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_LOOKS), "icons"));
	await setPreference(page, SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(localStorage.getItem(REMEMBERED_LOOKS), "shapes icons"));
});

it("gives the browser's bar Amp's canvas while its colors are on, ahead of Pi's", async () => {
	await setPreference(page, SWITCHES.icons, "off");
	const pis = barTags();
	await setPreference(page, SWITCHES.shapes, "on");
	await waitFor(() => assert.equal(look(), "shapes"));
	assert.deepEqual(barTags(), pis);

	await setPreference(page, SWITCHES.skin, "on");
	const system = [
		`amp ${BAR_COLORS.light} (prefers-color-scheme: light)`,
		`amp ${BAR_COLORS.dark} (prefers-color-scheme: dark)`,
	];
	await waitFor(() => assert.deepEqual(barTags(), [...system, ...pis]));

	// The chrome's own tag for a chosen theme comes after ours.
	await setPreference(page, Theme, "dark");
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

	await setPreference(page, SWITCHES.skin, "off");
	await waitFor(() => assert.deepEqual(ampTags(), []));
	assert.deepEqual(page.errors, []);
});

it("tells open terminals each time the look changes, the page's scheme left as it was", async () => {
	const root = document.documentElement;
	await setPreference(page, SWITCHES.icons, "off");
	for (const theme of ["system", "light"] as const) {
		await setPreference(page, Theme, theme);
		const scheme = theme === "system" ? null : theme;
		await waitFor(() => assert.equal(root.getAttribute("data-color-scheme"), scheme));
		// What Pi's terminals watch (`watchTheme`): the attribute's writes, the records batched as the page makes them.
		let told = 0;
		const watch = new MutationObserver(() => told++);
		watch.observe(root, { attributes: true, attributeFilter: ["data-color-scheme"] });
		await setPreference(page, SWITCHES.skin, "on");
		await waitFor(() => assert.equal(look(), "skin"));
		await waitFor(() => assert.ok(told > 0, `${theme}: on`));
		told = 0;
		await setPreference(page, SWITCHES.skin, "off");
		await waitFor(() => assert.equal(look(), undefined));
		await waitFor(() => assert.ok(told > 0, `${theme}: off`));
		watch.disconnect();
		assert.equal(root.getAttribute("data-color-scheme"), scheme);
	}
});
