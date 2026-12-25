// The layout in the macOS app's window (the host stub asks for a separate bar; its controls drawn in): the start screen
// folded, then a session open, folding, folded (the toggle in place, the tabs on its row, the Activity page below it),
// opening, full screen with the bar away.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { send, shown } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import {
	closeUp,
	foldedStart,
	HOST_STUB,
	hostedFold,
	LOADED,
	NATIVE_CONTROLS,
	noPageErrors,
	seed,
	still,
	withLook,
} from "../kit.ts";

it("takes pictures of the layout in the macOS app's window", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi({ ...LOADED, folders: { "plugins/host-stub": HOST_STUB } });
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	// The frame's desktop form, as in the app, and no bar of its own drawn.
	await browser.wait(`document.querySelector("[data-frame]:not([data-bar])") !== null`);
	await browser.wait(`document.querySelector("[data-title-bar]") === null`);
	await browser.evaluate(NATIVE_CONTROLS);
	// The start screen folded: the controls on the frame's tone, not on the panel.
	await foldedStart(browser, "mac-window");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// Open, folding, folded (the toggle where it was, below the controls, the tabs down to its row), opening.
	await hostedFold(browser, "mac-window");

	// Full screen with the bar away: the host reports no titlebar area, and its controls are gone.
	await browser.evaluate(
		`(() => { const root = document.documentElement.style; for (const [name, value] of [["x", "0px"], ["width", "100vw"], ["height", "0px"]]) root.setProperty("--titlebar-area-" + name, value); document.querySelector("[data-native-controls]").remove(); })()`,
	);
	await still(browser, "mac-fullscreen-dark");
	await closeUp(browser, "mac-fullscreen-top-dark", 0, 0, 640, 160);

	noPageErrors(browser);
});
