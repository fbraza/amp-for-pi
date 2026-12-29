// The session list's groups by where a session works, as Amp's sidebar groups its list by working folder: a session in
// a project is in its project's group; one at the sidebar's root is in its working folder's group (named by the
// folder's last part), unless that folder is a home folder or a scratch folder (or it works nowhere yet): then it is in
// its machine's group when that machine isn't this device, else in No project. Groups stand in the order of their
// newest session (the rows come newest first), No project last.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import type { FolderAt, Location } from "../shared/at.ts";
import { folderLabel, folderName } from "../shared/folder-name.ts";

/** Where a session works, as the list groups it: the key of the group it is listed under. */
export type SessionGroupKey =
	| { readonly kind: "project"; readonly project: WorkspaceId }
	| { readonly kind: "folder"; readonly machine: MachineId; readonly folder: string }
	| { readonly kind: "machine"; readonly machine: MachineId }
	| { readonly kind: "none" };

/**
 * A group key's text: its group's id, and its fold's in the person's stored folds (`project:<id>`, `folder:<machine>:
 * <folder>`, `machine:<id>`, `none`), so these never change.
 */
function groupKeyId(groupKey: SessionGroupKey): string {
	switch (groupKey.kind) {
		case "project":
			return `project:${groupKey.project}`;
		case "folder":
			return `folder:${groupKey.machine}:${groupKey.folder}`;
		case "machine":
			return `machine:${groupKey.machine}`;
		case "none":
			return "none";
	}
}

/**
 * Where a session works, as its group's key: its project when its parent is below `root`; else its `location`'s folder, unless that is a home or
 * a scratch folder (`session`'s own); else the location's machine unless it is this device (`here`); else no project.
 */
export function groupKeyOf(
	session: WorkspaceId,
	parent: WorkspaceId,
	root: WorkspaceId,
	location: Location | undefined,
	here: ReadonlySet<string>,
): SessionGroupKey {
	if (parent !== root) return { kind: "project", project: parent };
	if (location === undefined) return { kind: "none" };
	const { machine, folder } = location;
	if (!isHome(folder) && !isScratch(folder, session)) return { kind: "folder", machine, folder: trimmed(folder) };
	return here.has(machine) ? { kind: "none" } : { kind: "machine", machine };
}

/** The folder a folder's group stands for, as the person reaches it from the sidebar's `root`, where its sessions are. */
export function folderOfGroup(groupKey: SessionGroupKey, root: WorkspaceId): FolderAt | undefined {
	return groupKey.kind === "folder"
		? { workspace: root, machine: groupKey.machine, folder: groupKey.folder }
		: undefined;
}

/** What a group's header draws for its key: a project's box, a folder (marked as a git repository's), a machine, or No project. */
export type GroupMark = "project" | "repository" | "folder" | "machine" | "none";

/**
 * What a project's group says of its start folder beside its name, muted: the folder's last part where it differs
 * from the project's name, else nothing (`undefined`; none while either is unknown). Its full path is the header's tip.
 */
export function projectFolderAside(name: string, folder: string | undefined): string | undefined {
	if (folder === undefined || name === "") return undefined;
	const label = folderLabel(trimmed(folder));
	return label === name ? undefined : label;
}

/** A group: its key, its key's text (`key`) and its rows, in the rows' order. */
export type SessionGroup<R> = { readonly groupKey: SessionGroupKey; readonly key: string; readonly rows: readonly R[] };

/** `rows` by group (`keyOfRow`), in the order of each group's first row, No project last. */
export function byGroupKey<R>(rows: readonly R[], keyOfRow: (row: R) => SessionGroupKey): readonly SessionGroup<R>[] {
	const groups = new Map<string, { groupKey: SessionGroupKey; key: string; rows: R[] }>();
	for (const row of rows) {
		const groupKey = keyOfRow(row);
		const key = groupKeyId(groupKey);
		const group = groups.get(key) ?? { groupKey, key, rows: [] };
		group.rows.push(row);
		groups.set(key, group);
	}
	const all = [...groups.values()];
	return [...all.filter(({ key }) => key !== "none"), ...all.filter(({ key }) => key === "none")];
}

/**
 * The keys of the folder groups another folder group on the same machine names alike (`folderName`): each says the
 * folder it is in too (`folderTitle`), "work/notes" and "home/notes". Folders of one name on two machines differ by
 * the machine's name already.
 */
export function namesakes(groupKeys: readonly SessionGroupKey[]): ReadonlySet<string> {
	const byName = new Map<string, string[]>();
	for (const groupKey of groupKeys) {
		if (groupKey.kind !== "folder") continue;
		const name = `${groupKey.machine}\0${folderLabel(groupKey.folder)}`;
		byName.set(name, [...(byName.get(name) ?? []), groupKeyId(groupKey)]);
	}
	return new Set([...byName.values()].filter((keys) => keys.length > 1).flat());
}

/** A folder group's name: the folder's last part, after the folder it is in for a namesake (`namesakes`). */
export function folderTitle(folder: string, namesake: boolean): string {
	const name = folderLabel(folder);
	const parent = namesake ? folderName(folder.replace(/[/\\]+[^/\\]*$/, "")) : undefined;
	return parent === undefined ? name : `${parent}/${name}`;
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
