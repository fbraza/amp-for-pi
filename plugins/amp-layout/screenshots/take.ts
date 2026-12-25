// Pictures of the coding app in Amp's layout, in a test Pi (never yours): alone, then beside the Amp look with both its
// switches on: the sidebar open, folding (held in the middle of its motion), folded, the Projects view, Files opened as a
// tab (open and folded), in dark and light, and the phone's drawer; a working thread's row, its icon pulsing; Amp's Files tab over
// git repositories; the search palette (empty, typing, each filter, dark, ⌘K); then in the macOS app's window and in the
// Radius shell's frame, each with the host's controls drawn in, open, folding, folded and opening; Amp's tabs: the
// thread's, Files, a terminal and a file in one strip, the "+" menu with an open entry and New Terminal, the thread's ⋯.
// Look at them after a change, and after an update of Pi Roam.
//
//   CHROMIUM_BIN=<chromium> npm run screenshots:amp-layout
//
// The test Pi loads copies of this plugin and the Amp look (`test-kit/test-pi.ts`), with the usage contract the picker
// imports and the pictures' preview over the shipped one (`preview.pictures.ts`). The pictures are written to `shots/`. A test case, so that a selector which stopped matching ends at the timeout,
// naming its wait, with the browser and the server closed.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type PluginName, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	type Browser,
	type TestServer,
	targetPath,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, send, settle, shown, turnOn, unhover } from "../../../test-kit/actions.ts";
import { startTestPi, type TestPiOptions } from "../../../test-kit/test-pi.ts";
import { FOLD_EASING } from "../rail/fold-geometry.ts";

/** What every picture's Pi loads: the layout and the look, the picker's usage contract, the pictures' preview. */
const LOADED: TestPiOptions = {
	plugins: ["plugins/amp-layout", "plugins/amp-look"],
	alongside: ["plugins/model-usage"],
	overlays: {
		"plugins/amp-layout/picker/preview.ts": readFileSync(new URL("./preview.pictures.ts", import.meta.url), "utf8"),
	},
};

/** The macOS app's page, stood in for (`host-stub/`). */
const HOST_STUB = fileURLToPath(new URL("./host-stub", import.meta.url));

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
	// A case taking close-ups alone may be the first to write in the folder.
	await mkdir(new URL("../shots/", import.meta.url), { recursive: true });
	await writeFile(shot(name), Buffer.from(data, "base64"));
}

/**
 * Presses the sidebar's toggle and takes a picture 40 ms into the fold's motion (of Amp's 300: its card had gone 40% of
 * its way then), every motion of the fold held there for the picture, then let go.
 */
async function midFold(browser: Browser, name: string, clip?: readonly [number, number, number, number]) {
	const folding = `document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().easing === ${JSON.stringify(FOLD_EASING)})`;
	await browser.click("[data-amp-toggle]");
	// The fold starts its motion as the frame after the press is drawn.
	await browser.wait(`${folding}.length > 0`);
	await browser.evaluate(
		`(() => { window.ampHeld = ${folding}; for (const a of window.ampHeld) { a.pause(); a.currentTime = 40; } })()`,
	);
	if (clip === undefined) await browser.screenshot(shot(name));
	else await closeUp(browser, name, ...clip);
	await browser.evaluate("for (const a of window.ampHeld) a.play()");
}

/** The toggle's box, rounded: the same open and folded, as it never moves. */
const TOGGLE_BOX = `(() => { const r = document.querySelector("[data-amp-toggle]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(" "); })()`;

/** Folded under a host's controls: the tabs run on the toggle's row, the first after the toggle. */
const TABS_ON_TOGGLE_ROW = `(() => { const toggle = document.querySelector("[data-amp-toggle]").getBoundingClientRect(); const tabs = [...document.querySelectorAll("[data-pane-tab]")].map((tab) => tab.getBoundingClientRect()); return tabs.length > 0 && tabs.every((tab) => tab.left >= toggle.right && Math.abs((tab.top + tab.bottom) / 2 - (toggle.top + toggle.bottom) / 2) <= 3); })()`;

/**
 * Folded, a screen with no tabs (the Inbox, from Activity) starts below the toggle's row: a picture of the window's top,
 * then back to the session.
 */
async function foldedInbox(browser: Browser, name: string) {
	await browser.click("[data-coding-inbox-entry]");
	await browser.wait(`document.querySelector("[data-coding-app] > main [data-pane-tabs]") === null`);
	await unhover(browser);
	await settle();
	await closeUp(browser, name, 0, 0, 640, 200);
	await browser.wait(
		`document.querySelector("[data-coding-app] > main [data-coding-title-row]").getBoundingClientRect().bottom >= document.querySelector("[data-amp-toggle]").getBoundingClientRect().bottom`,
	);
	await browser.click("[data-coding-inbox-entry]");
	await shown(browser, "[data-coding-app] > main [data-pane-tabs]");
	await unhover(browser);
	await settle();
}

/**
 * Two projects with sessions in them, beside the one the pictures start at the root: what the list groups by place.
 * Made in the store directly, as the test's maker: their sessions have no worker, and show as idle. Cite's folder and
 * the root's folder group are git repositories (a `.git` folder), so their headers show `folder-git`; Agents' is not.
 */
async function seed(server: TestServer): Promise<void> {
	const store = await thingsStore(server.host, context);
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	const make = (kind: string, workspace: WorkspaceId, name: string, input: Record<string, string> = {}) =>
		store.makeWorkspace({ kind: kind as typeof Project.name, workspace, name, input, by }, context);
	const folder = async (name: string, repository = false) => {
		const path = join(await realpath(tmpdir()), "amp-layout-shots", name);
		await mkdir(repository ? join(path, ".git") : path, { recursive: true });
		return path;
	};
	const agents = await make(Project.name, store.pi, "Agents", { folder: await folder("AGENTS_STUFF") });
	await make(SessionWorkspace.name, agents, "Laptop shutdown");
	const cite = await make(Project.name, store.pi, "Cite", { folder: await folder("pi-cite", true) });
	await make(SessionWorkspace.name, cite, "CLI nested threads");
	await make(SessionWorkspace.name, cite, "Citation styles");
	// A session at the root working in a folder of this device: a folder's group.
	const places = await store.placesIn(store.pi, context);
	const device = places.find((place) => place.kind === ThisDevice.name);
	if (device === undefined) throw new Error(`no ${ThisDevice.name} among ${places.map((place) => place.kind)}`);
	await make(SessionWorkspace.name, store.pi, "Look tweaks", {
		location: { kind: "folder", location: { machine: device.thing, folder: await folder("amp-look", true) } },
	} as unknown as Record<string, string>);
}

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

	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);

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

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

it("takes pictures of a working thread", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.evaluate("history.back()");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	// The script's second turn runs a command that keeps the agent at work for a while.
	await send(browser, "Now run the checks.");
	const lead = "[data-amp-row] [data-working]";
	await shown(browser, lead);
	// No word in the status: a screen reader's alone.
	await browser.wait(
		`document.querySelector("[data-amp-row]:has([data-working])").textContent.includes("Working") === false`,
	);
	await browser.wait(
		`getComputedStyle(document.querySelector(${JSON.stringify(lead)})).animationName.endsWith("running-icon-pulse")`,
	);
	await unhover(browser);
	// Amp's pulse held at its two ends: the icon whole, then faded and shrunk.
	const at = (ms: number) =>
		browser.evaluate(
			`document.getAnimations().filter((a) => a.animationName?.endsWith("running-icon-pulse")).forEach((a) => { a.pause(); a.currentTime = ${ms}; })`,
		);
	await at(0);
	await closeUpOf(browser, "working-row-dark", ["[data-amp-row]:has([data-working])"]);
	await at(1000);
	await closeUpOf(browser, "working-row-mid-dark", ["[data-amp-row]:has([data-working])"]);
	// Reduced motion: the fade alone.
	await browser.call("Emulation.setEmulatedMedia", {
		features: [
			{ name: "prefers-reduced-motion", value: "reduce" },
			{ name: "prefers-color-scheme", value: "dark" },
		],
	});
	await browser.wait(
		`getComputedStyle(document.querySelector(${JSON.stringify(lead)})).animationName.endsWith("reduced-running-icon-pulse")`,
	);
	await browser.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
	// The pulse stops the moment the work ends.
	await browser.wait(`document.querySelector(${JSON.stringify(lead)}) === null`);
	await settle();
	await closeUpOf(browser, "worked-row-dark", ["[data-amp-row]:has([data-active])"]);

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

/** `git <args>` in `cwd`, quietly, as the pictures' author. */
function git(cwd: string, ...args: string[]): void {
	execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd, stdio: "ignore" });
}

/**
 * The Files pictures' folder, after the person's screenshot: `Main Repo`, a repository holding repositories of its own
 * (`amp-for-pi` with a modified, an added, a deleted, an untracked and two ignored entries, and a folder holding one
 * folder alone, `plugins`; `pi-cite`, `pi-gene-annotation`, `roam-pi-bioskill-manager`, clean), a folder it tracks that
 * became a repository of its own with a file deleted (`research-skills`), and folders of its own (`.amp`,
 * `bioskill-manager`).
 */
async function filesFolder(): Promise<string> {
	const main = join(await realpath(tmpdir()), "amp-layout-shots", "Main Repo");
	await rm(main, { recursive: true, force: true });
	const file = async (path: string, text = "x\n") => {
		await mkdir(join(main, path, ".."), { recursive: true });
		await writeFile(join(main, path), text);
	};
	const repository = (folder: string) => {
		const at = join(main, folder);
		git(at, "init", "-q", "-b", "main");
		git(at, "add", "-A");
		git(at, "commit", "-q", "-m", "first");
	};
	for (const path of [".amp/settings.json", "bioskill-manager/README.md", "research-skills/SKILL.md"])
		await file(path);
	await file("research-skills/notes.md");
	repository("");
	await rm(join(main, "research-skills", "notes.md"));
	repository("research-skills");
	const app = join(main, "amp-for-pi");
	for (const path of [
		".github/workflows/publish.yml",
		"plugins/amp-layout/web.tsx",
		"plugins/amp-layout/plugin.json",
		"test-kit/repository.ts",
		"AGENTS.md",
		"biome.json",
		"LICENSE",
		"old.md",
		"package.json",
		"README.md",
		"tsconfig.json",
	])
		await file(`amp-for-pi/${path}`);
	await file("amp-for-pi/.gitignore", "node_modules/\n.DS_Store\n");
	repository("amp-for-pi");
	await file("amp-for-pi/plugins/amp-layout/web.tsx", "changed\n");
	await file("amp-for-pi/CHANGELOG.md");
	git(app, "add", "CHANGELOG.md");
	await rm(join(app, "old.md"));
	await file("amp-for-pi/test-kit/actions.ts");
	await file("amp-for-pi/node_modules/pkg/index.js");
	await file("amp-for-pi/.DS_Store");
	for (const name of ["pi-cite", "pi-gene-annotation", "roam-pi-bioskill-manager"]) {
		await file(`${name}/README.md`);
		repository(name);
	}
	return main;
}

it("takes pictures of the Files tab", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	const folder = await filesFolder();
	const store = await thingsStore(server.host, context);
	const device = (await store.placesIn(store.pi, context)).find((place) => place.kind === ThisDevice.name);
	if (device === undefined) throw new Error(`no ${ThisDevice.name}`);
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	const session = await store.makeWorkspace(
		{
			kind: SessionWorkspace.name,
			workspace: store.pi,
			name: "Laptop shutdown",
			input: { location: { kind: "folder", location: { machine: device.thing, folder } } },
			by,
		} as unknown as Parameters<typeof store.makeWorkspace>[0],
		context,
	);
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await pi.page.open(
		targetPath([store.pi, session], { kind: "workspace", workspace: session }, undefined, [
			"~side",
			"fbraza.amplayout.files",
		]),
	);
	const root = (name: string) => `[data-amp-root][data-amp-files-name="${name}"]`;
	const named = (name: string) => `[data-amp-files-name="${name}"]:not([data-amp-root])`;
	const files = "[data-amp-files]";
	// The roots by name, the session's folder among the repositories, as in the person's screenshot.
	await shown(browser, root("roam-pi-bioskill-manager"));
	await browser.wait(
		`[...document.querySelectorAll("[data-amp-root]")].map((row) => row.dataset.ampFilesName).join() === "amp-for-pi,Main Repo,pi-cite,pi-gene-annotation,research-skills,roam-pi-bioskill-manager"`,
	);
	await shown(browser, `${root("Main Repo")}[data-amp-git="deleted"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("files-dark"));
	// The person's screenshot's state: amp-for-pi open with its ignored entries shown, Main Repo open and picked (filled,
	// its ⋮ shown), pi-cite under the pointer.
	await browser.click(root("amp-for-pi"));
	await shown(browser, `${named("plugins")}[data-amp-git="modified"]`);
	await browser.click('[data-amp-files-tool="show-ignored"]');
	await shown(browser, `${named("node_modules")}[data-amp-ignored]`);
	await browser.click(root("Main Repo"));
	await shown(browser, `${named("research-skills")}[data-amp-git="deleted"]`);
	await shown(browser, `${root("Main Repo")}[data-amp-selected]`);
	await hover(browser, named("pi-cite"));
	await pause(300);
	await browser.screenshot(shot("files-open-dark"));
	await closeUpOf(browser, "files-pane-dark", [files]);
	await browser.colorScheme("light");
	await settle();
	await hover(browser, named("pi-cite"));
	await pause(300);
	await closeUpOf(browser, "files-pane-light", [files]);
	// A folder holding one folder alone opens as one row with it.
	await browser.click(named("plugins"));
	await shown(browser, `${named("plugins/amp-layout")}[aria-expanded="true"]`);
	await shown(browser, `${named("web.tsx")}[data-amp-git="modified"]`);
	await unhover(browser);
	await pause(300);
	await closeUpOf(browser, "files-compacted-light", [files]);
	// The row's ⋮ menu.
	await hover(browser, named("pi-cite"));
	await browser.click(`${named("pi-cite")} [data-amp-files-menu]`);
	await shown(browser, "[data-amp-files-row-menu]");
	await pause(300);
	await closeUpOf(browser, "files-menu-light", [files, "[data-amp-files-row-menu]"]);
	await browser.evaluate(
		`document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
	);
	// A row drags as Pi's file mention, which the composer takes as a chip.
	const dragged = await browser.evaluate<string>(`(() => {
		const data = new DataTransfer();
		document.querySelector('[data-amp-files-name="LICENSE"]').dispatchEvent(new DragEvent("dragstart", { dataTransfer: data, bubbles: true }));
		return data.getData("application/x-pi-mentions+json");
	})()`);
	const mention = JSON.parse(dragged).mentions[0];
	if (mention.type !== "pi.files.file" || mention.subject.path !== join(folder, "amp-for-pi", "LICENSE"))
		throw new Error(`the drag carried ${dragged}`);
	// New File in the folder picked: its name typed in place, the file made and opened.
	await browser.click(named("test-kit"));
	await browser.click('[data-amp-files-tool="new-file"]');
	await shown(browser, '[data-amp-files-new="file"] input');
	await browser.evaluate(`document.querySelector('[data-amp-files-new="file"] input').focus()`);
	await browser.call("Input.insertText", { text: "made.ts" });
	await closeUpOf(browser, "files-new-file-light", [files]);
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		key: "Enter",
		code: "Enter",
		windowsVirtualKeyCode: 13,
	});
	await shown(browser, `${named("made.ts")}[data-amp-git="added"]`);
	await browser.wait(`location.pathname.includes("made.ts")`);
	// A file tapped opens in Pi's File pane as the pending tab, which takes the panel (Amp's tabs): Files first, again.
	await browser.click('[data-pane-tab$="fbraza.amplayout.files"] [role="tab"]');
	await browser.click(named("web.tsx"));
	await browser.wait(`location.pathname.includes("web.tsx")`);
	await settle();
	await browser.screenshot(shot("files-file-light"));
	await browser.colorScheme("dark");

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

it("takes pictures of the tabs", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	const folder = await filesFolder();
	const store = await thingsStore(server.host, context);
	const device = (await store.placesIn(store.pi, context)).find((place) => place.kind === ThisDevice.name);
	if (device === undefined) throw new Error(`no ${ThisDevice.name}`);
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	const session = await store.makeWorkspace(
		{
			kind: SessionWorkspace.name,
			workspace: store.pi,
			name: "Laptop shutdown and the sleep timer",
			input: { location: { kind: "folder", location: { machine: device.thing, folder } } },
			by,
		} as unknown as Parameters<typeof store.makeWorkspace>[0],
		context,
	);
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.colorScheme("light");
	await pi.page.open(targetPath([store.pi, session], { kind: "workspace", workspace: session }));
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
	// The thread's ⋯: the session's actions.
	await browser.click(`${thread} [data-amp-thread-menu]`);
	await shown(browser, "[data-amp-thread-item]");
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

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

/** ⌘K (⇧⌘K with `shift`), as Chromium on a Mac sends it: the page's key dispatcher reads `metaKey` and the key's place. */
async function commandK(browser: Browser, shift = false): Promise<void> {
	const key = { key: shift ? "K" : "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: shift ? 12 : 4 } as const;
	await browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...key });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

it("takes pictures of the search palette", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);
	await pi.page.open("/?app=pi.coding.app");
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.evaluate("history.back()");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await browser.colorScheme("light");
	const panel = "[data-amp-palette]";
	const field = "[data-amp-palette-field]";
	// The sidebar's search opens it, empty: Recent, then the commands by group.
	await browser.click("[data-amp-search]");
	await shown(browser, `${panel} [data-amp-palette-heading="recent"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("palette-empty-light"));
	// Typing: the best matches first, by type.
	await browser.type(field, "cit");
	await shown(browser, `${panel} [data-amp-palette-row="search"]`);
	await settle();
	await browser.screenshot(shot("palette-typing-light"));
	// Each chip keeps its type alone.
	for (const filter of ["commands", "threads", "projects"]) {
		await browser.evaluate(`(() => {
			const field = document.querySelector(${JSON.stringify(field)});
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "");
			field.dispatchEvent(new Event("input", { bubbles: true }));
		})()`);
		await browser.click(`${panel} [data-amp-filter="${filter}"]`);
		await browser.wait(`document.querySelector('${panel} [data-amp-filter="${filter}"]').ariaPressed === "true"`);
		await unhover(browser);
		await settle();
		await browser.screenshot(shot(`palette-${filter}-light`));
	}
	// Search Threads… lists the messages that match, in the palette; its row shows its keys, ⇧⌘K, which run it too.
	await browser.click(`${panel} [data-amp-filter="all"]`);
	await browser.type(field, "checkout");
	await shown(browser, `${panel} [data-amp-palette-row="search"] [data-amp-command-keys]`);
	await commandK(browser, true);
	await shown(browser, `${panel} [data-amp-palette-row="hit"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("palette-hits-light"));
	// Escape closes it; ⌘K opens it again (the palette's command, not Pi's menu), dark this time, and closes it.
	await browser.escape();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	await browser.colorScheme("dark");
	await commandK(browser);
	await shown(browser, `${panel} [data-amp-palette-heading="recent"]`);
	await settle();
	await browser.screenshot(shot("palette-empty-dark"));
	// Picked, a session opens once the palette closed.
	const before = await browser.evaluate("location.pathname");
	await browser.type(field, "Citation styles");
	await browser.wait(
		`document.querySelector('${panel} [data-amp-palette-row][data-selected]')?.textContent.includes("Citation styles")`,
	);
	await browser.enter();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	await browser.wait(`location.pathname !== ${JSON.stringify(before)}`);
	// ⌘K, pressed while open, closes it; the footer's keys are this device's (a Mac's here), a recent session selected.
	await commandK(browser);
	await shown(browser, field);
	await browser.wait(`document.querySelector("[data-amp-palette-footer]").textContent === "⌘CCopy URL"`);
	await commandK(browser);
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	// ⇧⌘K opens it straight on the message search, a fresh palette: no query, no filter kept from before.
	await commandK(browser, true);
	await shown(browser, field);
	await browser.wait(`document.querySelector(${JSON.stringify(field)}).placeholder === "Search Threads…"`);
	await browser.wait(`document.querySelector(${JSON.stringify(field)}).value === ""`);
	await browser.escape();
	await browser.wait(`document.querySelector(${JSON.stringify(panel)}) === null`);
	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

/** The models the picker's pictures show (`preview.ts`): the owner's two accounts, the five and a few others. */
const PICKER_PREVIEW = (() => {
	const cost = (input: number, output: number) => ({ input, output, cacheRead: 0, cacheWrite: 0 });
	const model = (
		id: string,
		name: string,
		contextWindow: number,
		input: number,
		output: number,
		reasoning = true,
	) => ({
		model: id,
		name,
		reasoning,
		contextWindow,
		cost: cost(input, output),
	});
	const rows = [
		{
			provider: "preview-radius",
			name: "Radius",
			providerName: "Radius",
			models: [
				model("deepseek/deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash 1214", 1_000_000, 0.28, 0.42),
				model("mistral/mistral-5-flash", "Mistral 5 Flash", 256_000, 0.1, 0.3, false),
				model("openai/gpt-6.3-astra", "GPT-6.3 Astra", 400_000, 2.5, 15),
				model("google/gemini-4-neon", "Gemini 4 Neon", 1_000_000, 1.25, 10),
				model("moonshot/kimi-k3", "Kimi K3", 256_000, 0.6, 2.5),
			],
		},
		{
			provider: "preview-anthropic",
			name: "Anthropic",
			providerName: "Anthropic",
			models: [
				model("claude-opus-5-5", "Claude Opus 5.5", 1_000_000, 5, 25),
				model("claude-sonnet-5-5", "Claude Sonnet 5.5", 1_000_000, 3, 15),
				model("claude-haiku-5-5", "Claude Haiku 5.5", 200_000, 1, 5),
			],
		},
	];
	const value = { provider: "preview-radius", model: "deepseek/deepseek-v4.1-flash-1214", thinking: "max" };
	const day = 86_400_000;
	return (usage: "window" | "credits") =>
		JSON.stringify({
			rows,
			value,
			usage:
				usage === "window"
					? { kind: "window", used: 0.05, resetsAt: Date.now() + 5 * day + 19.5 * 3_600_000 }
					: { kind: "credits", remaining: 12.4, currency: "USD" },
		});
})();

/** The box around every element `selectors` match, `pad` pixels wider each way, within the viewport. */
async function around(browser: Browser, selectors: readonly string[], pad = 16) {
	return (await browser.evaluate(
		`(() => { const boxes = ${JSON.stringify(selectors)}.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => e.getBoundingClientRect()); const x = Math.max(0, Math.min(...boxes.map((b) => b.left)) - ${pad}); const y = Math.max(0, Math.min(...boxes.map((b) => b.top)) - ${pad}); const r = Math.min(innerWidth, Math.max(...boxes.map((b) => b.right)) + ${pad}); const b = Math.min(innerHeight, Math.max(...boxes.map((b) => b.bottom)) + ${pad}); return { x, y, width: r - x, height: b - y }; })()`,
	)) as { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** A close-up of the page around `selectors`. */
async function closeUpOf(browser: Browser, name: string, selectors: readonly string[]) {
	const box = await around(browser, selectors);
	await closeUp(browser, name, box.x, box.y, box.width, box.height);
}

it("takes pictures of the model picker", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	const trigger = "[data-composer] [data-providers-model-trigger]";
	const card = "[data-amp-model-card]";

	await pi.page.open("/?app=pi.coding.app");
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.evaluate("history.back()");

	// The test Pi's faux models: none of the short list, so every model is listed, and nothing says what is left.
	await shown(browser, trigger);
	await unhover(browser);
	await settle();
	await closeUpOf(browser, "picker-trigger-faux-dark", ["[data-composer]"]);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await pause(400);
	await closeUpOf(browser, "picker-card-faux-dark", [card, trigger]);
	await browser.click(trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(card)}) === null`);

	// The owner's accounts (`preview.ts`): the short list, its panel with the week's usage.
	await browser.evaluate(
		`localStorage.setItem("fbraza.amplayout.picker-preview", ${JSON.stringify(PICKER_PREVIEW("window"))})`,
	);
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(trigger)}).textContent.includes("DeepSeek")`);
	await unhover(browser);
	await settle();
	await closeUpOf(browser, "picker-trigger-dark", ["[data-composer]"]);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await hover(browser, `${card} [data-amp-model="claude-opus-5-5"]`);
	await pause(400);
	await browser.screenshot(shot("picker-open-dark"));
	await closeUpOf(browser, "picker-card-dark", [card, trigger]);
	// The keyboard: the focus moved down a row, the panel following it.
	await unhover(browser);
	await browser.evaluate(`document.querySelector('${card} [data-amp-model="claude-sonnet-5-5"]').focus()`);
	await pause(200);
	await closeUpOf(browser, "picker-card-keys-dark", [card, trigger]);
	// Effort's panel, then Other Models', beside the card.
	await browser.click(`${card} [data-amp-effort]`);
	await shown(browser, "[data-amp-levels]");
	await pause(400);
	await closeUpOf(browser, "picker-effort-dark", [card, "[data-amp-levels]", trigger]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await browser.wait(`document.querySelector("[data-amp-levels]") === null`);
	await browser.click(`${card} [data-amp-other-models]`);
	await shown(browser, "[data-amp-others] [data-providers-search]");
	await pause(400);
	// The search takes the focus as the panel opens.
	await browser.wait(`document.activeElement?.matches("[data-providers-search]") === true`);
	await closeUpOf(browser, "picker-others-dark", [card, "[data-amp-others]", trigger]);
	await browser.type("[data-amp-others] [data-providers-search]", "flash");
	await pause(300);
	await closeUpOf(browser, "picker-others-search-dark", [card, "[data-amp-others]", trigger]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await pause(300);

	await browser.colorScheme("light");
	await settle();
	await closeUpOf(browser, "picker-card-light", [card, trigger]);
	await browser.colorScheme("dark");

	// Credits in place of a weekly limit.
	await browser.evaluate(
		`localStorage.setItem("fbraza.amplayout.picker-preview", ${JSON.stringify(PICKER_PREVIEW("credits"))})`,
	);
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(trigger)}).textContent.includes("DeepSeek")`);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await unhover(browser);
	await pause(400);
	await closeUpOf(browser, "picker-card-credits-dark", [card, trigger]);

	// Settings' rows (a new project's sheet): Model opening the same card, Thinking its short list.
	await browser.evaluate(
		`localStorage.setItem("fbraza.amplayout.picker-preview", ${JSON.stringify(PICKER_PREVIEW("window"))})`,
	);
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.evaluate(
		`[...document.querySelectorAll("button")].find((button) => /without a project/.test(button.textContent ?? "")).click()`,
	);
	await pick(browser, "^New project");
	const row = "[role='dialog'] [data-providers-model-trigger]";
	await shown(browser, row);
	await unhover(browser);
	await settle();
	await closeUpOf(browser, "picker-rows-dark", ["[role='dialog']"]);
	await browser.click(row);
	await shown(browser, card);
	await pause(400);
	await closeUpOf(browser, "picker-rows-card-dark", ["[role='dialog']", card]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);

	// A phone: one column, the usage under the list.
	await browser.evaluate(
		`localStorage.setItem("fbraza.amplayout.picker-preview", ${JSON.stringify(PICKER_PREVIEW("window"))})`,
	);
	await browser.size({ width: 390, height: 844, phone: true });
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.click(trigger);
	await shown(browser, card);
	await pause(400);
	await browser.screenshot(shot("picker-phone-dark"));

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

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
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.evaluate("history.back()");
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

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});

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
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes"`);
	await browser.evaluate("history.back()");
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

	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
});
