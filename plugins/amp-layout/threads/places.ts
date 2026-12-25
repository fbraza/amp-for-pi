// The Threads list's groups by where a session works, as Amp's sidebar groups threads by their working folder: a
// session in a project is in its project's group; one at the rail's root is in its working folder's group (named by the
// folder's last part), unless that folder is a home folder or a scratch folder (or it works nowhere yet): then it is in
// its machine's group when that machine isn't this device, else in No Project. Groups stand in the order of their
// newest session (the rows come newest first), No Project last.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { FolderAt } from "../shared/repository.ts";

/** Where a session works, as the list groups it. */
export type Place =
	| { readonly kind: "project"; readonly project: WorkspaceId }
	| { readonly kind: "folder"; readonly machine: string; readonly folder: string }
	| { readonly kind: "machine"; readonly machine: string }
	| { readonly kind: "none" };

/** Where a conversation works: a machine and a full path on it. */
export type Location = { readonly machine: string; readonly folder: string };

/** A place's key: its group's, and its fold's. */
export function placeKey(place: Place): string {
	switch (place.kind) {
		case "project":
			return `project:${place.project}`;
		case "folder":
			return `folder:${place.machine}:${place.folder}`;
		case "machine":
			return `machine:${place.machine}`;
		case "none":
			return "none";
	}
}

/**
 * Where a session works: its place when that is below `root`; else its `location`'s folder, unless that is a home or
 * a scratch folder (`session`'s own); else the location's machine unless it is this device (`here`); else no project.
 */
export function placeOf(
	session: WorkspaceId,
	parent: WorkspaceId,
	root: WorkspaceId,
	location: Location | undefined,
	here: ReadonlySet<string>,
): Place {
	if (parent !== root) return { kind: "project", project: parent };
	if (location === undefined) return { kind: "none" };
	const { machine, folder } = location;
	if (!isHome(folder) && !isScratch(folder, session)) return { kind: "folder", machine, folder: trimmed(folder) };
	return here.has(machine) ? { kind: "none" } : { kind: "machine", machine };
}

/**
 * The folder a place's group stands for, as the person reaches it from the place whose access applies: a project's own
 * folder (`projectFolder`, none while unknown) from the project; a folder's from the rail's `root`, where its sessions
 * are; none for a machine or No Project.
 */
export function folderOfPlace(
	place: Place,
	root: WorkspaceId,
	projectFolder: Location | undefined,
): FolderAt | undefined {
	if (place.kind === "folder") return { workspace: root, machine: place.machine, folder: place.folder };
	if (place.kind !== "project" || projectFolder === undefined) return undefined;
	return { workspace: place.project, machine: projectFolder.machine, folder: projectFolder.folder };
}

/** What a group's header draws for its place: a folder (marked as a git repository's), a machine, or No Project. */
export type PlaceMark = "repository" | "folder" | "machine" | "none";

/** A place's mark: a project's or a folder's group is a repository's when its folder is one (`repository`). */
export function placeMark(place: Place, repository: boolean): PlaceMark {
	if (place.kind === "project" || place.kind === "folder") return repository ? "repository" : "folder";
	return place.kind;
}

/** A group: its place, its key and its rows, in the rows' order. */
export type PlaceGroup<R> = { readonly place: Place; readonly key: string; readonly rows: readonly R[] };

/** `rows` by place (`placeOfRow`), in the order of each place's first row, No Project last. */
export function byPlace<R>(rows: readonly R[], placeOfRow: (row: R) => Place): readonly PlaceGroup<R>[] {
	const groups = new Map<string, { place: Place; key: string; rows: R[] }>();
	for (const row of rows) {
		const place = placeOfRow(row);
		const key = placeKey(place);
		const group = groups.get(key) ?? { place, key, rows: [] };
		group.rows.push(row);
		groups.set(key, group);
	}
	const all = [...groups.values()];
	return [...all.filter(({ key }) => key !== "none"), ...all.filter(({ key }) => key === "none")];
}

/** A folder's last part: what the list names a folder by (`/work/AGENTS_STUFF/` → `AGENTS_STUFF`). */
export function folderName(folder: string): string | undefined {
	return folder.split(/[/\\]/).findLast((part) => part !== "");
}

/** A folder's last two parts (`parent/name`), as Amp names a repository by its owner and name. */
export function folderTail(folder: string): string {
	return folder
		.split(/[/\\]/)
		.filter((part) => part !== "")
		.slice(-2)
		.join("/");
}

/** A path without its trailing separators, so `/a/b/` and `/a/b` are one folder. */
function trimmed(folder: string): string {
	return folder.length > 1 ? folder.replace(/[/\\]+$/, "") : folder;
}

/** A home folder: `~`, `/root`, or one level below `/Users`, `/home`, `/var/home` or a drive's `Users`. */
const HOME = /^(?:~|\/root|\/(?:Users|home|var\/home)\/[^/]+|[A-Za-z]:\\Users\\[^\\]+)[/\\]*$/;

export function isHome(folder: string): boolean {
	return HOME.test(folder);
}

/** A session's scratch folder: one named by the session's id (Pi Roam's `machineScratch`), or inside a `scratch`. */
export function isScratch(folder: string, session: WorkspaceId): boolean {
	return folderName(folder) === session || /[/\\]scratch[/\\][^/\\]+[/\\]*$/.test(folder);
}
