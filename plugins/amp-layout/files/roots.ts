// The Files view's roots and their repositories. As Amp's Files lists a workspace's trees, each a root of its own: the
// session's folder and each folder in it that is a git repository (`useRepositories`, one `.git` answer per folder for
// the page's life, shared with the Threads list). Amp makes them the folders of a root no one sees (its
// `rootIsVirtual`), listed in its tree's order, names in the locale's order (`ei`'s `localeCompare`): so the session's
// folder stands among the repositories by its name (`amp-for-pi`, `Main Repo`, `pi-cite`, as in Amp). Each root's repository is the layout's
// `RepoStatus` of its folder, followed while the view shows (its entries arranged once per read, `indexRepo`); a root
// in no repository, or whose read failed, is drawn without colours.

import { lastName, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { RepoStatus } from "../contract.ts";
import { useRepositories } from "../shared/repository.ts";
import type { FolderView } from "./listings.ts";
import type { Root, RootGit } from "./nodes.ts";
import { indexRepo } from "./row-status.ts";

/** No folders. */
const NONE: readonly string[] = [];

/** The roots of `folder`'s tree, whose listing is `listing` (see the file's head): one array while they are the same. */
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
		const main: Root = { path: folder, name: lastName(folder) || folder };
		const nested = folders
			.filter((each) => repositories.has(each))
			.map((each) => ({ path: each, name: lastName(each) }));
		return [main, ...nested].sort((a, b) => a.name.localeCompare(b.name));
	}, [folder, folders, repositories]);
}

/** What a root's status reads. */
const STATUS = ["status"] as const;

/** Each root's repository as read, by the root's path: one map while every read is the same. */
export function useRootGits(
	workspace: WorkspaceId,
	machine: MachineId,
	roots: readonly Root[],
): ReadonlyMap<string, RootGit> {
	const params = useMemo(
		() => roots.map((root) => ({ workspace, machine, folder: root.path })),
		[workspace, machine, roots],
	);
	const holds = useHeldEach(RepoStatus, params, STATUS);
	return useMemo(() => {
		const gits = new Map<string, RootGit>();
		holds.forEach((hold, at) => {
			const root = roots[at];
			const read = hold.kind === "ready" ? hold.held.data.status : undefined;
			if (root !== undefined && read?.kind === "repository")
				gits.set(root.path, { root: read.root, index: indexRepo(read.entries, read.nested) });
		});
		return gits;
	}, [holds, roots]);
}
