// The layout in the macOS app's window (the host stub asks for a separate bar; its controls drawn in): open, folding,
// folded (the toggle in place, the tabs on its row, the Inbox below it), opening, full screen with the bar away.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import {
	closeUp,
	foldedInbox,
	HOST_STUB,
	LOADED,
	midFold,
	noPageErrors,
	seed,
	shot,
	TABS_ON_TOGGLE_ROW,
	TOGGLE_BOX,
	withLook,
} from "../kit.ts";

/** The macOS app's own controls, drawn over the page where the host stub says they are, for the pictures alone. */
const NATIVE_CONTROLS = `(() => {
	const shown = document.createElement("div");
	shown.setAttribute("data-native-controls", "");
	shown.style.cssText = "position:fixed;z-index:9999;top:0;left:0;width:236px;height:44px;display:flex;align-items:center;gap:8px;padding-left:14px;box-sizing:border-box;pointer-events:none;font:13px system-ui;color:#999";
	shown.innerHTML = '<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#ff5f57"></span><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#febc2e"></span><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#28c840"></span><span style="margin-left:10px">‹ ›</span><span style="margin-left:8px;border:1px solid #555;border-radius:12px;padding:2px 8px">π ● default ⌄</span>';
	document.body.append(shown);
})()`;

it("takes pictures of the layout in the macOS app's window", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi({ ...LOADED, folders: { "plugins/host-stub": HOST_STUB } });
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// The frame's desktop form, as in the app, and no bar of its own drawn.
	await browser.wait(`document.querySelector("[data-frame]:not([data-bar])") !== null`);
	await browser.wait(`document.querySelector("[data-title-bar]") === null`);
	await browser.evaluate(NATIVE_CONTROLS);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("mac-window-dark"));
	await closeUp(browser, "mac-window-top-dark", 0, 0, 640, 160);
	const open = await browser.evaluate(TOGGLE_BOX);

	// Folded, the toggle stays where it is, below the controls, and the tabs come down to its row.
	await midFold(browser, "mac-window-folding-dark");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("mac-window-folded-dark"));
	await closeUp(browser, "mac-window-folded-top-dark", 0, 0, 640, 160);
	await browser.wait(`${TOGGLE_BOX} === ${JSON.stringify(open)}`);
	await browser.wait(TABS_ON_TOGGLE_ROW);
	await foldedInbox(browser, "mac-window-folded-inbox-dark");
	await midFold(browser, "mac-window-opening-dark");
	await unhover(browser);
	await settle();

	// Full screen with the bar away: the host reports no titlebar area, and its controls are gone.
	await browser.evaluate(
		`(() => { const root = document.documentElement.style; for (const [name, value] of [["x", "0px"], ["width", "100vw"], ["height", "0px"]]) root.setProperty("--titlebar-area-" + name, value); document.querySelector("[data-native-controls]").remove(); })()`,
	);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("mac-fullscreen-dark"));
	await closeUp(browser, "mac-fullscreen-top-dark", 0, 0, 640, 160);

	noPageErrors(browser);
});
