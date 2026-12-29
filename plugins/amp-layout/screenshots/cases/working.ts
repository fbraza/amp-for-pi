// A working session's row: its icon pulsing (held at both ends of Amp's pulse, then with reduced motion, the fade
// alone), the session's tab pulsing with it, no word in its status, and the pulse gone the moment the work ends. The
// script's second turn keeps the agent at work.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, LOADED, noPageErrors, seed, withLook } from "../kit.ts";

it("takes pictures of a working session", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// The script's second turn runs a command that keeps the agent at work for a while.
	await send(browser, "Now run the checks.");
	const lead = "[data-amp-row] [data-working]";
	await shown(browser, lead);
	// No word in the status: a screen reader's alone.
	await browser.wait(
		`document.querySelector("[data-amp-row]:has([data-working])").textContent.includes("Working") === false`,
	);
	await browser.wait(
		`getComputedStyle(document.querySelector(${JSON.stringify(lead)})).animationName.endsWith("running-icon-pulse")`,
	);
	// The session's tab pulses with its row.
	await shown(browser, '[data-amp-tab="session"] [data-working]');
	await unhover(browser);
	// Amp's pulse held at its two ends: the icon whole, then faded and shrunk.
	const at = (ms: number) =>
		browser.evaluate(
			`document.getAnimations().filter((a) => a.animationName?.endsWith("running-icon-pulse")).forEach((a) => { a.pause(); a.currentTime = ${ms}; })`,
		);
	await at(0);
	await closeUpOf(browser, "working-row-dark", ["[data-amp-row]:has([data-working])"]);
	await at(1000);
	await closeUpOf(browser, "working-row-mid-dark", ["[data-amp-row]:has([data-working])"]);
	await closeUpOf(browser, "working-tab-mid-dark", ['[data-amp-tab="session"]']);
	// Reduced motion: the fade alone.
	await browser.call("Emulation.setEmulatedMedia", {
		features: [
			{ name: "prefers-reduced-motion", value: "reduce" },
			{ name: "prefers-color-scheme", value: "dark" },
		],
	});
	await browser.wait(
		`getComputedStyle(document.querySelector(${JSON.stringify(lead)})).animationName.endsWith("reduced-running-icon-pulse")`,
	);
	await browser.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
	// The pulse stops the moment the work ends.
	await browser.wait(`document.querySelector(${JSON.stringify(lead)}) === null`);
	await browser.wait(`document.querySelector('[data-amp-tab="session"] [data-working]') === null`);
	await settle();
	await closeUpOf(browser, "worked-row-dark", ["[data-amp-row]:has([data-active])"]);

	noPageErrors(browser);
});
