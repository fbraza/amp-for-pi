// Projects beside Sessions, over the same sessions: the project tree drawn as the session list draws its groups and
// rows (`rail/project-tree.tsx`): Pinned with its count, each project a group's header (its folder's icon, a
// hairline), each session its machine's icon, its name and its status, Archived at the bottom; a session's right-click
// menu there, with one Pin. Over the seeded projects and sessions (`kit.ts`'s `seed`), one pinned, one archived; dark,
// then light.

import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { pause, pick, rightClick, send, settle, shown } from "../../../../test-kit/actions.ts";
import { sessionIn } from "../../../../test-kit/sessions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, LOADED, noPageErrors, seed, still, withLook } from "../kit.ts";

/** The sidebar, from under the toolbar to below its last group. */
const SIDEBAR = ["[data-amp-sidebar]"] as const;

it("takes pictures of Projects beside Sessions", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	await seed(server);
	const store = await thingsStore(server.host, context);
	const old = await sessionIn(server, { folder: "/tmp", name: "Old checkout experiment" }, context);
	for (;;) {
		try {
			await store.setArchived({ parent: store.pi, workspace: old, archived: true }, context);
			break;
		} catch (error) {
			if (!String((error as Error).message).includes("still being made")) throw error;
			await pause(100);
		}
	}

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, false);
	await browser.evaluate("history.back()");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await browser.click('[data-amp-sidebar] [data-amp-row] [data-coding-row]:not([aria-current="page"])');
	// One pinned.
	await rightClick(browser, '[data-amp-group-kind="project"] [data-amp-row]');
	await pick(browser, "^Pin$");
	await shown(browser, "[data-coding-pinned] [data-amp-row]");
	await settle();
	await still(browser, "projects-sessions-dark", SIDEBAR);

	await browser.click('[data-amp-icon-strip] [aria-label="Projects"]');
	await shown(browser, '[data-amp-sidebar] [data-coding-places] [data-coding-item-of="place"]');
	await browser.evaluate(
		`for (const fold of document.querySelectorAll('[data-coding-places] [data-coding-fold][aria-expanded="false"]')) fold.click()`,
	);
	await settle();
	await still(browser, "projects-tree-dark", SIDEBAR);
	// A session's right-click menu in the tree: one Pin, this plugin's, as on the session list's rows.
	const session = '[data-amp-tree] [data-coding-item-of="session"] [data-coding-row]';
	await rightClick(browser, session);
	await shown(browser, "[data-coding-context-menu]");
	await browser.wait(
		`[...document.querySelectorAll("[data-coding-context-menu] [role=menuitem]")].filter((item) => item.textContent.trim() === "Pin").length === 1`,
	);
	await pause(300);
	await closeUpOf(browser, "projects-tree-menu-dark", ["[data-amp-sidebar]", "[data-coding-context-menu]"]);
	await browser.evaluate(
		`document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
	);
	await browser.wait(`document.querySelector("[data-coding-context-menu]") === null`);
	await browser.colorScheme("light");
	await still(browser, "projects-tree-light", SIDEBAR);
	await browser.click('[data-amp-icon-strip] [aria-label="Sessions"]');
	await still(browser, "projects-sessions-light", SIDEBAR);

	noPageErrors(browser);
});
