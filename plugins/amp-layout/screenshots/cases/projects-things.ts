// Projects in the macOS app's window with Pi's things switch at all of them ("Sessions and all things", as the app's
// own page storage may hold it while a browser's doesn't): no group of the root's things ("Global") below the
// projects (`rail/root-things.ts`), each project's and session's things still listed once opened.

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { pick, settle, shown } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { HOST_STUB, LOADED, NATIVE_CONTROLS, noPageErrors, seed, still, withLook } from "../kit.ts";

/** The project tree's root level, as the coding app marks it. */
const ROOT_LEVEL = `document.querySelector("[data-amp-sidebar] [data-coding-places] > [data-coding-level]")`;

it(
	"takes pictures of Projects with all things shown, in the macOS app's window",
	{ skip: BROWSER_SKIP },
	async (test) => {
		const pi = await startTestPi({ ...LOADED, folders: { "plugins/host-stub": HOST_STUB } });
		test.after(() => pi.close());
		const { browser } = pi.page;
		await seed(pi.page.server);

		await pi.page.open("/?app=pi.coding.app");
		await withLook(pi, true);
		await shown(browser, "[data-amp-icon-strip-more]");
		await browser.evaluate(NATIVE_CONTROLS);
		await browser.click("[data-amp-icon-strip-more]");
		await pick(browser, "^Sessions and all things$");
		await browser.click('[data-amp-icon-strip] [aria-label="Projects"]');
		await shown(browser, '[data-amp-sidebar] [data-coding-places] [data-coding-item-of="place"]');
		// The root's things load with the tree: given their time, none are listed, nor their label.
		await settle();
		await browser.wait(`${ROOT_LEVEL}.querySelector(":scope > [role='group']") === null`);
		await browser.wait(`document.querySelector("[data-amp-sidebar] [data-coding-things-label]") === null`);
		await still(browser, "projects-all-things-dark");

		// A project's things and a session's, opened, as before.
		await browser.evaluate(
			`for (const fold of document.querySelectorAll("[data-coding-places] [data-coding-fold]")) fold.click()`,
		);
		await shown(browser, '[data-amp-sidebar] [data-coding-level] [data-coding-things-fold="above"]');
		await shown(browser, "[data-amp-sidebar] [data-coding-empty-note]");
		await browser.wait(`document.querySelector("[data-amp-sidebar] [data-coding-things-label]") === null`);
		await still(browser, "projects-all-things-open-dark");

		noPageErrors(browser);
	},
);
