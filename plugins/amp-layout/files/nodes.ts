// The Files view's tree as rows (Elanor's `FileTree` nodes), made of the folders' listings and their repositories'
// states: pure, so a test feeds it listings. As Amp's file tree (`Gr`, `gr`): the roots are rows of their own when
// there are several (the session's folder and each repository in it), else the one root's entries are the top rows;
// each row carries its git state (`row-status.ts`); a folder lists what git says was deleted beside what is on disk
// (struck through; a folder holding only deleted files never opens); folders come first, then names in the locale's
// order. Ignored rows are left out until the person shows them, but for a folder where every entry is ignored and the
// folders holding the open file. An open folder listing one folder alone is one row with it (`a / b`, Amp's
// compaction): the view opens that folder too (`opening`). A row's id is its root's and its path's: one folder can show
// in two roots (a repository is a root of its own and a folder of the session's).

import { appendedPath, pathBelow } from "@earendil-works/pi-roam/v1";
import type { FolderEntry } from "@earendil-works/pi-roam/v1/files";
import type { FolderView, ListingCalls } from "./listings.ts";
import { ghostsIn, type RepoIndex, type RowGit, rowGit } from "./row-status.ts";
import type { Upload } from "./uploads.ts";

/** A root of the tree: a folder and the name its row shows. */
export type Root = { readonly path: string; readonly name: string };

/** A root's repository as read: its root's full path and its entries arranged (none: in no repository, or not yet). */
export type RootGit = { readonly root: string; readonly index: RepoIndex };

/** An entry's row: on disk, or listed from git's deleted entries (`ghost`); a root's row is `top`. */
export type EntryNode = {
	readonly kind: "entry";
	/** The first folder's of a compacted row. */
	readonly id: string;
	/** Its names joined by `/`: what type-ahead finds. */
	readonly name: string;
	/** The names it shows: one, or a compacted row's folders, `a / b`. */
	readonly segments: readonly string[];
	/** The entry it stands for: a compacted row's last folder. */
	readonly path: string;
	/** The root it shows under. */
	readonly root: string;
	readonly type: FolderEntry["kind"];
	readonly git: RowGit;
	readonly ghost: boolean;
	readonly top: boolean;
	/** A folder's rows (empty while folded); none for a file or a folder no longer on disk. */
	readonly children?: readonly FilesNode[];
};

/** A new entry's name being typed (New File, New Folder), first in its folder. */
export type NewEntry = { readonly folder: string; readonly root: string; readonly type: "file" | "directory" };

/**
 * A row of the tree: an entry, a folder still loading, a folder's failure, a folder's More, a new entry's name being
 * typed, an upload under way (first in its folder until it landed).
 */
export type FilesNode =
	| EntryNode
	| { readonly kind: "new"; readonly id: string; readonly name: string; readonly entry: NewEntry }
	| { readonly kind: "upload"; readonly id: string; readonly name: string; readonly upload: Upload }
	| { readonly kind: "loading"; readonly id: string; readonly name: string }
	| {
			readonly kind: "failed";
			readonly id: string;
			readonly name: string;
			readonly text: string;
			readonly calls: ListingCalls | undefined;
	  }
	| { readonly kind: "more"; readonly id: string; readonly name: string; readonly calls: ListingCalls };

/** A row's id: its root's path for a root's row, else its root's and its own. */
export function rowId(root: string, path: string): string {
	return root === path ? root : `${root}\n${path}`;
}

/** The path a row's id names. */
export function pathOfId(id: string): string {
	const cut = id.indexOf("\n");
	return cut < 0 ? id : id.slice(cut + 1);
}

/** The root a row's id names. */
function rootOfId(id: string): string {
	const cut = id.indexOf("\n");
	return cut < 0 ? id : id.slice(0, cut);
}

/**
 * The folders the tree lists with `expanded` open (ids): each root shown (all of them while it is the only one, else
 * each open), then each open folder whose folders between it and its root are all open; each once.
 */
export function shownFolders(roots: readonly Root[], expanded: ReadonlySet<string>): readonly string[] {
	const single = roots.length === 1;
	const shown = new Set<string>();
	const open = new Set(roots.filter((root) => single || expanded.has(root.path)).map((root) => root.path));
	for (const root of open) shown.add(root);
	for (const id of expanded) {
		const root = rootOfId(id);
		const path = pathOfId(id);
		if (!open.has(root) || root === path) continue;
		const below = pathBelow(root, path);
		if (below === undefined || below.length === 0) continue;
		let folder = root;
		let reached = true;
		for (const name of below.slice(0, -1)) {
			folder = appendedPath(folder, name) ?? folder;
			if (!expanded.has(rowId(root, folder))) {
				reached = false;
				break;
			}
		}
		if (reached) shown.add(path);
	}
	return [...shown];
}

/** What the tree is made of. */
export type TreeInput = {
	readonly roots: readonly Root[];
	readonly listings: ReadonlyMap<string, FolderView>;
	/** Each root's repository, by the root's path. */
	readonly gits: ReadonlyMap<string, RootGit>;
	readonly expanded: ReadonlySet<string>;
	readonly showIgnored: boolean;
	/** The open file's path: the folders holding it show though ignored. */
	readonly current: string | undefined;
	/** The new entry being named, if any. */
	readonly creating: NewEntry | undefined;
	readonly uploads: readonly Upload[];
	/** The words of a loading row and of More. */
	readonly loading: string;
	readonly more: string;
};

/**
 * The tree's rows, whether any folder listed holds an ignored entry (Amp shows its toggle only then), and the folders
 * to open with the one open folder above them that lists them alone (a compacted row's next step).
 */
export type Tree = {
	readonly nodes: readonly FilesNode[];
	readonly ignoredSeen: boolean;
	readonly opening: readonly string[];
};

const CLEAN: RowGit = { mark: undefined, ignored: false };

/** An entry before it is a row: on disk or a ghost, with its git state. */
type Listed = {
	readonly name: string;
	readonly path: string;
	readonly type: FolderEntry["kind"];
	readonly ghost: boolean;
	readonly git: RowGit;
};

/** The tree `input` makes (see the file's head). */
export function treeOf(input: TreeInput): Tree {
	const { roots, gits, expanded } = input;
	let ignoredSeen = false;
	const opening: string[] = [];
	const gitOf = (root: string, path: string, folder: boolean): RowGit => {
		const git = gits.get(root);
		const relative = git === undefined ? undefined : pathBelow(git.root, path);
		return git === undefined || relative === undefined ? CLEAN : rowGit(git.index, relative.join("/"), folder);
	};
	const holdsCurrent = (path: string) => input.current !== undefined && pathBelow(path, input.current) !== undefined;
	const firstIn = (folder: string, root: string): FilesNode[] => {
		const first: FilesNode[] = [];
		const { creating } = input;
		if (creating !== undefined && creating.folder === folder && creating.root === root)
			first.push({ kind: "new", id: `new:${rowId(root, folder)}`, name: "", entry: creating });
		for (const upload of input.uploads)
			if (upload.folder === folder)
				first.push({ kind: "upload", id: `upload:${upload.id}`, name: upload.name, upload });
		return first;
	};
	const childrenOf = (folder: string, root: string): readonly FilesNode[] => {
		const view = input.listings.get(folder);
		if (view === undefined) return NONE;
		const rows = firstIn(folder, root);
		switch (view.kind) {
			case "loading":
				rows.push({ kind: "loading", id: `loading:${rowId(root, folder)}`, name: input.loading });
				return rows;
			case "failed":
				rows.push({
					kind: "failed",
					id: `failed:${rowId(root, folder)}`,
					name: folder,
					text: view.text,
					calls: view.calls,
				});
				return rows;
			case "listed": {
				for (const entry of shownIn(folder, view.rows, root)) rows.push(entryNode(entry, root, false));
				if (view.more)
					rows.push({ kind: "more", id: `more:${rowId(root, folder)}`, name: input.more, calls: view.calls });
				return rows;
			}
		}
	};
	const listedIn = (folder: string, rows: readonly FolderEntry[], root: string): readonly Listed[] => {
		const listed: Listed[] = rows.map((row) => ({
			name: row.name,
			path: row.path,
			type: row.kind,
			ghost: false,
			git: gitOf(root, row.path, row.kind === "directory"),
		}));
		const git = gits.get(root);
		const relative = git === undefined ? undefined : pathBelow(git.root, folder);
		if (git !== undefined && relative !== undefined) {
			const names = new Set(rows.map((row) => row.name));
			for (const [name, kind] of ghostsIn(git.index, relative.join("/"))) {
				const path = appendedPath(folder, name);
				if (names.has(name) || path === undefined) continue;
				listed.push({ name, path, type: kind, ghost: true, git: gitOf(root, path, kind === "directory") });
			}
		}
		// Amp's order, not the listing's (Pi's sorts names by code unit: `README.md` before `a.ts`).
		return listed.sort(byAmpOrder);
	};
	/** What folder `folder` lists of `rows` as the person shows them (ignored entries left out or not). */
	const shownIn = (folder: string, rows: readonly FolderEntry[], root: string): readonly Listed[] => {
		const listed = listedIn(folder, rows, root);
		if (listed.some((entry) => entry.git.ignored)) ignoredSeen = true;
		return input.showIgnored ? listed : withoutIgnored(listed, holdsCurrent);
	};
	/** The one folder open folder `folder` lists, if that is all it lists (a step of Amp's compaction, `qr`). */
	const onlyFolderIn = (folder: string, root: string): Listed | undefined => {
		const view = input.listings.get(folder);
		if (view?.kind !== "listed" || view.more) return undefined;
		const [only, ...others] = shownIn(folder, view.rows, root);
		return only !== undefined && others.length === 0 && only.type === "directory" && !only.ghost ? only : undefined;
	};
	const entryNode = (entry: Listed, root: string, top: boolean): EntryNode => {
		const id = rowId(root, entry.path);
		const node = {
			kind: "entry" as const,
			id,
			name: entry.name,
			segments: [entry.name],
			path: entry.path,
			root,
			type: entry.type,
			git: entry.git,
			ghost: entry.ghost,
			top,
		};
		if (entry.type !== "directory" || entry.ghost) return node;
		if (!expanded.has(id)) return { ...node, children: NONE };
		// An open folder listing one folder alone shows as one row with it, `a / b`, the last one's rows under it (Amp's
		// compaction, at most 16 deep); that folder opens with it.
		let last = entry;
		const segments = [entry.name];
		while (segments.length < COMPACT_MAX) {
			const only = onlyFolderIn(last.path, root);
			if (only === undefined) break;
			const step = rowId(root, only.path);
			if (!expanded.has(step)) {
				opening.push(step);
				break;
			}
			last = only;
			segments.push(only.name);
		}
		return {
			...node,
			name: segments.join("/"),
			segments,
			path: last.path,
			git: last.git,
			children: childrenOf(last.path, root),
		};
	};
	if (roots.length === 1 && roots[0] !== undefined) {
		const only = roots[0];
		return { nodes: childrenOf(only.path, only.path), ignoredSeen, opening };
	}
	const nodes = roots.map((root) =>
		entryNode(
			{ name: root.name, path: root.path, type: "directory", ghost: false, git: gitOf(root.path, root.path, true) },
			root.path,
			true,
		),
	);
	return { nodes, ignoredSeen, opening };
}

/** The most folders one compacted row joins (Amp's). */
const COMPACT_MAX = 16;

const NONE: readonly FilesNode[] = [];

/**
 * `listed` without its ignored entries, but for those holding the open file (`holdsCurrent`); all of them where every
 * one is ignored (Amp's rule: a folder never shows empty for its ignored entries alone).
 */
function withoutIgnored(listed: readonly Listed[], holdsCurrent: (path: string) => boolean): readonly Listed[] {
	const kept = listed.filter((entry) => !entry.git.ignored || holdsCurrent(entry.path));
	return kept.length === 0 ? listed : kept;
}

/** Amp's order in a folder: folders first, then names in the locale's order. */
function byAmpOrder(a: Listed, b: Listed): number {
	const folderA = a.type === "directory";
	const folderB = b.type === "directory";
	if (folderA !== folderB) return folderA ? -1 : 1;
	return compareNames(a.name, b.name);
}

/** Two names in the locale's order, as `localeCompare` sorts them (Amp's `ei`): one collator for every sort. */
export const compareNames: (a: string, b: string) => number = new Intl.Collator().compare;
