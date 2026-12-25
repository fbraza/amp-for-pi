// The search palette: empty from the sidebar's search, typing, each filter, Search Threads…'s hits (⇧⌘K), ⌘K opening it
// dark and closing it, a session picked, the footer's keys, ⇧⌘K opening a fresh palette on the message search.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { commandK, LOADED, noPageErrors, seed, shot, withLook } from "../kit.ts";

it("takes pictures of the search palette", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);
	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await browser.colorScheme("light");
	const panel = "[data-amp-palette]";
	const field = "[data-amp-palette-field]";
	// The sidebar's search opens it, empty: Recent, then the commands by group.
	await browser.click("[data-amp-search]");
	await shown(browser, `${panel} [data-amp-palette-heading="recent"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("palette-empty-light"));
	// Typing: the best matches first, by type.
	await browser.type(field, "cit");
	await shown(browser, `${panel} [data-amp-palette-row="search"]`);
	await settle();
	await browser.screenshot(shot("palette-typing-light"));
	// Each chip keeps its type alone.
	for (const filter of ["commands", "threads", "projects"]) {
		await browser.evaluate(`(() => {
			const field = document.querySelector(${JSON.stringify(field)});
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "");
			field.dispatchEvent(new Event("input", { bubbles: true }));
		})()`);
		await browser.click(`${panel} [data-amp-filter="${filter}"]`);
		await browser.wait(`document.querySelector('${panel} [data-amp-filter="${filter}"]').ariaPressed === "true"`);
		await unhover(browser);
		await settle();
		await browser.screenshot(shot(`palette-${filter}-light`));
	}
	// Search Threads… lists the messages that match, in the palette; its row shows its keys, ⇧⌘K, which run it too.
	await browser.click(`${panel} [data-amp-filter="all"]`);
	await browser.type(field, "checkout");
	await shown(browser, `${panel} [data-amp-palette-row="search"] [data-amp-command-keys]`);
	await commandK(browser, true);
	await shown(browser, `${panel} [data-amp-palette-row="hit"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("palette-hits-light"));
	// Escape closes it; ⌘K opens it again (the palette's command, not Pi's menu), dark this time, and closes it.
	await browser.escape();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	await browser.colorScheme("dark");
	await commandK(browser);
	await shown(browser, `${panel} [data-amp-palette-heading="recent"]`);
	await settle();
	await browser.screenshot(shot("palette-empty-dark"));
	// Picked, a session opens once the palette closed.
	const before = await browser.evaluate("location.pathname");
	await browser.type(field, "Citation styles");
	await browser.wait(
		`document.querySelector('${panel} [data-amp-palette-row][data-selected]')?.textContent.includes("Citation styles")`,
	);
	await browser.enter();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	await browser.wait(`location.pathname !== ${JSON.stringify(before)}`);
	// ⌘K, pressed while open, closes it; the footer's keys are this device's (a Mac's here), a recent session selected.
	await commandK(browser);
	await shown(browser, field);
	await browser.wait(`document.querySelector("[data-amp-palette-footer]").textContent === "⌘CCopy URL"`);
	await commandK(browser);
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	// ⇧⌘K opens it straight on the message search, a fresh palette: no query, no filter kept from before.
	await commandK(browser, true);
	await shown(browser, field);
	await browser.wait(`document.querySelector(${JSON.stringify(field)}).placeholder === "Search Threads…"`);
	await browser.wait(`document.querySelector(${JSON.stringify(field)}).value === ""`);
	await browser.escape();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	noPageErrors(browser);
});
