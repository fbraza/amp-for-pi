// The Files view's rows, pure (`files/nodes.ts`): which folders are listed for what is open, a repository's folder
// plain in its outer root, a folder of deleted files that never opens, Amp's rules for ignored rows (a folder of only
// ignored entries shows them; the folders holding the open file show though ignored), and the new entry's and the
// uploads' rows first in their folder.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { FolderEntry } from "@earendil-works/pi-roam/v1/files";
import type { FolderView, ListingCalls } from "../files/listings.ts";
import { type FilesNode, type RootGit, rowId, shownFolders, type TreeInput, treeOf } from "../files/nodes.ts";
import { indexRepo } from "../files/row-status.ts";

const calls = {} as ListingCalls;
const entry = (path: string, kind: FolderEntry["kind"] = "file"): FolderEntry => ({
	name: path.slice(path.lastIndexOf("/") + 1),
	path,
	kind,
	size: 0,
	modified: 0 as EpochMs,
	bucket: kind === "directory" ? 0 : 1,
});
const listed = (...rows: FolderEntry[]): FolderView => ({ kind: "listed", rows, more: false, calls });

const base: TreeInput = {
	roots: [{ path: "/r", name: "r" }],
	listings: new Map(),
	gits: new Map(),
	expanded: new Set(),
	showIgnored: false,
	current: undefined,
	creating: undefined,
	uploads: [],
	loading: "Loading…",
	more: "More…",
};

/** The rows as `<kind>:<name>[git]` lines, nested ones indented. */
function lines(nodes: readonly FilesNode[], depth = 0): string[] {
	return nodes.flatMap((node) => {
		const pad = "  ".repeat(depth);
		if (node.kind !== "entry") return [`${pad}${node.kind}`];
		const git = node.git.ignored ? " ignored" : node.git.mark === undefined ? "" : ` ${node.git.mark}`;
		const own = `${pad}${node.name}${git}${node.ghost ? " ghost" : ""}${node.children === undefined && node.type === "directory" ? " shut" : ""}`;
		return [own, ...lines(node.children ?? [], depth + 1)];
	});
}

describe("shownFolders", () => {
	const roots = [
		{ path: "/w", name: "w" },
		{ path: "/w/app", name: "app" },
	];
	it("lists open roots and the open folders reached from them", () => {
		const open = new Set(["/w", rowId("/w", "/w/a"), rowId("/w", "/w/a/b"), rowId("/w", "/w/x/y")]);
		assert.deepEqual(shownFolders(roots, open), ["/w", "/w/a", "/w/a/b"], "x is shut: y isn't reached");
		assert.deepEqual(shownFolders(roots, new Set([rowId("/w/app", "/w/app/src")])), [], "its root is shut");
	});
	it("lists the one root always", () => {
		assert.deepEqual(shownFolders([{ path: "/r", name: "r" }], new Set()), ["/r"]);
	});
});

describe("treeOf", () => {
	it("shows a repository of its own plain in its outer root, and roots as rows of their own", () => {
		const gits = new Map<string, RootGit>([
			["/w", { root: "/w", index: indexRepo([{ path: "app/", change: "untracked", staged: false }], ["app"]) }],
			["/w/app", { root: "/w/app", index: indexRepo([{ path: "a.ts", change: "modified", staged: false }], []) }],
		]);
		const tree = treeOf({
			...base,
			roots: [
				{ path: "/w", name: "w" },
				{ path: "/w/app", name: "app" },
			],
			listings: new Map([
				["/w", listed(entry("/w/app", "directory"))],
				["/w/app", listed(entry("/w/app/a.ts"))],
			]),
			gits,
			expanded: new Set(["/w", "/w/app"]),
		});
		assert.deepEqual(lines(tree.nodes), ["w", "  app", "app modified", "  a.ts modified"]);
	});

	it("lists a folder of deleted files shut, struck as a ghost, beside what is on disk", () => {
		const index = indexRepo(
			[
				{ path: "old/a.ts", change: "deleted", staged: false },
				{ path: "b.ts", change: "deleted", staged: false },
			],
			[],
		);
		const tree = treeOf({
			...base,
			listings: new Map([["/r", listed(entry("/r/src", "directory"), entry("/r/c.ts"))]]),
			gits: new Map([["/r", { root: "/r", index }]]),
		});
		assert.deepEqual(lines(tree.nodes), ["old deleted ghost shut", "src", "b.ts deleted ghost", "c.ts"]);
	});

	it("leaves ignored rows out, but a folder's only entries and the folders holding the open file", () => {
		const index = indexRepo(
			[
				{ path: "node_modules/", change: "ignored", staged: false },
				{ path: "dist/", change: "ignored", staged: false },
				{ path: "logs/", change: "ignored", staged: false },
			],
			[],
		);
		const input: TreeInput = {
			...base,
			listings: new Map([
				[
					"/r",
					listed(
						entry("/r/dist", "directory"),
						entry("/r/logs", "directory"),
						entry("/r/node_modules", "directory"),
						entry("/r/a.ts"),
					),
				],
				["/r/logs", listed(entry("/r/logs/x.log"))],
			]),
			gits: new Map([["/r", { root: "/r", index }]]),
			expanded: new Set([rowId("/r", "/r/logs")]),
			current: "/r/dist/out.js",
		};
		const hidden = treeOf(input);
		assert.equal(hidden.ignoredSeen, true);
		assert.deepEqual(lines(hidden.nodes), ["dist ignored", "a.ts"], "dist holds the open file");
		assert.deepEqual(lines(treeOf({ ...input, showIgnored: true }).nodes), [
			"dist ignored",
			"logs ignored",
			"  x.log ignored",
			"node_modules ignored",
			"a.ts",
		]);
		const only = treeOf({ ...input, listings: new Map([["/r", listed(entry("/r/node_modules", "directory"))]]) });
		assert.deepEqual(
			lines(only.nodes),
			["node_modules ignored"],
			"a folder never shows empty for ignored entries alone",
		);
	});

	it("compacts an open folder listing one folder alone with it, and asks that folder opened", () => {
		const listings = new Map([
			["/r", listed(entry("/r/a", "directory"), entry("/r/z.ts"))],
			["/r/a", listed(entry("/r/a/b", "directory"))],
			["/r/a/b", listed(entry("/r/a/b/c", "directory"))],
			["/r/a/b/c", listed(entry("/r/a/b/c/x.ts"), entry("/r/a/b/c/y.ts"))],
		]);
		const half = treeOf({ ...base, listings, expanded: new Set([rowId("/r", "/r/a")]) });
		assert.deepEqual(
			lines(half.nodes),
			["a", "  b", "z.ts"],
			"b not open yet: a shows as it is, until the view opens b",
		);
		assert.deepEqual(half.opening, [rowId("/r", "/r/a/b")]);
		const whole = treeOf({
			...base,
			listings,
			expanded: new Set([rowId("/r", "/r/a"), rowId("/r", "/r/a/b"), rowId("/r", "/r/a/b/c")]),
		});
		assert.deepEqual(lines(whole.nodes), ["a/b/c", "  x.ts", "  y.ts", "z.ts"]);
		const row = whole.nodes[0];
		assert.ok(row?.kind === "entry");
		assert.equal(row.id, rowId("/r", "/r/a"), "the first folder's id: folding it folds the row");
		assert.equal(row.path, "/r/a/b/c", "the last folder: where its menu and drag act");
		assert.deepEqual(row.segments, ["a", "b", "c"]);
		assert.deepEqual(whole.opening, []);
		const shut = treeOf({ ...base, listings, expanded: new Set([rowId("/r", "/r/a/b")]) });
		assert.deepEqual(lines(shut.nodes), ["a", "z.ts"], "a folded: no compaction");
	});

	it("never compacts a folder listing a file too, or a ghost", () => {
		const index = indexRepo([{ path: "a/gone/x.ts", change: "deleted", staged: false }], []);
		const tree = treeOf({
			...base,
			listings: new Map([
				["/r", listed(entry("/r/a", "directory"), entry("/r/b", "directory"))],
				["/r/a", listed()],
				["/r/b", listed(entry("/r/b/c", "directory"), entry("/r/b/d.ts"))],
			]),
			gits: new Map([["/r", { root: "/r", index }]]),
			expanded: new Set([rowId("/r", "/r/a"), rowId("/r", "/r/b")]),
		});
		assert.deepEqual(lines(tree.nodes), ["a deleted", "  gone deleted ghost shut", "b", "  c", "  d.ts"]);
		assert.deepEqual(tree.opening, []);
	});

	it("sorts every folder as Amp does, folders first then names in the locale's order, a ghost or not", () => {
		// Pi's listing sorts by code unit: capitals before small letters.
		const tree = treeOf({
			...base,
			listings: new Map([
				[
					"/r",
					listed(
						entry("/r/Zeta", "directory"),
						entry("/r/beta", "directory"),
						entry("/r/.gitignore"),
						entry("/r/AGENTS.md"),
						entry("/r/LICENSE"),
						entry("/r/README.md"),
						entry("/r/a.ts"),
						entry("/r/biome.json"),
					),
				],
			]),
		});
		assert.deepEqual(lines(tree.nodes), [
			"beta",
			"Zeta",
			".gitignore",
			"a.ts",
			"AGENTS.md",
			"biome.json",
			"LICENSE",
			"README.md",
		]);
	});

	it("puts the new entry's row, then the uploads, first in their folder", () => {
		const tree = treeOf({
			...base,
			listings: new Map([["/r", listed(entry("/r/a.ts"))]]),
			creating: { folder: "/r", root: "/r", type: "file" },
			uploads: [{ id: 1, folder: "/r", name: "up.png", size: 3, state: { kind: "checking" } }],
		});
		assert.deepEqual(lines(tree.nodes), ["new", "upload", "a.ts"]);
	});
});
