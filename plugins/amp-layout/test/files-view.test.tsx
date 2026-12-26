// Amp's Files view on a page, over a real repository of this device: a change on disk shown live (the folders shown read
// again, the rows' git state as data, `data-amp-git`, the statuses read again when the window regains the focus), a row
// picked forgotten once it is no longer drawn, and a reader with Read alone given no writing tools. The rows themselves
// are `files-tree.test.ts`'s and `files-status.test.ts`'s, their look the pictures' (`screenshots/cases/files.ts`).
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

/** The folder a case works in: it holds the repository (`app`). */
let work = "";
let made: string | undefined;
afterEach(async () => {
	if (made !== undefined) await removed(made);
});

/** The repository's tree, committed: then a file is modified, one made (untracked) and one deleted. */
const TREE = {
	"work/app/src/app.ts": "a\n",
	"work/app/src/util.ts": "a\n",
	"work/app/gone.txt": "gone\n",
	"work/app/keep.txt": "keep\n",
};

/** The page of someone with role `as`, and the view of the repository from a session working there. */
async function opened(as: ComponentPageOptions["as"] = "owner") {
	const page = await componentPage({ as });
	made = await madeFolder(TREE);
	work = `${made}/work`;
	const app = `${work}/app`;
	await gitIn(app, ["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "first"]);
	await written(app, { "src/app.ts": "b\n", "new.txt": "new\n", "gone.txt": null });
	const machine = (await deviceOf()) as MachineId;
	const session: WorkspaceId = await madeSession(page.team, "Files", app);
	return { page, view: <FilesView folder={app} machine={machine} workspace={session} /> };
}

/** What the page asked to be read again, by `Type`'s param `at`, in the calls' order. */
const askedAgain = (page: ComponentPage, Type: { readonly name: string }, at: "folder" | "path"): readonly string[] =>
	page.calls.log.flatMap(({ contract, method, params }) =>
		contract === Type.name && method === "refresh" ? [(params as Record<string, string>)[at] ?? ""] : [],
	);
/** The folders listed again, each once. */
const listings = (page: ComponentPage) => [...new Set(askedAgain(page, FolderListing, "path"))].toSorted();
/** The statuses' folders read again, one a call. */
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

it("shows a change on disk live: the shown folders read again, the rows recoloured, the statuses read at a focus", async () => {
	const { page, view } = await opened();
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.equal(attr("/app/new.txt", "data-amp-git"), "added"));
	await press(page, () => row("/app/src"));
	await waitFor(() => assert.ok(row("/app/src/app.ts") !== null));
	assert.deepEqual(listings(page), [], "nothing read again before a change");
	await written(at("/app"), { "src/more.ts": "a\n" });
	await waitFor(() => assert.ok(row("/app/src/more.ts") !== null, "the file made meanwhile"));
	assert.deepEqual(listings(page), [at("/app"), at("/app/src")]);
	await gitIn(at("/app"), ["add", "-A"], ["commit", "-q", "-m", "second"], ["mv", "keep.txt", "kept.txt"]);
	await waitFor(() => assert.equal(attr("/app/kept.txt", "data-amp-git"), "renamed"));
	assert.equal(attr("/app/new.txt", "data-amp-git"), null, "committed meanwhile");
	assert.ok(row("/app/gone.txt") === null, "the deletion committed: no longer listed");
	// The window focused again: the status is read again (what a watch that gave up missed).
	const before = statuses(page).length;
	window.dispatchEvent(new Event("focus"));
	await waitFor(() => assert.ok(statuses(page).slice(before).includes(at("/app")), "the status asked again"));
});

it("forgets a row picked once it is no longer drawn", async () => {
	const { page, view } = await opened();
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
	const { page, view } = await opened("viewer");
	page.render(view);
	await page.loaded();
	await waitFor(() => assert.ok(row("/app/src") !== null));
	assert.ok(tool("new-file") === null && tool("new-folder") === null && tool("upload") === null);
	assert.ok(tool("collapse-all") !== null);
	assert.ok(document.querySelector("[data-amp-files-upload-input]") === null);
});
