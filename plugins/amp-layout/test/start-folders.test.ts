// The start screen's pure parts: a machine's section and look, the folders known on a machine, its counts, and the
// folder picker's rows for what is typed (a new folder's name and where it is made among them).

import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { machineKind, RADIUS_MACHINE_KIND, SSH_HOST_KIND, THIS_DEVICE_KIND } from "../shared/machine-kind.ts";
import { countsOf, type FolderRowsInput, folderRows, type Known, knownOn } from "../start/folders.ts";

it("sorts a machine into This device or Other machines and draws it by its kind and its name", () => {
	const cases: readonly (readonly [string, boolean, string | undefined, string])[] = [
		["INRAE-macbook", true, undefined, "this-device device"],
		["This device", false, THIS_DEVICE_KIND, "this-device device"],
		["rpi-4", false, SSH_HOST_KIND, "other raspberry"],
		// "pi-env" names no Raspberry Pi: "rpi" only as a word.
		["pi-env HPC", false, RADIUS_MACHINE_KIND, "other server"],
		["build-vm", false, RADIUS_MACHINE_KIND, "other cloud"],
		// An SSH host named "vm" is still the person's own machine.
		["vm", false, SSH_HOST_KIND, "other server"],
		["Orb", false, "acme.cloud-vm", "other cloud"],
		// A kind not known yet: an other machine, drawn by its name, until it is.
		["steamdeck", false, undefined, "other steam"],
	];
	for (const [name, here, kind, expected] of cases) {
		const { section, look } = machineKind(name, here, kind);
		assert.equal(`${section} ${look}`, expected, name);
	}
});

const dynamo = "dynamo" as WorkspaceId;
const piCite = "pi-cite" as WorkspaceId;

const KNOWN: Known = {
	projects: [
		{ project: dynamo, name: "DYNAMO", machine: "mac", folder: "/Users/me/PROJECTS/DYNAMO", recent: -20 },
		{ project: piCite, name: "pi-cite", machine: "mac", folder: "/Users/me/AGENTS/pi-cite/", recent: -30 },
		{ project: "deck" as WorkspaceId, name: "games", machine: "deck", folder: "/home/deck/games", recent: -5 },
	],
	folders: [
		{ machine: "mac", folder: "/Users/me/PROJECTS/SIDERAL", recent: -25 },
		{ machine: "mac", folder: "/Users/me/PROJECTS/SIDERAL/", recent: -10 },
		// A project's own folder, worked in at the root too: listed once, as the project.
		{ machine: "mac", folder: "/Users/me/PROJECTS/DYNAMO", recent: -40 },
		{ machine: "deck", folder: "/home/deck/roms", recent: -1 },
	],
};

it("knows a machine's own projects and folders alone, newest first, a project's folder once as the project", () => {
	const on = knownOn(KNOWN, "mac");
	assert.deepEqual(
		on.projects.map((each) => each.name),
		["pi-cite", "DYNAMO"],
	);
	assert.deepEqual(
		on.folders.map((each) => each.folder),
		["/Users/me/PROJECTS/SIDERAL"],
	);
	assert.deepEqual(countsOf(KNOWN, "mac"), { folders: 1, projects: 2 });
	assert.deepEqual(countsOf(KNOWN, "deck"), { folders: 1, projects: 1 });
	assert.deepEqual(countsOf(KNOWN, "pi"), { folders: 0, projects: 0 });
});

const input = (more: Partial<FolderRowsInput>): FolderRowsInput => ({
	...knownOn(KNOWN, "mac"),
	home: "/Users/me",
	base: "/Users/me/PROJECTS/DYNAMO",
	found: [],
	query: "",
	makeFolder: true,
	makeProject: true,
	naming: null,
	...more,
});

const keys = (rows: readonly { readonly key: string }[]) => rows.map((row) => row.key);

it("lists the projects, then the folders, home and a scratch folder, then the actions; filters by the words typed; names a new one alone", () => {
	// Nothing typed: the projects newest first; the folders newest first, then home and a scratch folder; the actions.
	const rows = folderRows(input({}));
	assert.deepEqual(keys(rows.projects), ["project:pi-cite", "project:dynamo"]);
	assert.deepEqual(keys(rows.folders), ["folder:/Users/me/PROJECTS/SIDERAL", "home:/Users/me", "scratch"]);
	assert.deepEqual(rows.found, []);
	assert.deepEqual(rows.actions, [
		{ kind: "new-folder", key: "new-folder", name: undefined, path: undefined },
		{ kind: "new-project", key: "new-project", name: undefined, path: undefined },
		{ kind: "other", key: "other" },
	]);
	// Typed: those matching every word, what the search found besides, the new folder named by the words.
	const typed = folderRows(
		input({
			query: "DYN",
			found: ["/Users/me/PROJECTS/DYNAMO", "/Users/me/PROJECTS/DYNAMO/FASTQ/DYN/", "/Users/me/old/dynamic"],
		}),
	);
	assert.deepEqual(keys(typed.projects), ["project:dynamo"]);
	assert.deepEqual(keys(typed.folders), []);
	assert.deepEqual(keys(typed.found), ["found:/Users/me/PROJECTS/DYNAMO/FASTQ/DYN", "found:/Users/me/old/dynamic"]);
	assert.deepEqual(typed.actions.slice(0, 2), [
		{ kind: "new-folder", key: "new-folder", name: "DYN", path: "/Users/me/PROJECTS/DYNAMO/DYN" },
		{ kind: "new-project", key: "new-project", name: "DYN", path: "/Users/me/PROJECTS/DYNAMO/DYN" },
	]);
	assert.deepEqual(keys(folderRows(input({ query: "projects sideral" })).folders), [
		"folder:/Users/me/PROJECTS/SIDERAL",
	]);
	// A new folder or project being named: its action alone.
	assert.deepEqual(folderRows(input({ naming: "project", query: "scRNA" })), {
		projects: [],
		folders: [],
		found: [],
		actions: [{ kind: "new-project", key: "new-project", name: "scRNA", path: "/Users/me/PROJECTS/DYNAMO/scRNA" }],
	});
});

it("offers no new folder for a name that isn't one folder's, nor where the person may not make one, and joins a name in the base's own separator", () => {
	for (const query of ["a/b", "a\\b", ".."])
		assert.deepEqual(keys(folderRows(input({ query })).actions), ["other"], query);
	assert.deepEqual(keys(folderRows(input({ makeFolder: false })).actions), ["other"]);
	assert.deepEqual(keys(folderRows(input({ makeProject: false })).actions), ["new-folder", "other"]);
	const made = (base: string) => {
		const [first] = folderRows(input({ base, query: "x" })).actions;
		return first?.kind === "new-folder" ? first.path : undefined;
	};
	assert.equal(made("/Users/me/"), "/Users/me/x");
	assert.equal(made("C:\\Users\\me"), "C:\\Users\\me\\x");
	assert.equal(made("/"), "/x");
});
