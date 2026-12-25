// The layout in the Radius shell's frame (its titlebar area and controls drawn in, the frame's `row` form): open,
// folding, folded (no screen named, the toggle in place, the tabs on its row, the Inbox below it), opening.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import {
	closeUp,
	foldedInbox,
	LOADED,
	midFold,
	noPageErrors,
	seed,
	shot,
	TABS_ON_TOGGLE_ROW,
	TOGGLE_BOX,
	withLook,
} from "../kit.ts";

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
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// The frame shares the row, as in the shell.
	await browser.wait(`document.querySelector('[data-frame][data-bar="row"]') !== null`);
	await browser.evaluate(SHELL_CONTROLS);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("radius-dark"));
	await closeUp(browser, "radius-top-dark", 0, 0, 640, 160);
	const open = await browser.evaluate(TOGGLE_BOX);

	await midFold(browser, "radius-folding-dark");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("radius-folded-dark"));
	await closeUp(browser, "radius-folded-top-dark", 0, 0, 640, 160);
	// Folded, the toggle stays below the shell's controls, and the tabs come down to its row, the first after it. The
	// row names no screen: the rail stays in view (`title-bar.tsx`).
	await browser.wait(`document.querySelector("[data-title-bar-title]") === null`);
	await browser.wait(`${TOGGLE_BOX} === ${JSON.stringify(open)}`);
	await browser.wait(TABS_ON_TOGGLE_ROW);
	await foldedInbox(browser, "radius-folded-inbox-dark");
	await midFold(browser, "radius-opening-dark");
	await settle();
	// Open, the rail's first tile starts below the shell's row.
	await browser.wait(
		`document.querySelector('[data-amp-rail] [aria-label="Threads"]').getBoundingClientRect().top >= 44`,
	);

	noPageErrors(browser);
});
