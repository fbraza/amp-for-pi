// Amp's tabs over a session in the Files pictures' folder: the session's tab (its machine's icon, its name), the "+"'s
// tip and menu (its keys in caps, Open on an open entry, New terminal), Files, a terminal and a file in one tab strip, the
// session tab's ⋯, its Copy ID and the session row's right-click menu's (the session's id on the clipboard), folded,
// dark.

import assert from "node:assert/strict";
import { it } from "node:test";
import { BROWSER_SKIP, type Browser, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, rightClick, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUp, closeUpOf, filesFolder, LOADED, noPageErrors, sessionAt, still, withLook } from "../kit.ts";

/**
 * Runs `press`, the clipboard emptied first, and waits for `text` on it (`wait` takes no promise: read here). A full
 * page's context may write the clipboard but not read it: granted here, as a page test's is.
 */
async function copiedBy(browser: Browser, text: string, press: () => Promise<void>): Promise<void> {
	await browser.callBrowser("Browser.grantPermissions", {
		origin: await browser.evaluate<string>("location.origin"),
		permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
		browserContextId: browser.context,
	});
	await browser.evaluate(`navigator.clipboard.writeText("")`);
	await press();
	let copied = "";
	for (let tries = 0; tries < 50 && copied !== text; tries += 1) {
		if (tries > 0) await pause(100);
		copied = await browser.evaluate<string>("navigator.clipboard.readText()");
	}
	assert.equal(copied, text, "the session's id on the clipboard");
}

it("takes pictures of the tabs", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	const folder = await filesFolder();
	const { piRoot, session } = await sessionAt(pi, folder, "Laptop shutdown and the sleep timer");
	await withLook(pi, false);
	await browser.colorScheme("light");
	await pi.page.open(targetPath([piRoot, session], { kind: "workspace", workspace: session }));
	const sessionTab = '[data-amp-tab="session"]';
	await shown(browser, `${sessionTab} [data-amp-machine]`);
	await browser.wait(
		`document.querySelector('${sessionTab} [data-pane-title]').textContent.startsWith("Laptop shutdown")`,
	);
	await still(browser, "tabs-session-light", [0, 0, 900, 160]);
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
	await still(browser, "tabs-files-light");
	// Files open: its row says so; then the terminal.
	await browser.click("[data-amp-add-tab]");
	await shown(browser, "[data-amp-add-menu] [data-amp-add-open]");
	await pause(300);
	await closeUpOf(browser, "tabs-menu-open-light", ["[data-pane-tabs]", "[data-amp-add-menu]"]);
	await pick(browser, "^Terminal");
	await browser.wait(`document.querySelectorAll("[data-pane-tab]").length === 3`);
	// Files stays mounted, hidden, while the terminal shows.
	await browser.wait(`document.querySelector("[data-pane-kept] [data-amp-files]") !== null`);
	await still(browser, "tabs-terminal-light");
	await browser.click("[data-amp-add-tab]");
	await pick(browser, "^New terminal$");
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
	await still(browser, "tabs-file-light");
	await closeUp(browser, "tabs-strip-light", 0, 0, 1000, 120);
	// The session tab's ⋯: the session's actions, the sidebar row menu's Copy ID, Snooze… and Pin among them.
	await browser.click(`${sessionTab} [data-amp-session-menu]`);
	await shown(browser, '[data-amp-session-item="pi.sessions.rename"]');
	for (const filing of ["copy-id", "snooze", "pin"])
		await shown(browser, `[data-amp-session-item="fbraza.amplayout.${filing}"]`);
	await pause(300);
	await closeUpOf(browser, "tabs-session-menu-light", ["[data-pane-tabs]", "[data-amp-session-menu-popup]"]);
	// Copy ID: the session's id on the clipboard, the menu closed.
	await copiedBy(browser, session, () => browser.click('[data-amp-session-item="fbraza.amplayout.copy-id"]'));
	await browser.wait(`document.querySelector("[data-amp-session-menu-popup]") === null`);
	// The session's row's right-click menu: Copy ID after Share…, its icon at its neighbours' size.
	const row = `[data-amp-row="${session}"]`;
	await rightClick(browser, row);
	await shown(browser, '[data-coding-context-menu] [data-coding-action="fbraza.amplayout.copy-id"]');
	await pause(300);
	await closeUpOf(browser, "tabs-row-menu-light", [row, "[data-coding-context-menu]"]);
	await copiedBy(browser, session, () => pick(browser, "^Copy ID$"));
	await browser.wait(`document.querySelector("[data-coding-context-menu]") === null`);
	await unhover(browser);
	// Folded, then dark.
	await browser.click("[data-amp-toggle]");
	await still(browser, "tabs-folded-light");
	await browser.click("[data-amp-toggle]");
	await browser.colorScheme("dark");
	await still(browser, "tabs-file-dark");
	await browser.click("[data-amp-add-tab]");
	await shown(browser, "[data-amp-add-menu] [data-amp-add-open]");
	await pause(300);
	await closeUpOf(browser, "tabs-menu-open-dark", ["[data-pane-tabs]", "[data-amp-add-menu]"]);

	noPageErrors(browser);
});
