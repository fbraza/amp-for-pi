// What every picture case shares (`cases/*.ts`, run by `take.ts`): the test Pi's plugins (the picker's and the
// Activity page's previews in place of their shipped files), where a picture is written,
// a picture at rest (`still`, whole or a part close up), the fold held in its middle, a host's window folded and opened
// (`hostedFold`, its checks of the toggle and the tabs), the macOS app's controls drawn in, the Amp look turned on, the
// seeded projects and sessions, the Files pictures' folder, ⌘K, and the page's errors.

import { readFileSync } from "node:fs";
import { mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type Browser, type TestServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { settle, shown, turnOn, unhover } from "../../../test-kit/actions.ts";
import { git } from "../../../test-kit/git.ts";
import { sessionIn, TEST_MAKER } from "../../../test-kit/sessions.ts";
import type { TestPi, TestPiOptions } from "../../../test-kit/test-pi.ts";
import { FOLD_EASING } from "../rail/fold-geometry.ts";

/** What every picture's Pi loads: the layout and the look, the picker's usage contract, the pictures' previews. */
export const LOADED: TestPiOptions = {
	plugins: ["plugins/amp-layout", "plugins/amp-look"],
	alongside: ["plugins/model-usage"],
	packages: ["kurowire"],
	overlays: {
		"plugins/amp-layout/picker/preview.ts": readFileSync(new URL("./preview.pictures.ts", import.meta.url), "utf8"),
		"plugins/amp-layout/activity/preview.ts": readFileSync(
			new URL("./activity-preview.pictures.ts", import.meta.url),
			"utf8",
		),
	},
};

/** The macOS app's page, stood in for (`host-stub/`). */
export const HOST_STUB = fileURLToPath(new URL("./host-stub", import.meta.url));

/** The macOS app's own controls, drawn over the page where the host stub says they are, for the pictures alone. */
export const NATIVE_CONTROLS = `(() => {
	const shown = document.createElement("div");
	shown.setAttribute("data-native-controls", "");
	shown.style.cssText = "position:fixed;z-index:9999;top:0;left:0;width:236px;height:44px;display:flex;align-items:center;gap:8px;padding-left:14px;box-sizing:border-box;pointer-events:none;font:13px system-ui;color:#999";
	shown.innerHTML = '<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#ff5f57"></span><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#febc2e"></span><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#28c840"></span><span style="margin-left:10px">‹ ›</span><span style="margin-left:8px;border:1px solid #555;border-radius:12px;padding:2px 8px">π ● default ⌄</span>';
	document.body.append(shown);
})()`;

/** A picture's file: `shots/<name>.png`, or `<name>-<SHOTS_TAG>.png` to keep a run's pictures apart from the last. */
export const shot = (name: string): string => {
	const tag = process.env.SHOTS_TAG;
	return fileURLToPath(new URL(`../shots/${tag ? `${name}-${tag}` : name}.png`, import.meta.url));
};

/** A close-up: the part of the page at `x`, `y`, `width` by `height`, at twice its size. */
export async function closeUp(browser: Browser, name: string, x: number, y: number, width: number, height: number) {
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
export async function midFold(browser: Browser, name: string, clip?: Box) {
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

/** A part of the page: a box (`x`, `y`, `width`, `height`), or the box around what selectors match (`around`). */
export type Part = Box | readonly string[];

/** A box on the page: `x`, `y`, `width`, `height`. */
type Box = readonly [number, number, number, number];

/**
 * A picture of the page at rest: the pointer moved off, what moves let finish, then the whole page, or `part` of it
 * close up.
 */
export async function still(browser: Browser, name: string, part?: Part): Promise<void> {
	await unhover(browser);
	await settle();
	if (part === undefined) await browser.screenshot(shot(name));
	else if (isBox(part)) await closeUp(browser, name, ...part);
	else await closeUpOf(browser, name, part);
}

const isBox = (part: Part): part is Box => typeof part[0] === "number";

/**
 * A host's window drawn over (its controls in already, `prefix` naming its pictures): open and its top, folding (held
 * in its middle), folded and its top, the toggle where it was open and no screen named in the top row, the tabs on the
 * toggle's row, the Activity page below it, then opening again.
 */
export async function hostedFold(browser: Browser, prefix: string): Promise<void> {
	await still(browser, `${prefix}-dark`);
	await closeUp(browser, `${prefix}-top-dark`, 0, 0, 640, 160);
	const open = await browser.evaluate(TOGGLE_BOX);
	await midFold(browser, `${prefix}-folding-dark`);
	await still(browser, `${prefix}-folded-dark`);
	await closeUp(browser, `${prefix}-folded-top-dark`, 0, 0, 640, 160);
	// The top row names no screen: the icon strip stays in view (`title-bar.tsx`).
	await browser.wait(`document.querySelector("[data-title-bar-title]") === null`);
	await browser.wait(`${TOGGLE_BOX} === ${JSON.stringify(open)}`);
	await browser.wait(TABS_ON_TOGGLE_ROW);
	await foldedActivity(browser, `${prefix}-folded-activity-dark`);
	await midFold(browser, `${prefix}-opening-dark`);
	await unhover(browser);
	await settle();
}

/**
 * The start screen (no tabs) folded under a host's controls: its panel's top edge going down (held in its motion's
 * middle) to the toggle's row, the controls standing on the frame, not on the panel; pictures, then open again, the
 * panel reaching the window's top.
 */
export async function foldedStart(browser: Browser, prefix: string): Promise<void> {
	const main = "[data-coding-app] > main";
	await midFold(browser, `${prefix}-start-folding-top-dark`, [0, 0, 640, 160]);
	await browser.wait(PANEL_AT_TOGGLE(main));
	await still(browser, `${prefix}-start-folded-dark`);
	await closeUp(browser, `${prefix}-start-folded-top-dark`, 0, 0, 640, 160);
	await browser.click("[data-amp-toggle]");
	await browser.wait(PANEL_AT_TOP(main));
	await unhover(browser);
	await settle();
}

/** The top of a panel with no tabs (`layout.css`): its surface's (the main area's `::before`), or its cut's. */
const PANEL_TOP = (panel: string) =>
	`(() => { const panel = document.querySelector(${JSON.stringify(panel)}); const cut = getComputedStyle(panel).clipPath; const inset = cut.startsWith("inset(") ? parseFloat(cut.slice(6)) : parseFloat(getComputedStyle(panel, "::before").top); return panel.getBoundingClientRect().top + inset; })()`;

/** Folded, a panel starts at the toggle's row: below the host's controls, above the toggle. */
const PANEL_AT_TOGGLE = (panel: string) =>
	`(() => { const top = ${PANEL_TOP(panel)}; const toggle = document.querySelector("[data-amp-toggle]").getBoundingClientRect(); return top > 0 && top <= toggle.top && toggle.top - top <= 8; })()`;

/** Open, a panel reaches the window's top (the host's controls stand over the sidebar). */
const PANEL_AT_TOP = (panel: string) => `${PANEL_TOP(panel)} === 0`;

/** The toggle's box, rounded: the same open and folded, as it never moves. */
const TOGGLE_BOX = `(() => { const r = document.querySelector("[data-amp-toggle]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(" "); })()`;

/** Folded under a host's controls: the tabs run on the toggle's row, the first after the toggle. */
const TABS_ON_TOGGLE_ROW = `(() => { const toggle = document.querySelector("[data-amp-toggle]").getBoundingClientRect(); const tabs = [...document.querySelectorAll("[data-pane-tab]")].map((tab) => tab.getBoundingClientRect()); return tabs.length > 0 && tabs.every((tab) => tab.left >= toggle.right && Math.abs((tab.top + tab.bottom) / 2 - (toggle.top + toggle.bottom) / 2) <= 3); })()`;

/**
 * Folded, the Activity page (a screen with no tabs, over the session's) starts below the toggle's row, cut at that row:
 * a picture of the window's top, then back to the session.
 */
async function foldedActivity(browser: Browser, name: string) {
	await browser.click("[data-amp-activity-entry]");
	await shown(browser, "[data-coding-app] > main > [data-amp-activity] [data-amp-activity-session]");
	await still(browser, name, [0, 0, 640, 200]);
	await browser.wait(
		`document.querySelector("[data-amp-activity] h1").getBoundingClientRect().top >= document.querySelector("[data-amp-toggle]").getBoundingClientRect().bottom`,
	);
	await browser.wait(PANEL_AT_TOGGLE("[data-coding-app] > main > [data-amp-activity]"));
	await browser.click("[data-amp-activity-entry]");
	await browser.wait(`document.querySelector("[data-amp-activity]") === null`);
	await shown(browser, "[data-coding-app] > main [data-pane-tabs]");
	await unhover(browser);
	await settle();
}

/**
 * Two projects with sessions in them, beside the one the pictures start at the root: what the list groups by where they work.
 * Made in the store directly, as the test's maker: their sessions have no worker, and show as idle. Each project is
 * named apart from its folder ("Agents" in `AGENTS_STUFF`, "Cite" in `pi-cite`), so its header shows the folder muted;
 * the root's folder group is a git repository (a `.git` folder), so its header shows `folder-git`, as Cite's folder is.
 */
export async function seed(server: TestServer): Promise<void> {
	const store = await thingsStore(server.host, context);
	const make = (kind: string, workspace: WorkspaceId, name: string, input: Record<string, string> = {}) =>
		store.makeWorkspace({ kind: kind as typeof Project.name, workspace, name, input, by: TEST_MAKER }, context);
	const folder = async (name: string, repository = false) => {
		const path = join(await realpath(tmpdir()), "amp-layout-shots", name);
		await mkdir(repository ? join(path, ".git") : path, { recursive: true });
		return path;
	};
	const agents = await make(Project.name, store.pi, "Agents", { folder: await folder("AGENTS_STUFF") });
	await make(SessionWorkspace.name, agents, "Laptop shutdown");
	const cite = await make(Project.name, store.pi, "Cite", { folder: await folder("pi-cite", true) });
	await make(SessionWorkspace.name, cite, "CLI nested commands");
	await make(SessionWorkspace.name, cite, "Citation styles");
	// A session at the root working in a folder of this device: a folder's group.
	await sessionIn(server, { folder: await folder("amp-look", true), name: "Look tweaks" }, context);
}

/**
 * The Amp look's two switches turned on in Your settings (the modal over the coding app), then, with `back`, the page
 * the modal opened over again.
 */
export async function withLook(pi: TestPi, back: boolean): Promise<void> {
	const { browser } = pi.page;
	await pi.page.open("/?app=pi.coding.app&modal=pi.chrome.me/preferences");
	for (const look of ["colors", "shapes"]) await turnOn(browser, `fbraza.amp-look.${look}`);
	await browser.wait(`document.documentElement.dataset.ampLook === "skin shapes icons"`);
	if (back) await browser.evaluate("history.back()");
}

/** A session at the Pi's root named `name`, working in `folder` of this device: its id and the Pi's. */
export async function sessionAt(
	pi: TestPi,
	folder: string,
	name: string,
): Promise<{ readonly piRoot: WorkspaceId; readonly session: WorkspaceId }> {
	const { server } = pi.page;
	const piRoot = (await thingsStore(server.host, context)).pi;
	return { piRoot, session: await sessionIn(server, { folder, name }, context) };
}

/** Ends the case if the page reported errors. */
export function noPageErrors(browser: Browser): void {
	if (browser.errors.length > 0) throw new Error(`the page reported errors:\n${browser.errors.join("\n")}`);
}

/**
 * The Files pictures' folder, after the person's screenshot: `Main Repo`, a repository holding repositories of its own
 * (`amp-for-pi` with a modified, an added, a deleted, an untracked and two ignored entries, and a folder holding one
 * folder alone, `plugins`; `pi-cite`, `pi-gene-annotation`, `roam-pi-bioskill-manager`, clean), a folder it tracks that
 * became a repository of its own with a file deleted (`research-skills`), and folders of its own (`.amp`,
 * `bioskill-manager`).
 */
export async function filesFolder(): Promise<string> {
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

/**
 * ⌘K (⇧⌘K with `shift`), as Chromium on a Mac sends it: the page's key dispatcher reads `metaKey` and the key's place.
 */
export async function commandK(browser: Browser, shift = false): Promise<void> {
	const key = { key: shift ? "K" : "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: shift ? 12 : 4 } as const;
	await browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...key });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/** The box around every element `selectors` match, `pad` pixels wider each way, within the viewport. */
export async function around(browser: Browser, selectors: readonly string[], pad = 16) {
	return (await browser.evaluate(
		`(() => { const boxes = ${JSON.stringify(selectors)}.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => e.getBoundingClientRect()); const x = Math.max(0, Math.min(...boxes.map((b) => b.left)) - ${pad}); const y = Math.max(0, Math.min(...boxes.map((b) => b.top)) - ${pad}); const r = Math.min(innerWidth, Math.max(...boxes.map((b) => b.right)) + ${pad}); const b = Math.min(innerHeight, Math.max(...boxes.map((b) => b.bottom)) + ${pad}); return { x, y, width: r - x, height: b - y }; })()`,
	)) as { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** A close-up of the page around `selectors`. */
export async function closeUpOf(browser: Browser, name: string, selectors: readonly string[]) {
	const box = await around(browser, selectors);
	await closeUp(browser, name, box.x, box.y, box.width, box.height);
}
