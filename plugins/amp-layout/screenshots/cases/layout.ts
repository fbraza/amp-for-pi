// The layout alone in Pi's colours, then beside the Amp look: the sidebar open (the status card, the splitter, a
// group's header, a row and its card under the pointer, the repositories' groups, a folder's new thread, a fold,
// Archive), light, folding (held in its middle), folded, the Projects view, Files opened as a tab (open and folded),
// the phone's drawer. Over the seeded projects and sessions (`kit.ts`'s `seed`).

import { it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, send, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUp, LOADED, midFold, noPageErrors, seed, shot, withLook } from "../kit.ts";

it("takes pictures of the layout", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	// The layout alone, in Pi's own colors and type.
	await pi.page.open("/?app=pi.coding.app");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("alone-dark"));

	await withLook(pi, false);

	await browser.evaluate("history.back()");
	await shown(browser, '[data-transcript-answer="final"]');
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("open-dark"));
	await closeUp(browser, "open-top-dark", 0, 0, 520, 200);

	// The bar keeps no account and no Plugins chip: the rail's foot has the Pi's status (its card naming the person) and
	// the Plugins status.
	await browser.wait(`document.querySelector("[data-account]:not([data-amp-account])") === null`);
	await shown(browser, "[data-amp-plugins]");
	await browser.click("[data-amp-status]");
	await shown(browser, "[data-amp-status-card] [data-amp-account]");
	await pause(400);
	await closeUp(browser, "status-card-dark", 0, 440, 420, 360);
	await browser.click("[data-amp-status]");
	await unhover(browser);
	// The sidebar's edge under the pointer: no line; the card's edge is the grip.
	await hover(browser, "[data-coding-splitter]");
	await pause(300);
	await closeUp(browser, "splitter-hover-dark", 200, 0, 300, 400);
	// Dragged from the card's edge, past the splitter's own pixel, the sidebar narrows.
	const edge = (await browser.box("[data-coding-splitter]")) as { x: number; y: number; height: number };
	const wide = (await browser.box("[data-coding-sidebar]")) as { width: number };
	const at = { x: edge.x + 6, y: edge.y + edge.height / 2 };
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
	await browser.call("Input.dispatchMouseEvent", {
		type: "mousePressed",
		...at,
		button: "left",
		buttons: 1,
		clickCount: 1,
	});
	for (const step of [10, 20, 30, 40])
		await browser.call("Input.dispatchMouseEvent", {
			type: "mouseMoved",
			x: at.x - step,
			y: at.y,
			button: "left",
			buttons: 1,
		});
	await browser.call("Input.dispatchMouseEvent", {
		type: "mouseReleased",
		x: at.x - 40,
		y: at.y,
		button: "left",
		buttons: 1,
		clickCount: 1,
	});
	await browser.wait(
		`document.querySelector("[data-coding-sidebar]").getBoundingClientRect().width < ${wide.width} - 20`,
	);
	await unhover(browser);
	await settle();

	// Under the pointer: a project's header (its new thread, count and chevron), a row (its buttons, then its card).
	const head = '[data-amp-place="project"] [aria-expanded]';
	await hover(browser, head);
	await pause(400);
	await closeUp(browser, "hover-head-dark", 0, 40, 700, 300);
	await hover(browser, '[data-amp-place="project"] [data-amp-row]');
	await pause(200);
	await closeUp(browser, "hover-row-dark", 0, 40, 700, 300);
	await shown(browser, "[data-amp-card]");
	await pause(400);
	await closeUp(browser, "hover-card-dark", 0, 40, 800, 360);
	if (process.env.SHOTS_MEASURE) {
		console.log(
			await browser.evaluate(
				`(() => { const n = document.querySelector("[data-amp-row] [data-coding-row-name]"); const out = []; for (let e = n; e && !e.matches("[data-amp-row]"); e = e.parentElement) { const c = getComputedStyle(e); out.push(e.tagName + "." + e.className + " display=" + c.display + " w=" + Math.round(e.getBoundingClientRect().width) + " flex=" + c.flex + " gtc=" + c.gridTemplateColumns + " js=" + c.justifySelf); } return out.join("\\n"); })()`,
			),
		);
		console.log(
			await browser.evaluate(
				`JSON.stringify([...document.querySelectorAll("[data-amp-row] [data-coding-row-name]")].map((n) => [n.textContent, Math.round(n.getBoundingClientRect().width), Math.round(n.closest("[data-amp-row]").getBoundingClientRect().width)]))`,
			),
		);
	}
	// Every group's header offers a new thread.
	await browser.wait(
		`[...document.querySelectorAll("[data-amp-place]")].every((group) => group.querySelector("[data-amp-new-in]") !== null)`,
	);
	// A git repository's group (Cite's project, the root's folder: `seed`) draws `folder-git`, Agents' the plain folder.
	await shown(browser, '[data-amp-place="project"] [data-amp-place-icon="repository"]');
	await shown(browser, '[data-amp-place="folder"] [data-amp-place-icon="repository"]');
	await shown(browser, '[data-amp-place="project"] [data-amp-place-icon="folder"]');
	await unhover(browser);
	await settle();
	await closeUp(browser, "repository-groups-dark", 0, 40, 520, 460);
	// A folder's new thread: a session made there, working in that folder, opened.
	const folderGroup = '[data-amp-place="folder"]';
	await shown(browser, folderGroup);
	const inFolder = await browser.evaluate(`document.querySelectorAll('${folderGroup} [data-amp-row]').length`);
	await hover(browser, `${folderGroup} [aria-expanded]`);
	await pause(300);
	await browser.click(`${folderGroup} [data-amp-new-in]`);
	await browser.wait(`document.querySelectorAll('${folderGroup} [data-amp-row]').length === ${inFolder} + 1`);
	await browser.wait(`document.querySelector('${folderGroup} [data-amp-row] [data-active]') !== null`);
	await unhover(browser);
	await settle();
	await closeUp(browser, "new-in-folder-dark", 0, 40, 700, 400);
	// A fold, in its middle and at its end, then open again.
	await hover(browser, head);
	await browser.click(head);
	await pause(90);
	await closeUp(browser, "fold-mid-dark", 0, 40, 700, 300);
	await pause(400);
	await closeUp(browser, "fold-end-dark", 0, 40, 700, 300);
	await browser.click(head);
	if (process.env.SHOTS_MEASURE)
		console.log(
			"opening:",
			await browser.evaluate(
				`(() => { const c = document.querySelector('[data-amp-place="project"] [data-amp-collapse]'); const s = getComputedStyle(c); return c.dataset.ampCollapse + " " + s.opacity + " " + s.gridTemplateRows + " " + s.transitionProperty; })()`,
			),
		);
	await unhover(browser);
	await settle();

	// Archive under the pointer: the row leaves its group for Archived.
	const archived = '[data-amp-place="project"] [data-amp-row]';
	const before = await browser.evaluate(`document.querySelectorAll(${JSON.stringify(archived)}).length`);
	await hover(browser, archived);
	await pause(200);
	// As from the keyboard: the button has the focus, which goes on to the next row once the row has left.
	await browser.evaluate(
		`(() => { const button = document.querySelector(${JSON.stringify(`${archived} [data-amp-archive]`)}); button.focus(); button.click(); })()`,
	);
	await browser.wait(`document.querySelectorAll(${JSON.stringify(archived)}).length === ${before} - 1`);
	await browser.wait(`document.activeElement?.matches("[data-coding-row]") === true`);
	await unhover(browser);
	await settle();

	await browser.colorScheme("light");
	await settle();
	await browser.screenshot(shot("open-light"));
	await closeUp(browser, "open-top-light", 0, 0, 520, 200);
	await browser.colorScheme("dark");
	await settle();

	await midFold(browser, "folding-dark");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("folded-dark"));
	await closeUp(browser, "folded-top-dark", 0, 0, 400, 140);

	await browser.click('[data-amp-rail] [aria-label="Projects"]');
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("projects-dark"));

	await browser.click('[data-amp-rail] [aria-label="Threads"]');
	await browser.click("[data-amp-add-tab]");
	await pick(browser, "^Files");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("panes-dark"));
	await browser.click("[data-amp-toggle]");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("panes-folded-dark"));
	await closeUp(browser, "panes-folded-top-dark", 0, 0, 1280, 120);

	// A phone: the rail in the drawer, its tiles in a row at its foot.
	await browser.size({ width: 390, height: 844, phone: true });
	await settle();
	await browser.click("[data-coding-rail-open]");
	await shown(browser, "[data-coding-drawer] [data-amp-rail]");
	await settle();
	await browser.screenshot(shot("phone-drawer-dark"));

	noPageErrors(browser);
});
