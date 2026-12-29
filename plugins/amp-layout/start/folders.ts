// The start screen's folders, as its folder picker lists them (pure): the projects and the folders known on one machine
// (`knownOn`: a project's own folder; a folder sessions at the sidebar's root worked in, as the session list groups
// them), newest first, a folder that is a project's listed once, as the project; how many of each a machine has
// (`countsOf`, the machine picker's line); and the picker's rows for what is typed (`folderRows`), in two sections that
// never mix: Projects (the known projects matching every word, newest first) and Folders (the known folders matching,
// newest first, then the machine's home and a new scratch folder), the folders the machine's search found, then the
// actions (a new folder, a new project, both named by what is typed and made in the base folder, and Other folder…,
// Pi's own location page). A new folder's or project's name is one folder's: no separator.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { folderName } from "../shared/folder-name.ts";

/** A project the person reaches: its id, its name, the machine and folder it works in, how recent (lower: newer). */
export type KnownProject = {
	readonly project: WorkspaceId;
	readonly name: string;
	readonly machine: string;
	readonly folder: string;
	readonly recent: number;
};

/** A folder sessions at the sidebar's root worked in: its machine and folder, how recent (lower: newer). */
export type KnownFolder = { readonly machine: string; readonly folder: string; readonly recent: number };

/** What the picker knows of every machine's folders. */
export type Known = { readonly projects: readonly KnownProject[]; readonly folders: readonly KnownFolder[] };

/** A row of the folder picker (see the file's head). */
export type FolderRow =
	| {
			readonly kind: "project";
			readonly key: string;
			readonly project: WorkspaceId;
			readonly name: string;
			readonly folder: string;
	  }
	| { readonly kind: "folder" | "found"; readonly key: string; readonly name: string; readonly folder: string }
	| { readonly kind: "home"; readonly key: string; readonly folder: string }
	| { readonly kind: "scratch"; readonly key: string }
	| {
			readonly kind: "new-folder" | "new-project";
			readonly key: string;
			/** The name typed, and the folder it makes; none while nothing (valid) is typed. */
			readonly name: string | undefined;
			readonly path: string | undefined;
	  }
	| { readonly kind: "other"; readonly key: string };

/** The rows' groups: the projects, the folders (home and a scratch folder last), the ones the search found, the actions. */
export type FolderRows = {
	readonly projects: readonly FolderRow[];
	readonly folders: readonly FolderRow[];
	readonly found: readonly FolderRow[];
	readonly actions: readonly FolderRow[];
};

/** The projects and the folders known on `machine`, newest first; a project's folder only as the project. */
export function knownOn(
	known: Known,
	machine: string,
): { readonly projects: readonly KnownProject[]; readonly folders: readonly KnownFolder[] } {
	const projects = known.projects.filter((each) => each.machine === machine).sort(byRecent);
	const taken = new Set(projects.map((each) => trimmed(each.folder)));
	const seen = new Set<string>();
	const folders: KnownFolder[] = [];
	for (const each of [...known.folders].sort(byRecent)) {
		const folder = trimmed(each.folder);
		if (each.machine !== machine || taken.has(folder) || seen.has(folder)) continue;
		seen.add(folder);
		folders.push({ ...each, folder });
	}
	return { projects, folders };
}

/** How many folders and projects `machine` has known (`knownOn`'s). */
export function countsOf(known: Known, machine: string): { readonly folders: number; readonly projects: number } {
	const on = knownOn(known, machine);
	return { folders: on.folders.length, projects: on.projects.length };
}

/** What the rows are read from. */
export type FolderRowsInput = {
	readonly projects: readonly KnownProject[];
	readonly folders: readonly KnownFolder[];
	/** The machine's home folder, once known. */
	readonly home: string | undefined;
	/** Where a new folder or project is made: the current folder there, else the home; none while unknown. */
	readonly base: string | undefined;
	/** What the machine's search found for the query: full paths. */
	readonly found: readonly string[];
	readonly query: string;
	/** Whether the person may make folders there (Use on the machine) and projects at the sidebar's root. */
	readonly makeFolder: boolean;
	readonly makeProject: boolean;
	/** A new folder or project being named (its action picked with nothing typed): its action alone. */
	readonly naming: "folder" | "project" | null;
};

/** The picker's rows for `input` (see the file's head). */
export function folderRows(input: FolderRowsInput): FolderRows {
	const query = input.query.trim();
	const name = validName(query) ? query : undefined;
	const path = name === undefined || input.base === undefined ? undefined : joined(input.base, name);
	const newFolder: FolderRow = { kind: "new-folder", key: "new-folder", name, path };
	const newProject: FolderRow = { kind: "new-project", key: "new-project", name, path };
	if (input.naming !== null)
		return { projects: [], folders: [], found: [], actions: [input.naming === "folder" ? newFolder : newProject] };
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const matches = (...texts: readonly string[]) => {
		const text = texts.join(" ").toLowerCase();
		return words.every((word) => text.includes(word));
	};
	const listed = new Set<string>();
	const matching = (rows: readonly FolderRow[]): FolderRow[] =>
		rows.filter((row) => {
			if (row.kind !== "project" && row.kind !== "folder") return false;
			if (!matches(row.name, row.folder)) return false;
			listed.add(trimmed(row.folder));
			return true;
		});
	const projects = matching([...input.projects].sort(byRecent).map(projectRow));
	const folders = matching([...input.folders].sort(byRecent).map((each) => folderRow(each.folder)));
	if (input.home !== undefined && (words.length === 0 || matches("home", input.home))) {
		listed.add(trimmed(input.home));
		folders.push({ kind: "home", key: `home:${input.home}`, folder: input.home });
	}
	if (words.length === 0 || matches("scratch", "new empty folder")) folders.push({ kind: "scratch", key: "scratch" });
	const found: FolderRow[] = [];
	if (words.length > 0)
		for (const folder of input.found) {
			const placed = trimmed(folder);
			if (listed.has(placed)) continue;
			listed.add(placed);
			found.push({ kind: "found", key: `found:${placed}`, name: folderName(placed) ?? placed, folder: placed });
		}
	const actions: FolderRow[] = [];
	if (input.makeFolder && (words.length === 0 || name !== undefined)) {
		actions.push(newFolder);
		if (input.makeProject) actions.push(newProject);
	}
	actions.push({ kind: "other", key: "other" });
	return { projects, folders, found, actions };
}

/** A known project's row. */
function projectRow(each: KnownProject): FolderRow {
	return {
		kind: "project",
		key: `project:${each.project}`,
		project: each.project,
		name: each.name,
		folder: trimmed(each.folder),
	};
}

/** A known folder's row, named by its last part. */
function folderRow(folder: string): FolderRow {
	const placed = trimmed(folder);
	return { kind: "folder", key: `folder:${placed}`, name: folderName(placed) ?? placed, folder: placed };
}

/** Whether `name` names one new folder: not empty, not `.` or `..`, no separator or NUL. */
function validName(name: string): boolean {
	return name !== "" && name !== "." && name !== ".." && !/[/\\\0]/.test(name) && name.length <= 255;
}

/** `name` in folder `base`, in the base's own separator. */
function joined(base: string, name: string): string {
	const separator = base.includes("\\") && !base.includes("/") ? "\\" : "/";
	return `${trimmed(base)}${trimmed(base).endsWith(separator) ? "" : separator}${name}`;
}

/** `folder` from its machine's `home` ("~/code/pi"), else in full. */
export function shortPath(folder: string, home: string | undefined): string {
	if (home === undefined) return folder;
	const base = trimmed(home);
	if (folder === base) return "~";
	for (const separator of ["/", "\\"])
		if (folder.startsWith(`${base}${separator}`)) return `~${separator}${folder.slice(base.length + 1)}`;
	return folder;
}

/** A path without its trailing separators, so `/a/b/` and `/a/b` are one folder. */
function trimmed(folder: string): string {
	return folder.length > 1 ? folder.replace(/[/\\]+$/, "") : folder;
}

/** Newest first. */
function byRecent(a: { readonly recent: number }, b: { readonly recent: number }): number {
	return a.recent - b.recent;
}
