// Amp's tabs over a session in the Files pictures' folder: the thread's tab (its machine's icon, its name), the "+"'s
// tip and menu (its keys in caps, Open on an open entry, New Terminal), Files, a terminal and a file in one strip, the
// thread's ⋯, folded, dark.

import { it } from "node:test";
import { BROWSER_SKIP, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUp, closeUpOf, filesFolder, LOADED, noPageErrors, sessionAt, shot, withLook } from "../kit.ts";

it("takes pictures of the tabs", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	const folder = await filesFolder();
	const { piRoot, session } = await sessionAt(pi, folder, "Laptop shutdown and the sleep timer");
	await withLook(pi, false);
	await browser.colorScheme("light");
	await pi.page.open(targetPath([piRoot, session], { kind: "workspace", workspace: session }));
	const thread = '[data-amp-tab="thread"]';
	await shown(browser, `${thread} [data-amp-machine]`);
	await browser.wait(
		`document.querySelector('${thread} [data-pane-title]').textContent.startsWith("Laptop shutdown")`,
	);
	await unhover(browser);
	await settle();
	await closeUp(browser, "tabs-thread-light", 0, 0, 900, 160);
	// The "+": its tip, then its menu, every row's keys in caps.
	await hover(browser, "[data-amp-add-tab]");
	await pause(700);
	await closeUp(browser, "tabs-add-tip-light", 0, 0, 900, 160);
	await browser.click("[data-amp-add-tab]");
	await shown(browser, "[data-amp-add-menu] [data-amp-command-keys]");
	await pause(300);
	await closeUpOf(browser, "tabs-menu-light", ["[data-pane-tabs]", "[data-amp-add-menu]"]);
	await pick(browser, "^Files");
	await shown(browser, "[data-pane-tab][data-active] [data-pane-close]");
	await shown(browser, "[data-amp-files]");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("tabs-files-light"));
	// Files open: its row says so; then the terminal.
	await browser.click("[data-amp-add-tab]");
	await shown(browser, "[data-amp-add-menu] [data-amp-add-open]");
	await pause(300);
	await closeUpOf(browser, "tabs-menu-open-light", ["[data-pane-tabs]", "[data-amp-add-menu]"]);
	await pick(browser, "^Terminal");
	await browser.wait(`document.querySelectorAll("[data-pane-tab]").length === 3`);
	// Files stays mounted, hidden, while the terminal shows.
	await browser.wait(`document.querySelector("[data-pane-kept] [data-amp-files]") !== null`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("tabs-terminal-light"));
	await browser.click("[data-amp-add-tab]");
	await pick(browser, "^New Terminal$");
	// The new terminal made and shown: its id in the address.
	await browser.wait(`/pi\\.terminals\\.pane\\/./.test(location.pathname)`);
	await browser.wait(`document.querySelectorAll("[data-pane-tab]").length === 3`);
	// A file from the Files view: a pending tab, in italics.
	await browser.click('[data-pane-tab]:nth-child(2) [role="tab"]');
	await browser.wait(`document.querySelector("[data-pane-tab][data-active]")?.textContent.includes("Files") === true`);
	await browser.click('[data-amp-root][data-amp-files-name="amp-for-pi"]');
	await shown(browser, '[data-amp-files-name="README.md"]:not([data-amp-root])');
	await browser.click('[data-amp-files-name="README.md"]:not([data-amp-root])');
	await browser.wait(`document.querySelectorAll("[data-pane-tab]").length === 4`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("tabs-file-light"));
	await closeUp(browser, "tabs-strip-light", 0, 0, 1000, 120);
	// The thread's ⋯: the session's actions, the sidebar row menu's Snooze…, Settle and Pin among them.
	await browser.click(`${thread} [data-amp-thread-menu]`);
	await shown(browser, '[data-amp-thread-item="pi.sessions.rename"]');
	for (const filing of ["snooze", "settle", "pin"])
		await shown(browser, `[data-amp-thread-item="fbraza.amplayout.${filing}"]`);
	await pause(300);
	await closeUpOf(browser, "tabs-thread-menu-light", ["[data-pane-tabs]", "[data-amp-thread-menu-popup]"]);
	await browser.evaluate(
		`document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
	);
	await unhover(browser);
	// Folded, then dark.
	await browser.click("[data-amp-toggle]");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("tabs-folded-light"));
	await browser.click("[data-amp-toggle]");
	await browser.colorScheme("dark");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("tabs-file-dark"));
	await browser.click("[data-amp-add-tab]");
	await shown(browser, "[data-amp-add-menu] [data-amp-add-open]");
	await pause(300);
	await closeUpOf(browser, "tabs-menu-open-dark", ["[data-pane-tabs]", "[data-amp-add-menu]"]);

	noPageErrors(browser);
});
