// The Files view's roots and their repositories. As Amp's Files lists a workspace's trees, each a root of its own: the
// session's folder and each folder in it that is a git repository (`useRepositories`, one `.git` answer per folder for
// the page's life, shared with the Threads list). Amp makes them the folders of a root no one sees (its
// `rootIsVirtual`), listed in its tree's order, names in the locale's order (`ei`'s `localeCompare`): so the session's
// folder stands among the repositories by its name (`amp-for-pi`, `Main Repo`, `pi-cite`, as in Amp). Each root's
// repository is the layout's `RepoStatus` of its folder, followed while the view shows (its entries arranged once per
// read, `indexRepo`), read again when the view shows again or the window regains the focus; a root in no repository is
// drawn without colours, one whose read failed too, its words and Retry above the tree.

import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { type PlainAccess, useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { useEffect, useMemo, useRef } from "react";
import { type RepoRead, RepoStatus } from "../contract.ts";
import { folderLabel } from "../shared/folder-name.ts";
import { useRepositories } from "../shared/repository.ts";
import { type FolderView, useFailureText } from "./listings.ts";
import type { Root, RootGit } from "./nodes.ts";
import { indexRepo } from "./row-status.ts";

/** No folders. */
const NONE: readonly string[] = [];

/**
 * The roots of `folder`'s tree, whose listing is `listing` (see the file's head): one array while they are the same.
 */
export function useRoots(
	workspace: WorkspaceId,
	machine: MachineId,
	folder: string,
	listing: FolderView | undefined,
): readonly Root[] {
	const rows = listing?.kind === "listed" ? listing.rows : undefined;
	const key = rows === undefined ? "" : rows.flatMap((row) => (row.kind === "directory" ? [row.path] : [])).join("\n");
	const folders = useMemo(() => (key === "" ? NONE : key.split("\n")), [key]);
	const at = useMemo(() => ({ workspace, machine }), [workspace, machine]);
	const repositories = useRepositories(at, folders);
	return useMemo(() => {
		const main: Root = { path: folder, name: folderLabel(folder) };
		const nested = folders
			.filter((each) => repositories.has(each))
			.map((each) => ({ path: each, name: folderLabel(each) }));
		return [main, ...nested].sort((a, b) => a.name.localeCompare(b.name));
	}, [folder, folders, repositories]);
}

/** What a root's status reads. */
const STATUS = ["status"] as const;

/** A root whose repository couldn't be read: its words, and Retry where reading again can help. */
export type RootFailure = { readonly root: Root; readonly text: string; readonly retry: (() => void) | undefined };

/** The roots' repositories as read. */
export type RootGits = {
	/** Each root's repository arranged for its rows, by the root's path: a root in none has none. */
	readonly gits: ReadonlyMap<string, RootGit>;
	/** Each root's read as it came, by the root's path: a new one means the disk changed. */
	readonly reads: ReadonlyMap<string, RepoRead>;
	readonly failures: readonly RootFailure[];
};

/**
 * Each root's repository as read (see `RootGits`): one answer while every read is the same. Read again whenever the
 * view shows again (a tab kept mounted while another showed) and when the window regains the focus: what changed
 * meanwhile, a watch that gave up, a first read that failed.
 */
export function useRootGits(workspace: WorkspaceId, machine: MachineId, roots: readonly Root[]): RootGits {
	const params = useMemo(
		() => roots.map((root) => ({ workspace, machine, folder: root.path })),
		[workspace, machine, roots],
	);
	const holds = useHeldEach(RepoStatus, params, STATUS);
	const failureText = useFailureText();
	const latest = useRef(holds);
	latest.current = holds;
	const shown = usePaneShown();
	const before = useRef(shown);
	useEffect(() => {
		const again = () => {
			for (const hold of latest.current) if (hold.kind === "ready") refreshed(hold.held.plain);
		};
		if (shown && !before.current) again();
		before.current = shown;
		if (!shown) return;
		window.addEventListener("focus", again);
		return () => window.removeEventListener("focus", again);
	}, [shown]);
	return useMemo(() => {
		const gits = new Map<string, RootGit>();
		const reads = new Map<string, RepoRead>();
		const failures: RootFailure[] = [];
		holds.forEach((hold, at) => {
			const root = roots[at];
			if (root === undefined) return;
			if (hold.kind === "failed") failures.push({ root, text: hold.error, retry: undefined });
			if (hold.kind === "unavailable" && hold.why !== undefined)
				failures.push({ root, text: hold.why, retry: undefined });
			if (hold.kind !== "ready") return;
			const read = hold.held.data.status;
			reads.set(root.path, read);
			if (read.kind === "repository")
				gits.set(root.path, { root: read.root, index: indexRepo(read.entries, read.nested) });
			const calls = hold.held.plain;
			if (read.kind === "failed") failures.push({ root, text: failureText(read), retry: () => refreshed(calls) });
		});
		return { gits, reads, failures };
	}, [holds, roots, failureText]);
}

/** Asks `status` to read again, a failure left for its next read to tell. */
function refreshed(status: PlainAccess<typeof RepoStatus>): void {
	void status.refresh({}, BACKGROUND_CONTEXT).catch(() => {});
}
