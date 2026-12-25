// Pictures of Pi Roam wearing the look, in a test Pi (never yours): the settings, a session, the agent working with a
// message queued and a second pane, in dark, light and on a phone; an answer's bold, with and without the look. Look at
// them after a change, and after an update of Pi Roam.
//
//   CHROMIUM_BIN=<chromium> npm run screenshots:amp-look
//
// `AMP_LOOK_WITH=<folder>[:<folder>…]` adds plugins to look at the look beside them (dbachelder.threads), each a folder
// (copied without its `node_modules` and `.git`). The pictures are written to `shots/`. A test case, so that a selector which stopped matching
// ends at the timeout, naming its wait, with the browser and the server closed.

import { delimiter } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { pick, send, settle, shown, turnOn, unhover } from "../../../test-kit/actions.ts";
import { startTestPi } from "../../../test-kit/test-pi.ts";
import { LOOKS } from "../look/looks.ts";
import { SWITCHES } from "../look/preferences.ts";
import { THEME_IDS } from "../look/themes.ts";

const OTHER_PLUGINS = (process.env.AMP_LOOK_WITH ?? "").split(delimiter).filter((folder) => folder !== "");

/** An answer with bold as answers write it: a line of its own over a table, a list or a text, in items and cells. */
const BOLD = `Two parts, with **bold words**, *slanted ones* and **\`code\` in bold** in a sentence.

**1. Rename the screen**

| Where | Now | After |
| --- | --- | --- |
| Rail | Threads | **Sessions** |

**2. Remove Projects**
- The Projects chip goes, along with its list.
- The project name at the right of each session stays.

**3. Keep the rest**

The palette opens as it did, with the same keys, and its rows keep their order, their icons and what they say at the right.

**Two questions for you:**
1. **Should workspaces still be listed under Sessions?** They're the "Spaces" part of the old name.
2. **Should the rest of the UI say "Sessions" too?** The sidebar still says "Threads".

# A first heading

A text under it.

## A second heading

- An item under it.

### A third heading

A text under it.`;

const shot = (name: string): string => fileURLToPath(new URL(`../shots/${name}.png`, import.meta.url));

it("takes pictures of the look", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi({ plugins: ["plugins/amp-look"], others: OTHER_PLUGINS });
	test.after(() => pi.close());
	const { browser } = pi.page;

	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of LOOKS) await turnOn(browser, SWITCHES[look].name);
	await browser.wait(`document.documentElement.dataset.ampLook === ${JSON.stringify(LOOKS.join(" "))}`);
	await settle();
	await browser.screenshot(shot("settings"));

	await pi.page.open("/?app=pi.coding.app");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await settle();
	await browser.screenshot(shot("session-dark"));

	// Each theme on the same session, dark and light. Set on `<html>` as the hold does, the page left open: that the
	// person's preference gets it there is `test/hold.test.tsx`'s to show.
	for (const theme of THEME_IDS) {
		await browser.evaluate(`document.documentElement.dataset.ampLookTheme = ${JSON.stringify(theme)}`);
		for (const scheme of ["dark", "light"] as const) {
			await browser.colorScheme(scheme);
			await settle();
			await browser.screenshot(shot(`theme-${theme}-${scheme}`));
		}
	}
	await browser.colorScheme("dark");

	await send(browser, "Now widen the Pay button.");
	await shown(browser, "[data-composer-stop]");
	await send(browser, "And check it in Safari.");
	await browser.click("[data-coding-add]");
	await pick(browser, "^Files$");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("working-dark"));
	await browser.colorScheme("light");
	await settle();
	await browser.screenshot(shot("working-light"));

	await browser.colorScheme("dark");
	await browser.size({ width: 390, height: 844, phone: true });
	await settle();
	// The phone shows one view at a time: back from Files to the chat, the strip's first tab.
	await browser.click('[data-coding-strip] [role="tab"]');
	await shown(browser, "[data-composer]");
	await settle();
	await browser.screenshot(shot("working-phone"));

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

// Asterisks shown in it are the parser's, not the look's: with `marked-cjk-friendly` 0.1.4, Elanor's Markdown 0.3.0
// (Pi Roam 1.11.0) reads no bold nor italics. 0.3.1 (Pi Roam 1.12.0) keeps to 0.1.3.
it("takes pictures of an answer's bold", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi({ plugins: ["plugins/amp-look"], script: [BOLD] });
	test.after(() => pi.close());
	const { browser } = pi.page;
	await browser.size({ width: 1100, height: 1200, phone: false });
	await pi.page.open("/?app=pi.coding.app");
	await send(browser, "What would you change?");
	await shown(browser, '[data-transcript-answer="final"]');
	await unhover(browser);
	// Set on `<html>` as the hold does, and without the look, to tell Pi's own from the look's.
	for (const [name, looks] of [
		["pi", ""],
		["look", LOOKS.join(" ")],
	] as const) {
		await browser.evaluate(`document.documentElement.dataset.ampLook = ${JSON.stringify(looks)}`);
		for (const scheme of ["dark", "light"] as const) {
			await browser.colorScheme(scheme);
			await settle();
			await browser.screenshot(shot(`bold-${name}-${scheme}`));
		}
	}
	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});
