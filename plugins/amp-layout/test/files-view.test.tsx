// Amp's Files view on page stand-ins, over stand-ins of the files plugin's `Files` and `FolderListing` and of the
// layout's `RepoStatus`: the rows and their git state as data (`data-amp-git`, the letter, `data-amp-ignored`,
// `data-amp-ghost`), ignored rows hidden until the toolbar shows them, a folder opened and Collapse All, a repository
// in the session's folder made a root of its own (the roots by name), a status change shown live, the row picked last
// filled, a folder listing one folder alone compacted with it, and a reader with Read alone given no writing tools.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import {
	allow,
	constant,
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	type FolderPath,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import {
	Files,
	type FilesReach,
	type FolderEntry,
	FolderEntryOrder,
	FolderListing,
} from "@earendil-works/pi-roam/v1/files";
import {
	type PageStandIns,
	pageStandIns,
	type StandIn,
	standInRows,
	standInValue,
} from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { type RepoRead, RepoStatus } from "../contract.ts";
import { FilesView } from "../files/files-view.tsx";

const workspace = "session" as WorkspaceId;
const machine = "mac" as MachineId;

/** An entry of `folder` named `name`. */
const entry = (folder: string, name: string, kind: FolderEntry["kind"] = "file"): FolderEntry => ({
	name,
	path: `${folder}/${name}`,
	kind,
	size: 1,
	modified: 0 as EpochMs,
	bucket: kind === "directory" ? 0 : 1,
});

/** What the machine holds by folder (each folder's listing), and which folders hold `.git`. */
const FOLDERS: Readonly<Record<string, readonly FolderEntry[]>> = {
	"/work/app": [
		entry("/work/app", "docs", "directory"),
		entry("/work/app", "node_modules", "directory"),
		entry("/work/app", "src", "directory"),
		entry("/work/app", ".DS_Store"),
		entry("/work/app", "keep.txt"),
		entry("/work/app", "new.txt"),
	],
	"/work/app/src": [entry("/work/app/src", "app.ts"), entry("/work/app/src", "util.ts")],
	"/work/app/docs": [entry("/work/app/docs", "guides", "directory")],
	"/work/app/docs/guides": [entry("/work/app/docs/guides", "start.md")],
	"/work/app/node_modules": [entry("/work/app/node_modules", "pkg", "directory")],
	"/work": [entry("/work", "app", "directory"), entry("/work", "notes", "directory"), entry("/work", "todo.md")],
	"/work/notes": [entry("/work/notes", "a.md")],
};
const REPOSITORIES = new Set(["/work/app"]);

/** `/work/app`'s status: a modified file, an untracked one, a deleted one, two ignored entries. */
const APP_STATUS: RepoRead = {
	kind: "repository",
	root: "/work/app" as FolderPath,
	entries: [
		{ path: "src/app.ts", change: "modified", staged: false },
		{ path: "new.txt", change: "untracked", staged: false },
		{ path: "gone.txt", change: "deleted", staged: false },
		{ path: "node_modules/", change: "ignored", staged: false },
		{ path: ".DS_Store", change: "ignored", staged: false },
	],
	nested: [],
	cut: false,
};

let page: PageStandIns | undefined;
afterEach(async () => {
	await page?.close(context);
	page = undefined;
});

/** The stand-ins: the folders' listings, `Files` as `reach` says, and each folder's repository status. */
async function opened(reach: FilesReach = { kind: "use" }) {
	const lists = new Map(
		Object.entries(FOLDERS).map(([path, rows], at) => [path, standInRows(`folder-${at}`, FolderEntryOrder, rows)]),
	);
	const statuses = new Map<string, ReturnType<typeof standInValue<RepoRead>>>([
		["/work/app", standInValue<RepoRead>(APP_STATUS)],
		["/work", standInValue<RepoRead>({ kind: "none" })],
	]);
	const refused = () => Promise.reject(new Error("not served"));
	// What the view asked read again: listings and repository statuses, by path.
	const asked = { listings: [] as string[], statuses: [] as string[] };
	const files: StandIn = {
		serve: (host) =>
			host.serve(
				Files,
				() => ({
					home: constant({ kind: "found" as const, home: "/work", scratch: "/tmp" } as never),
					access: constant(reach),
					refresh: refused,
					folder: refused,
					makeFolder: refused,
					nearestFolder: refused,
					info: refused,
					search: refused,
					complete: refused,
					read: refused,
					download: refused,
					page: refused,
					upload: refused,
					attach: refused,
					entry: async ({ folder, name }) =>
						name === ".git" && REPOSITORIES.has(folder)
							? {
									kind: "present" as const,
									entry: { ...entry(folder, name, "directory"), bucket: undefined } as never,
								}
							: { kind: "absent" as const },
				}),
				{ admit: () => constant(allow({ access: reach.kind })) },
			),
	};
	const listing: StandIn = {
		serve: (host) =>
			host.serve(
				FolderListing,
				({ path }, _principal, _admitted, self) => {
					const rows = lists.get(path);
					return {
						entries:
							rows === undefined
								? standInRows("none", FolderEntryOrder, []).list(self, "entries").value
								: rows.list(self, "entries").value,
						status: constant({ kind: "read" as const, count: rows?.rows.length ?? 0 }),
						more: refused,
						refresh: async () => {
							asked.listings.push(path);
							return null;
						},
					};
				},
				{ admit: () => constant(allow({ access: reach.kind })) },
			),
	};
	const status: StandIn = {
		serve: (host) =>
			host.serve(
				RepoStatus,
				({ folder }, _principal, _admitted, self) => ({
					status: (statuses.get(folder)?.watch(self) ??
						constant({ kind: "none" as const })) as Watchable<RepoRead>,
					refresh: async () => {
						asked.statuses.push(folder);
						return null;
					},
				}),
				{ admit: () => constant(allow({ access: reach.kind })) },
			),
	};
	page = await pageStandIns({ serve: [...lists.values(), files, listing, status] }, context);
	return { page, statuses, asked };
}

/** A row by its path. */
const row = (path: string): HTMLElement | null => document.querySelector(`[data-amp-files-entry="${path}"]`);
const attr = (path: string, name: string): string | null | undefined => row(path)?.getAttribute(name);
const tool = (name: string): HTMLButtonElement | null => document.querySelector(`[data-amp-files-tool="${name}"]`);

it("draws a repository's rows with git's kinds and letters, a deleted file struck in its folder", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.equal(attr("/work/app/new.txt", "data-amp-git"), "added"));
	assert.equal(attr("/work/app/src", "data-amp-git"), "modified", "a folder holding a modified file");
	assert.equal(row("/work/app/src")?.querySelector("[data-amp-git-badge]")?.textContent, "M");
	assert.equal(row("/work/app/new.txt")?.querySelector("[data-amp-git-badge]")?.textContent, "A");
	assert.equal(attr("/work/app/keep.txt", "data-amp-git"), null, "a clean file");
	assert.equal(row("/work/app/keep.txt")?.querySelector("[data-amp-git-badge]"), null);
	assert.equal(attr("/work/app/gone.txt", "data-amp-git"), "deleted", "listed though no longer on disk");
	assert.equal(attr("/work/app/gone.txt", "data-amp-ghost"), "");
	assert.equal(row("/work/app/gone.txt")?.querySelector("[data-amp-git-badge]")?.textContent, "D");
	const names = [...document.querySelectorAll("[data-amp-files-name]")].map((each) =>
		each.getAttribute("data-amp-files-name"),
	);
	assert.deepEqual(names, ["docs", "src", "gone.txt", "keep.txt", "new.txt"], "folders first, a ghost in its place");
	assert.equal(document.querySelectorAll("[data-amp-root]").length, 0, "one root: its entries are the top rows");
});

it("hides ignored rows until the toolbar shows them, dimmed", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(tool("show-ignored") !== null, "the toggle, as a folder holds ignored entries"));
	assert.ok(row("/work/app/node_modules") === null, "ignored: hidden at first");
	assert.ok(row("/work/app/.DS_Store") === null);
	await page.user.click(tool("show-ignored") as HTMLButtonElement);
	await waitFor(() => assert.equal(attr("/work/app/node_modules", "data-amp-ignored"), ""));
	assert.equal(attr("/work/app/.DS_Store", "data-amp-ignored"), "");
	assert.equal(attr("/work/app/keep.txt", "data-amp-ignored"), null);
	assert.ok(tool("hide-ignored") !== null, "worded as what it does next");
	await page.user.click(tool("hide-ignored") as HTMLButtonElement);
	await waitFor(() => assert.ok(row("/work/app/node_modules") === null));
});

it("opens a folder in place, its rows coloured, and folds every folder with Collapse All", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/src") !== null));
	assert.equal(tool("collapse-all")?.disabled, true, "nothing open");
	await page.user.click(row("/work/app/src") as HTMLElement);
	await waitFor(() => assert.equal(attr("/work/app/src/app.ts", "data-amp-git"), "modified"));
	assert.equal(attr("/work/app/src/util.ts", "data-amp-git"), null);
	assert.equal(attr("/work/app/src", "aria-expanded"), "true");
	assert.equal(tool("collapse-all")?.disabled, false);
	await page.user.click(tool("collapse-all") as HTMLButtonElement);
	await waitFor(() => assert.ok(row("/work/app/src/app.ts") === null));
	assert.equal(attr("/work/app/src", "aria-expanded"), "false");
});

it("follows the repository's status as it changes", async () => {
	const { page, statuses } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.equal(attr("/work/app/keep.txt", "data-amp-git"), null));
	statuses.get("/work/app")?.set({
		...APP_STATUS,
		entries: [{ path: "keep.txt", change: "renamed", staged: true }],
	});
	await waitFor(() => assert.equal(attr("/work/app/keep.txt", "data-amp-git"), "renamed"));
	assert.equal(attr("/work/app/new.txt", "data-amp-git"), null, "committed meanwhile");
	assert.ok(row("/work/app/gone.txt") === null, "the deletion committed: no longer listed");
});

it("makes each repository in the session's folder a root of its own, the roots in their names' order", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work" machine={machine} workspace={workspace} />);
	const roots = () =>
		[...document.querySelectorAll("[data-amp-root]")].map((each) => each.getAttribute("data-amp-files-name"));
	// By name, the session's folder among them.
	await waitFor(() => assert.deepEqual(roots(), ["app", "work"]));
	assert.equal(tool("new-file")?.disabled, true, "several roots and none picked: nowhere to make a file");
	assert.ok(tool("upload") === null, "no Upload File among several roots, as Amp");
	await page.user.click(document.querySelectorAll("[data-amp-root]")[0] as HTMLElement);
	await waitFor(() => assert.equal(document.querySelectorAll('[data-amp-files-entry="/work/app/new.txt"]').length, 1));
	assert.equal(tool("new-file")?.disabled, false, "a root picked: its folder");
	await page.user.click(document.querySelectorAll("[data-amp-root]")[1] as HTMLElement);
	await waitFor(() => assert.ok(row("/work/todo.md") !== null));
	// The repository's folder in the session's: its own rows plain, its git shown under its own root.
	const appRows = document.querySelectorAll('[data-amp-files-entry="/work/app"]');
	assert.equal(appRows.length, 2, "a root's row and the folder's row");
	assert.equal(attr("/work/todo.md", "data-amp-git"), null, "the session's folder is in no repository");
});

it("fills the row picked last as current, a folder's too", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/src") !== null));
	assert.equal(document.querySelectorAll("[data-amp-selected]").length, 0, "nothing picked yet");
	await page.user.click(row("/work/app/src") as HTMLElement);
	await waitFor(() => assert.equal(attr("/work/app/src", "data-amp-selected"), ""));
	await page.user.click(row("/work/app/keep.txt") as HTMLElement);
	await waitFor(() => assert.equal(attr("/work/app/keep.txt", "data-amp-selected"), ""));
	assert.equal(attr("/work/app/src", "data-amp-selected"), null, "one row at a time");
});

it("shows an open folder listing one folder alone as one row with it, its rows under it", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/docs") !== null));
	await page.user.click(row("/work/app/docs") as HTMLElement);
	await waitFor(() => assert.ok(row("/work/app/docs/guides/start.md") !== null));
	const compacted = row("/work/app/docs/guides");
	assert.equal(compacted?.getAttribute("data-amp-files-name"), "docs/guides");
	assert.equal(compacted?.textContent, "docs/guides");
	assert.equal(compacted?.getAttribute("aria-expanded"), "true");
	assert.ok(row("/work/app/docs") === null, "the two folders are one row");
	await page.user.click(compacted as HTMLElement);
	await waitFor(() => assert.ok(row("/work/app/docs/guides/start.md") === null));
	assert.equal(attr("/work/app/docs", "data-amp-files-name"), "docs", "folded: the first folder alone");
});

it("reads a root's shown folders again when its repository's status changes", async () => {
	const { page, statuses, asked } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/src") !== null));
	await page.user.click(row("/work/app/src") as HTMLElement);
	await waitFor(() => assert.ok(row("/work/app/src/app.ts") !== null));
	assert.deepEqual(asked.listings, [], "nothing read again before a change");
	statuses.get("/work/app")?.set({ ...APP_STATUS, entries: [] });
	await waitFor(() => assert.deepEqual(asked.listings.toSorted(), ["/work/app", "/work/app/src"]));
});

it("reads the statuses again when the window regains the focus", async () => {
	const { page, asked } = await opened();
	page.render(<FilesView folder="/work" machine={machine} workspace={workspace} />);
	// Both statuses in: the repository's colours drawn, the session's folder's read too.
	await waitFor(() => assert.equal(attr("/work/app", "data-amp-git"), "modified"));
	await waitFor(() => assert.ok(document.querySelectorAll("[data-amp-root]").length === 2));
	assert.deepEqual(asked.statuses, []);
	window.dispatchEvent(new Event("focus"));
	await waitFor(() => assert.deepEqual(asked.statuses.toSorted(), ["/work", "/work/app"]));
});

it("says a repository's status couldn't be read, with Retry", async () => {
	const { page, statuses, asked } = await opened();
	statuses.get("/work/app")?.set({ kind: "failed", details: "git is not installed on this machine" });
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	const notice = () => document.querySelector('[data-amp-files-git-failed="/work/app"]');
	await waitFor(() => assert.ok(notice()?.textContent?.includes("git is not installed on this machine")));
	assert.equal(attr("/work/app/src", "data-amp-git"), null, "no colours");
	await page.user.click(page.screen.getByRole("button", { name: "Retry" }));
	await waitFor(() => assert.deepEqual(asked.statuses, ["/work/app"]));
	statuses.get("/work/app")?.set(APP_STATUS);
	await waitFor(() => assert.ok(notice() === null));
	assert.equal(attr("/work/app/src", "data-amp-git"), "modified");
});

it("forgets a row picked once it is no longer drawn", async () => {
	const { page } = await opened();
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/src") !== null));
	await page.user.click(row("/work/app/src") as HTMLElement);
	await waitFor(() => assert.ok(row("/work/app/src/app.ts") !== null));
	await page.user.click(row("/work/app/src/app.ts") as HTMLElement);
	await waitFor(() => assert.equal(attr("/work/app/src/app.ts", "data-amp-selected"), ""));
	await page.user.click(tool("collapse-all") as HTMLButtonElement);
	await waitFor(() => assert.ok(row("/work/app/src/app.ts") === null));
	await page.user.click(row("/work/app/src") as HTMLElement);
	await waitFor(() => assert.ok(row("/work/app/src/app.ts") !== null));
	assert.equal(attr("/work/app/src", "data-amp-selected"), "", "the folder pressed, the file forgotten");
	assert.equal(attr("/work/app/src/app.ts", "data-amp-selected"), null);
});

it("gives a reader with Read alone no writing tools", async () => {
	const { page } = await opened({ kind: "read", folders: ["/work/app"] });
	page.render(<FilesView folder="/work/app" machine={machine} workspace={workspace} />);
	await waitFor(() => assert.ok(row("/work/app/src") !== null));
	assert.ok(tool("new-file") === null && tool("new-folder") === null && tool("upload") === null);
	assert.ok(tool("collapse-all") !== null);
	assert.ok(document.querySelector("[data-amp-files-upload-input]") === null);
});
