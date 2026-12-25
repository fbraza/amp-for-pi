// What a Files row shows of git, as Amp's file tree does (its `changedFileStatuses`, `Ha` and `pr`): pure, keyed by the
// row's path relative to the repository's root (`/`-separated, git's form, `""` the root itself). Amp draws four kinds
// (`markOf`: an untracked, copied or added file is added, a deleted one deleted, a renamed one renamed, anything else
// modified); a folder takes the kind every changed entry below it shares, modified where they differ. An untracked or
// ignored folder git reports whole (`--untracked-files=normal`, `--ignored=matching`) gives its kind to everything
// below it. A folder that is a repository of its own (`nested`) is shown plain with all below it: its outer
// repository sees it as one untracked folder. A file git reports deleted is no longer on disk: Amp lists it in its
// folder all the same, struck through, and a folder holding only deleted files as a folder that no longer opens
// (`ghostsIn`).

import type { GitChange, GitEntry } from "../contract.ts";

/** What Amp draws of a change (its `changeType` folded by `Qs`): a letter badge and a colour each. */
export type GitMark = "added" | "deleted" | "modified" | "renamed";

/** Amp's kind for `change`; none for `ignored`, which a row draws dimmed instead. */
export function markOf(change: GitChange): GitMark | undefined {
	switch (change) {
		case "added":
		case "copied":
		case "untracked":
			return "added";
		case "deleted":
		case "renamed":
			return change;
		case "ignored":
			return undefined;
		default:
			return "modified";
	}
}

/** Two kinds of entries below one folder: the same kind, else modified (Amp's `Ha`). */
function merged(held: GitMark | undefined, mark: GitMark): GitMark {
	return held === undefined || held === mark ? mark : "modified";
}

/** What the tree lists for an entry no longer on disk: its name and whether it was a file or a folder above one. */
export type Ghost = { readonly name: string; readonly kind: "file" | "directory" };

/** A repository's entries arranged for the rows: each row's lookup walks its own path, never the entries. */
export type RepoIndex = {
	/** A file's or a whole folder's own kind, by path. */
	readonly own: ReadonlyMap<string, GitMark>;
	/** Folders reported whole (untracked): everything below takes their kind. */
	readonly whole: ReadonlyMap<string, GitMark>;
	/** Ignored files and folders (an ignored folder's entries too). */
	readonly ignored: ReadonlySet<string>;
	/** A folder's kind from what changed below it, the root's at `""`. */
	readonly held: ReadonlyMap<string, GitMark>;
	/** Folders that are repositories of their own. */
	readonly nested: ReadonlySet<string>;
	/** What no longer on disk each folder lists, by folder and name. */
	readonly ghosts: ReadonlyMap<string, ReadonlyMap<string, Ghost["kind"]>>;
};

/** `entries` and `nested` of a repository read arranged for its rows (see `RepoIndex`). */
export function indexRepo(entries: readonly GitEntry[], nested: readonly string[]): RepoIndex {
	const own = new Map<string, GitMark>();
	const whole = new Map<string, GitMark>();
	const ignored = new Set<string>();
	const held = new Map<string, GitMark>();
	const repositories = new Set(nested);
	const ghosts = new Map<string, Map<string, Ghost["kind"]>>();
	for (const entry of entries) {
		const folder = entry.path.endsWith("/");
		const path = folder ? entry.path.slice(0, -1) : entry.path;
		if (path === "" || repositories.has(path)) continue;
		const mark = markOf(entry.change);
		if (mark === undefined) {
			ignored.add(path);
			continue;
		}
		own.set(path, mark);
		if (folder) whole.set(path, mark);
		for (const above of foldersAbove(path)) held.set(above, merged(held.get(above), mark));
		if (mark === "deleted") addGhosts(ghosts, path);
	}
	return { own, whole, ignored, held, nested: repositories, ghosts };
}

/** The folders above `path`, the root (`""`) first: `a/b/c` has `""`, `a` and `a/b`. */
function foldersAbove(path: string): string[] {
	const names = path.split("/");
	const above = [""];
	for (let at = 1; at < names.length; at++) above.push(names.slice(0, at).join("/"));
	return above;
}

/** Lists deleted file `path` in its folder, and each folder on its way in the one above it. */
function addGhosts(ghosts: Map<string, Map<string, Ghost["kind"]>>, path: string): void {
	const names = path.split("/");
	names.forEach((name, at) => {
		const folder = names.slice(0, at).join("/");
		let listed = ghosts.get(folder);
		if (listed === undefined) {
			listed = new Map();
			ghosts.set(folder, listed);
		}
		const kind = at === names.length - 1 ? "file" : "directory";
		// A folder of deleted files may share its name with a deleted file's record only in a broken status: keep the
		// first.
		if (!listed.has(name)) listed.set(name, kind);
	});
}

/** A row's git state: Amp's kind of change (none: drawn plain), and whether it is ignored (drawn dimmed). */
export type RowGit = { readonly mark: GitMark | undefined; readonly ignored: boolean };

const CLEAN: RowGit = { mark: undefined, ignored: false };
const IGNORED: RowGit = { mark: undefined, ignored: true };
const MARKED: Readonly<Record<GitMark, RowGit>> = {
	added: { mark: "added", ignored: false },
	deleted: { mark: "deleted", ignored: false },
	modified: { mark: "modified", ignored: false },
	renamed: { mark: "renamed", ignored: false },
};

/**
 * Row `path` (relative to the root, `""` the root itself) in `index`: plain inside a repository of its own; ignored
 * when it or a folder above it is; else its own kind, else a whole folder's above it, else for a folder what it holds.
 */
export function rowGit(index: RepoIndex, path: string, folder: boolean): RowGit {
	const steps = path === "" ? [] : [...foldersAbove(path).slice(1), path];
	if (steps.some((step) => index.nested.has(step))) return CLEAN;
	if (steps.some((step) => index.ignored.has(step))) return IGNORED;
	const own = index.own.get(path);
	if (own !== undefined) return MARKED[own];
	for (const step of steps) {
		const mark = index.whole.get(step);
		if (mark !== undefined) return MARKED[mark];
	}
	const held = folder ? index.held.get(path) : undefined;
	return held === undefined ? CLEAN : MARKED[held];
}

/** What folder `folder` (relative, `""` the root) lists that is no longer on disk, by name (see the file's head). */
export function ghostsIn(index: RepoIndex, folder: string): ReadonlyMap<string, Ghost["kind"]> {
	return index.ghosts.get(folder) ?? NO_GHOSTS;
}

const NO_GHOSTS: ReadonlyMap<string, Ghost["kind"]> = new Map();
