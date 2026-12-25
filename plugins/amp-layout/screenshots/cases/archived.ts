// The Threads list's Archived group beside the Amp look: a row under the pointer (Restore and Delete in its time's
// place), the same from the keyboard, Delete's question in place, the right click's menu (dark and light), and Restore
// and rename…'s sheet. Over the seeded projects and sessions (`kit.ts`'s `seed`) and three sessions archived, one in a
// project.

import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, type Browser, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { sessionIn } from "../../../../test-kit/sessions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, LOADED, noPageErrors, seed, withLook } from "../kit.ts";

const ROW = "[data-amp-archived]";
const nth = (n: number) => `${ROW}:nth-child(${n})`;

/** A right click on the middle of `selector`'s first match, as a person's. */
async function rightClick(browser: Browser, selector: string): Promise<void> {
	const box = (await browser.evaluate(
		`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 3, y: r.top + r.height / 2 }; })()`,
	)) as { readonly x: number; readonly y: number };
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...box });
	for (const type of ["mousePressed", "mouseReleased"])
		await browser.call("Input.dispatchMouseEvent", { type, ...box, button: "right", buttons: 2, clickCount: 1 });
}

/** Escape, as the keyboard sends it. */
async function pressEscape(browser: Browser): Promise<void> {
	const key = { key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 } as const;
	await browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...key });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

it("takes pictures of the archived rows' actions", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	await seed(server);
	const store = await thingsStore(server.host, context);
	// A session just made is refused ("still being made") until its make is done: asked again a moment later.
	const archive = async (parent: WorkspaceId, workspace: WorkspaceId) => {
		for (;;) {
			try {
				return await store.setArchived({ parent, workspace, archived: true }, context);
			} catch (error) {
				if (!String((error as Error).message).includes("still being made")) throw error;
				await pause(100);
			}
		}
	};
	const folder = "/tmp";
	for (const name of ["Old checkout experiment", "Release notes draft"])
		await archive(store.pi, await sessionIn(server, { folder, name }, context));
	const [agents] = (await store.children(store.pi, context)).filter((row) => row.name === "Agents");
	if (agents !== undefined) {
		const [first] = await store.children(agents.workspace, context);
		if (first !== undefined) await archive(agents.workspace, first.workspace);
	}

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await shown(browser, "[data-coding-archive-fold]");
	await browser.click("[data-coding-archive-fold]");
	await browser.wait(`document.querySelectorAll(${JSON.stringify(`${ROW} [data-amp-archived-open]`)}).length === 3`);
	await unhover(browser);
	await settle();
	const group = '[data-amp-group="archived"]';

	// Under the pointer: Restore and Delete in the time's place.
	await hover(browser, `${nth(1)} [data-amp-archived-line]`);
	await pause(300);
	await closeUpOf(browser, "archived-hover-dark", [group]);
	// Restore's tip.
	await hover(browser, `${nth(1)} [data-amp-archived-restore]`);
	await shown(browser, "[data-amp-tip]");
	await pause(300);
	await closeUpOf(browser, "archived-tip-dark", [group, "[data-amp-tip]"]);
	await unhover(browser);
	await pause(300);

	// From the keyboard: the line, then Tab to Restore.
	await browser.evaluate(`document.querySelector(${JSON.stringify(`${nth(2)} [data-amp-archived-open]`)}).focus()`);
	const tab = { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 } as const;
	await browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...tab });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...tab });
	await browser.wait(`document.activeElement?.matches("[data-amp-archived-restore]") === true`);
	await pause(300);
	await closeUpOf(browser, "archived-focus-dark", [group]);
	await browser.evaluate("document.activeElement.blur()");

	// Delete asks first, beside its button.
	await hover(browser, `${nth(1)} [data-amp-archived-line]`);
	await pause(200);
	await browser.click(`${nth(1)} [data-amp-archived-delete]`);
	await shown(browser, "[data-amp-archived-confirm]");
	await pause(400);
	await closeUpOf(browser, "archived-confirm-dark", [group, "[data-amp-archived-confirm]"]);
	await pressEscape(browser);
	await browser.wait(`document.querySelector("[data-amp-archived-confirm]") === null`);
	await unhover(browser);
	await pause(300);

	// The right click's menu.
	await rightClick(browser, `${nth(2)} [data-amp-archived-line]`);
	await shown(browser, "[data-amp-archived-menu]");
	await pause(400);
	await closeUpOf(browser, "archived-menu-dark", [group, "[data-amp-archived-menu]"]);
	await pressEscape(browser);
	await browser.wait(`document.querySelector("[data-amp-archived-menu]") === null`);

	await browser.colorScheme("light");
	await unhover(browser);
	await settle();
	await hover(browser, `${nth(1)} [data-amp-archived-line]`);
	await pause(300);
	await closeUpOf(browser, "archived-hover-light", [group]);
	await rightClick(browser, `${nth(2)} [data-amp-archived-line]`);
	await shown(browser, "[data-amp-archived-menu]");
	await pause(400);
	await closeUpOf(browser, "archived-menu-light", [group, "[data-amp-archived-menu]"]);
	await pressEscape(browser);
	await browser.wait(`document.querySelector("[data-amp-archived-menu]") === null`);
	await browser.colorScheme("dark");
	await unhover(browser);
	await settle();

	// Restore and rename…: the name asked first, the session still archived meanwhile.
	await rightClick(browser, `${nth(2)} [data-amp-archived-line]`);
	await shown(browser, "[data-amp-archived-menu]");
	await pick(browser, "^Restore and rename");
	await shown(browser, "[data-amp-archived-rename] input");
	await pause(500);
	await closeUpOf(browser, "archived-rename-dark", ["[data-amp-archived-rename]"]);
	await pressEscape(browser);
	await browser.wait(`document.querySelector("[data-amp-archived-rename]") === null`);
	await browser.wait(`document.querySelectorAll(${JSON.stringify(ROW)}).length === 3`);

	noPageErrors(browser);
});
