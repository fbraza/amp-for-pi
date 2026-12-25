// Pictures of the coding app in Amp's layout, in a test Pi (never yours): alone, then beside the Amp look with both its
// switches on: the sidebar open, folded, the Projects view, two panes open and folded, in dark and light, and the phone's
// drawer. Look at them after a change, and after an update of Pi Roam.
//
//   CHROMIUM_BIN=<chromium> npm run screenshots
//
// The Amp look comes from `AMP_LOOK` (its folder; by default `../amp-look`), copied without its `node_modules`. The
// pictures are written to `shots/`. A test case, so that a selector which stopped matching ends at the timeout,
// naming its wait, with the browser and the server closed.

import { mkdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type PluginName, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, type Browser, type TestServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, send, settle, shown, turnOn, unhover } from "./actions.ts";
import { startTestPi } from "./test-pi.ts";

const LOOK = process.env.AMP_LOOK ?? fileURLToPath(new URL("../../amp-look", import.meta.url));

/** A picture's file: `shots/<name>.png`, or `<name>-<SHOTS_TAG>.png` to keep a run's pictures apart from the last. */
const shot = (name: string): string => {
	const tag = process.env.SHOTS_TAG;
	return fileURLToPath(new URL(`../shots/${tag ? `${name}-${tag}` : name}.png`, import.meta.url));
};

/** A close-up: the part of the page at `x`, `y`, `width` by `height`, at twice its size. */
async function closeUp(browser: Browser, name: string, x: number, y: number, width: number, height: number) {
	const { data } = (await browser.call("Page.captureScreenshot", {
		format: "png",
		clip: { x, y, width, height, scale: 2 },
	})) as { readonly data: string };
	await writeFile(shot(name), Buffer.from(data, "base64"));
}

/**
 * Two projects with sessions in them, beside the one the pictures start at the root: what the list groups by place.
 * Made in the store directly, as the test's maker: their sessions have no worker, and show as idle.
 */
async function seed(server: TestServer): Promise<void> {
	const store = await thingsStore(server.host, context);
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	const make = (kind: string, workspace: WorkspaceId, name: string, input: Record<string, string> = {}) =>
		store.makeWorkspace({ kind: kind as typeof Project.name, workspace, name, input, by }, context);
	const folder = async (name: string) => {
		const path = join(await realpath(tmpdir()), "amp-layout-shots", name);
		await mkdir(path, { recursive: true });
		return path;
	};
	const agents = await make(Project.name, store.pi, "Agents", { folder: await folder("AGENTS_STUFF") });
	await make(SessionWorkspace.name, agents, "Laptop shutdown");
	const cite = await make(Project.name, store.pi, "Cite", { folder: await folder("pi-cite") });
	await make(SessionWorkspace.name, cite, "CLI nested threads");
	await make(SessionWorkspace.name, cite, "Citation styles");
	// A session at the root working in a folder of this device: a folder's group.
	const places = await store.placesIn(store.pi, context);
	const device = places.find((place) => place.kind === ThisDevice.name);
	if (device === undefined) throw new Error(`no ${ThisDevice.name} among ${places.map((place) => place.kind)}`);
	await make(SessionWorkspace.name, store.pi, "Look tweaks", {
		location: { kind: "folder", location: { machine: device.thing, folder: await folder("amp-look") } },
	} as unknown as Record<string, string>);
}

it("takes pictures of the layout", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi([LOOK]);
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

	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);

	await browser.evaluate("history.back()");
	await shown(browser, '[data-transcript-answer="final"]');
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("open-dark"));
	await closeUp(browser, "open-top-dark", 0, 0, 520, 200);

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

	await browser.click("[data-amp-toggle]");
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("folded-dark"));
	await closeUp(browser, "folded-top-dark", 0, 0, 400, 140);

	await browser.click('[data-amp-rail] [aria-label="Projects"]');
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("projects-dark"));

	await browser.click('[data-amp-rail] [aria-label="Threads"]');
	await browser.click("[data-coding-add]");
	await pick(browser, "^Files$");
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

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});
