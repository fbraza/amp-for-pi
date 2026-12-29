// The layout in the Radius shell's frame (its titlebar area and controls drawn in, the frame's `row` form): the start
// screen folded, then a session open, folding, folded (no screen named, the toggle in place, the tabs on its row, the
// Activity page below it), opening.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, shown } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { foldedStart, hostedFold, LOADED, noPageErrors, seed, withLook } from "../kit.ts";

/**
 * The Radius shell's titlebar area and its own controls (Radius home, the Pi switcher, home) drawn over the page's
 * top-start, as the shell frames a Pi on a desktop: the host bridge's values set on the root by hand (the shell asks
 * for no separate bar, so the frame keeps its `row` form), for the pictures alone.
 */
const SHELL_CONTROLS = `(() => {
	const root = document.documentElement.style;
	root.setProperty("--titlebar-area-x", "240px");
	root.setProperty("--titlebar-area-y", "0px");
	root.setProperty("--titlebar-area-width", "calc(100vw - 240px)");
	root.setProperty("--titlebar-area-height", "44px");
	const shown = document.createElement("div");
	shown.setAttribute("data-shell-controls", "");
	shown.style.cssText = "position:fixed;z-index:9999;top:0;left:0;width:240px;height:44px;display:flex;align-items:center;gap:8px;padding-left:6px;box-sizing:border-box;pointer-events:none;font:13px system-ui;color:#ccc";
	shown.innerHTML = '<span style="display:inline-block;width:32px;height:32px;flex:none;border-radius:8px;background:#e66;color:#fff;text-align:center;line-height:32px;font-weight:700">R</span><span>● 13-0892-PO… ⌄</span><span style="margin-left:auto;margin-right:12px">⌂</span>';
	document.body.append(shown);
})()`;

it("takes pictures of the layout in the Radius shell's frame", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	// The frame shares the row, as in the shell.
	await browser.wait(`document.querySelector('[data-frame][data-bar="row"]') !== null`);
	await browser.evaluate(SHELL_CONTROLS);
	// The start screen folded: the shell's controls on the frame's tone, not on the panel.
	await foldedStart(browser, "radius");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// Open, folding, folded (the toggle where it was, below the shell's controls, the tabs down to its row), opening.
	await hostedFold(browser, "radius");
	// Open, the icon strip's first tile starts below the shell's row.
	await browser.wait(
		`document.querySelector('[data-amp-icon-strip] [aria-label="Sessions"]').getBoundingClientRect().top >= 44`,
	);

	noPageErrors(browser);
});
