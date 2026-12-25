// Amp's Files view on a page, over a real repository of this device: the rows and their git state as data
// (`data-amp-git`, the letter, `data-amp-ignored`, `data-amp-ghost`), ignored rows hidden until the toolbar shows them, a
// folder opened and Collapse All, a repository in the session's folder made a root of its own (the roots by name), a
// status change shown live, the row picked last filled, a folder listing one folder alone compacted with it, and a
// reader with Read alone given no writing tools.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { FolderListing } from "@earendil-works/pi-roam/v1/files";
import {
	type ComponentPage,
	type ComponentPageOptions,
	componentPage,
} from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { deviceOf, gitIn, madeFolder, madeSession, removed, written } from "../../../test-kit/device.node.ts";
import { RepoStatus } from "../contract.ts";
import { FilesView } from "../files/files-view.tsx";

/** The folder a case works in: a repository (`app`), a folder without git beside it, a file. */
let work = "";
let made: string | undefined;
afterEach(async () => {
	if (made !== undefined) await removed(made);
});

/**
 * The repository's tree: a modified file, an untracked one, a deleted one, two ignored entries (by `.git/info/exclude`:
 * no `.gitignore` among the rows), a folder holding one folder alone.
 */
const TREE = {
	"work/app/docs/guides/start.md": "a\n",
	"work/app/src/app.ts": "a\n",
	"work/app/src/util.ts": "a\n",
	"work/app/gone.txt": "gone\n",
	"work/app/keep.txt": "keep\n",
	"work/notes/a.md": "a\n",
	"work/todo.md": "a\n",
};

/** The page of someone with role `as`, and the view of `folder` (below the working one) from a session working there. */
async function opened(folder: string, as: ComponentPageOptions["as"] = "owner") {
	const page = await componentPage({ as });
	made = await madeFolder(TREE);
	work = `${made}/work`;
	const app = `${work}/app`;
	await gitIn(app, ["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "first"]);
	await written(app, {
		".git/info/exclude": "node_modules/\n.DS_Store\n",
		"src/app.ts": "b\n",
		"new.txt": "new\n",
		"gone.txt": null,
		"node_modules/pkg/index.js": "x\n",
		".DS_Store": "x",
	});
	const machine = (await deviceOf()) as MachineId;
	const session: WorkspaceId = await madeSession(page.team, "Files", work + folder);
	return { page, view: <FilesView folder={work + folder} machine={machine} workspace={session} /> };
}

/** The folders the page asked to be read again, by `Type`'s param `at`, each once. */
const askedAgain = (page: ComponentPage, Type: { readonly name: string }, at: "folder" | "path"): readonly string[] =>
	[
		...new Set(
			page.calls.log.flatMap(({ contract, method, params }) =>
				contract === Type.name && method === "refresh" ? [(params as Record<string, string>)[at] ?? ""] : [],
			),
		),
	].toSorted();
const listings = (page: ComponentPage) => askedAgain(page, FolderListing, "path");
const statuses = (page: ComponentPage) => askedAgain(page, RepoStatus, "folder");

/** A row's full path from the working folder's. */
const at = (path: string): string => work + path;

/** A row by its path. */
const row = (path: string): HTMLElement | null => document.querySelector(`[data-amp-files-entry="${at(path)}"]`);
const attr = (path: string, name: string): string | null | undefined => row(path)?.getAttribute(name);
const tool = (name: string): HTMLButtonElement | null => document.querySelector(`[data-amp-files-tool="${name}"]`);

/** Presses what `find` finds once the page has drawn all it asked for: a row drawn above it would move it. */
async function press(page: ComponentPage, find: () => Element | null | undefined): Promise<void> {
	await page.loaded();
	const element = find();
	assert.ok(element !== null && element !== undefined, "something to press");
	await page.user.click(element);
}

it("draws a repository's rows with git's kinds and letters, a deleted file struck in its folder", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.equal(attr("/app/new.txt", "data-amp-git"), "added"));
	assert.equal(attr("/app/src", "data-amp-git"), "modified", "a folder holding a modified file");
	assert.equal(row("/app/src")?.querySelector("[data-amp-git-badge]")?.textContent, "M");
	assert.equal(row("/app/new.txt")?.querySelector("[data-amp-git-badge]")?.textContent, "A");
	assert.equal(attr("/app/keep.txt", "data-amp-git"), null, "a clean file");
	assert.equal(row("/app/keep.txt")?.querySelector("[data-amp-git-badge]"), null);
	assert.equal(attr("/app/gone.txt", "data-amp-git"), "deleted", "listed though no longer on disk");
	assert.equal(attr("/app/gone.txt", "data-amp-ghost"), "");
	assert.equal(row("/app/gone.txt")?.querySelector("[data-amp-git-badge]")?.textContent, "D");
	const names = [...document.querySelectorAll("[data-amp-files-name]")].map((each) =>
		each.getAttribute("data-amp-files-name"),
	);
	assert.deepEqual(
		names,
		[".git", "docs", "src", "gone.txt", "keep.txt", "new.txt"],
		"folders first, a ghost in its place",
	);
	assert.equal(document.querySelectorAll("[data-amp-root]").length, 0, "one root: its entries are the top rows");
});

it("hides ignored rows until the toolbar shows them, dimmed", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(tool("show-ignored") !== null, "the toggle, as a folder holds ignored entries"));
	assert.ok(row("/app/node_modules") === null, "ignored: hidden at first");
	assert.ok(row("/app/.DS_Store") === null);
	await press(page, () => tool("show-ignored"));
	await waitFor(() => assert.equal(attr("/app/node_modules", "data-amp-ignored"), ""));
	assert.equal(attr("/app/.DS_Store", "data-amp-ignored"), "");
	assert.equal(attr("/app/keep.txt", "data-amp-ignored"), null);
	assert.ok(tool("hide-ignored") !== null, "worded as what it does next");
	await press(page, () => tool("hide-ignored"));
	await waitFor(() => assert.ok(row("/app/node_modules") === null));
});

it("opens a folder in place, its rows coloured, and folds every folder with Collapse All", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	assert.equal(tool("collapse-all")?.disabled, true, "nothing open");
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.equal(attr("/app/src/app.ts", "data-amp-git"), "modified"));
	assert.equal(attr("/app/src/util.ts", "data-amp-git"), null);
	assert.equal(attr("/app/src", "aria-expanded"), "true");
	assert.equal(tool("collapse-all")?.disabled, false);
	await press(page, () => tool("collapse-all"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") === null));
	assert.equal(attr("/app/src", "aria-expanded"), "false");
});

it("follows the repository's status as it changes", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.equal(attr("/app/keep.txt", "data-amp-git"), null));
	await waitFor(() => assert.equal(attr("/app/new.txt", "data-amp-git"), "added"));
	await gitIn(at("/app"), ["add", "-A"], ["commit", "-q", "-m", "second"], ["mv", "keep.txt", "kept.txt"]);
	await waitFor(() => assert.equal(attr("/app/kept.txt", "data-amp-git"), "renamed"));
	assert.equal(attr("/app/new.txt", "data-amp-git"), null, "committed meanwhile");
	assert.ok(row("/app/gone.txt") === null, "the deletion committed: no longer listed");
});

it("makes each repository in the session's folder a root of its own, the roots in their names' order", async () => {
	const { page, view } = await opened("");
	page.render(view);
	await page.loaded();
	const roots = () =>
		[...document.querySelectorAll("[data-amp-root]")].map((each) => each.getAttribute("data-amp-files-name"));
	// By name, the session's folder among them.
	await waitFor(() => assert.deepEqual(roots(), ["app", "work"]));
	assert.equal(tool("new-file")?.disabled, true, "several roots and none picked: nowhere to make a file");
	assert.ok(tool("upload") === null, "no Upload File among several roots, as Amp");
	await press(page, () => document.querySelectorAll("[data-amp-root]")[0]);
	await waitFor(() =>
		assert.equal(document.querySelectorAll(`[data-amp-files-entry="${at("/app/new.txt")}"]`).length, 1),
	);
	assert.equal(tool("new-file")?.disabled, false, "a root picked: its folder");
	await press(page, () => document.querySelectorAll("[data-amp-root]")[1]);
	await waitFor(() => assert.ok(row("/todo.md") !== null));
	// The repository's folder in the session's: its own rows plain, its git shown under its own root.
	const appRows = document.querySelectorAll(`[data-amp-files-entry="${at("/app")}"]`);
	assert.equal(appRows.length, 2, "a root's row and the folder's row");
	assert.equal(attr("/todo.md", "data-amp-git"), null, "the session's folder is in no repository");
});

it("fills the row picked last as current, a folder's too", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	assert.equal(document.querySelectorAll("[data-amp-selected]").length, 0, "nothing picked yet");
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.equal(attr("/app/src", "data-amp-selected"), ""));
	await press(page, () => row("/app/keep.txt"));
	await waitFor(() => assert.equal(attr("/app/keep.txt", "data-amp-selected"), ""));
	assert.equal(attr("/app/src", "data-amp-selected"), null, "one row at a time");
});

it("shows an open folder listing one folder alone as one row with it, its rows under it", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/docs") !== null));
	await press(page, () => row("/app/docs"));
	await waitFor(() => assert.ok(row("/app/docs/guides/start.md") !== null));
	const compacted = row("/app/docs/guides");
	assert.equal(compacted?.getAttribute("data-amp-files-name"), "docs/guides");
	assert.equal(compacted?.textContent, "docs/guides");
	assert.equal(compacted?.getAttribute("aria-expanded"), "true");
	assert.ok(row("/app/docs") === null, "the two folders are one row");
	await press(page, () => compacted);
	await waitFor(() => assert.ok(row("/app/docs/guides/start.md") === null));
	assert.equal(attr("/app/docs", "data-amp-files-name"), "docs", "folded: the first folder alone");
});

it("reads a root's shown folders again when its repository's status changes", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") !== null));
	assert.deepEqual(listings(page), [], "nothing read again before a change");
	await written(at("/app"), { "src/more.ts": "a\n" });
	await waitFor(() => assert.ok(row("/app/src/more.ts") !== null, "the file made meanwhile"));
	assert.deepEqual(listings(page), [at("/app"), at("/app/src")]);
});

it("reads the statuses again when the window regains the focus", async () => {
	const { page, view } = await opened("");
	page.render(view);
	await page.loaded();
	// Both statuses in: the repository's colours drawn, the session's folder's read too.
	await waitFor(() => assert.equal(attr("/app", "data-amp-git"), "modified"));
	await waitFor(() => assert.ok(document.querySelectorAll("[data-amp-root]").length === 2));
	assert.deepEqual(statuses(page), []);
	window.dispatchEvent(new Event("focus"));
	await waitFor(() => assert.deepEqual(statuses(page), [at(""), at("/app")]));
});

it("says a repository's status couldn't be read, with Retry", async () => {
	const { page, view } = await opened("/app");
	await written(at("/app"), { ".git/index": "no index" });
	page.render(view);
	await page.loaded();
	const notice = () => document.querySelector(`[data-amp-files-git-failed="${at("/app")}"]`);
	await waitFor(() => assert.ok(notice()?.textContent?.includes("index")));
	assert.equal(attr("/app/src", "data-amp-git"), null, "no colours");
	await press(page, () => page.screen.getByRole("button", { name: "Retry" }));
	await waitFor(() => assert.deepEqual(statuses(page), [at("/app")]));
	await written(at("/app"), { ".git/index": null });
	await gitIn(at("/app"), ["reset", "-q"]);
	await waitFor(() => assert.ok(notice() === null));
	// Read between the two, with no index, every file is an added one: the next read says modified.
	await waitFor(() => assert.equal(attr("/app/src", "data-amp-git"), "modified"));
});

it("forgets a row picked once it is no longer drawn", async () => {
	const { page, view } = await opened("/app");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") !== null));
	await press(page, () => row("/app/src/app.ts"));
	await waitFor(() => assert.equal(attr("/app/src/app.ts", "data-amp-selected"), ""));
	await press(page, () => tool("collapse-all"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") === null));
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") !== null));
	assert.equal(attr("/app/src", "data-amp-selected"), "", "the folder pressed, the file forgotten");
	assert.equal(attr("/app/src/app.ts", "data-amp-selected"), null);
});

it("gives a reader with Read alone no writing tools", async () => {
	const { page, view } = await opened("/app", "viewer");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	assert.ok(tool("new-file") === null && tool("new-folder") === null && tool("upload") === null);
	assert.ok(tool("collapse-all") !== null);
	assert.ok(document.querySelector("[data-amp-files-upload-input]") === null);
});
