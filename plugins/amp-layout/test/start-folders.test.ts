// The start screen's pure parts: a machine's section and look, the folders known on a machine, its counts, and the
// folder picker's rows for what is typed.

import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { machineKind, RADIUS_MACHINE_KIND, SSH_HOST_KIND, THIS_DEVICE_KIND } from "../shared/machine-kind.ts";
import {
	countsOf,
	type FolderRowsInput,
	folderRows,
	joined,
	type Known,
	knownOn,
	shortPath,
	validName,
} from "../start/folders.ts";

it("sorts This device into Local, SSH hosts and Radius machines into Remote by their names", () => {
	assert.deepEqual(machineKind("INRAE-macbook", true, undefined), { section: "local", look: "device" });
	assert.deepEqual(machineKind("This device", false, THIS_DEVICE_KIND), { section: "local", look: "device" });
	assert.deepEqual(machineKind("steamdeck", false, RADIUS_MACHINE_KIND), { section: "remote", look: "steam" });
	assert.deepEqual(machineKind("SteamDeck", false, SSH_HOST_KIND), { section: "remote", look: "steam" });
	assert.deepEqual(machineKind("Raspberry", false, RADIUS_MACHINE_KIND), { section: "remote", look: "raspberry" });
	assert.deepEqual(machineKind("rpi-4", false, SSH_HOST_KIND), { section: "remote", look: "raspberry" });
	// "pi-env" names no Raspberry Pi: "rpi" only as a word.
	assert.deepEqual(machineKind("pi-env HPC", false, RADIUS_MACHINE_KIND), { section: "remote", look: "server" });
	assert.deepEqual(machineKind("springfield", false, SSH_HOST_KIND), { section: "remote", look: "server" });
});

it("puts a Radius VM and any other kind of machine in Cloud, and an unknown kind in Remote until it is known", () => {
	assert.deepEqual(machineKind("build-vm", false, RADIUS_MACHINE_KIND), { section: "cloud", look: "cloud" });
	assert.deepEqual(machineKind("Earendil cloud", false, RADIUS_MACHINE_KIND), { section: "cloud", look: "cloud" });
	assert.deepEqual(machineKind("Orb", false, "acme.cloud-vm"), { section: "cloud", look: "cloud" });
	// An SSH host named "vm" is still the person's own machine.
	assert.deepEqual(machineKind("vm", false, SSH_HOST_KIND), { section: "remote", look: "server" });
	assert.deepEqual(machineKind("steamdeck", false, undefined), { section: "remote", look: "steam" });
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

it("lists the known ones newest first, then home and a scratch folder, then the actions", () => {
	const rows = folderRows(input({}));
	assert.deepEqual(keys(rows.known), [
		"project:pi-cite",
		"folder:/Users/me/PROJECTS/SIDERAL",
		"project:dynamo",
		"home:/Users/me",
		"scratch",
	]);
	assert.deepEqual(rows.found, []);
	assert.deepEqual(rows.actions, [
		{ kind: "new-folder", key: "new-folder", name: undefined, path: undefined },
		{ kind: "new-project", key: "new-project", name: undefined, path: undefined },
		{ kind: "other", key: "other" },
	]);
});

it("filters by every word typed, adds what the search found, and names the new folder by the words", () => {
	const rows = folderRows(
		input({
			query: "DYN",
			found: ["/Users/me/PROJECTS/DYNAMO", "/Users/me/PROJECTS/DYNAMO/FASTQ/DYN/", "/Users/me/old/dynamic"],
		}),
	);
	assert.deepEqual(keys(rows.known), ["project:dynamo"]);
	assert.deepEqual(keys(rows.found), ["found:/Users/me/PROJECTS/DYNAMO/FASTQ/DYN", "found:/Users/me/old/dynamic"]);
	assert.deepEqual(rows.actions.slice(0, 2), [
		{ kind: "new-folder", key: "new-folder", name: "DYN", path: "/Users/me/PROJECTS/DYNAMO/DYN" },
		{ kind: "new-project", key: "new-project", name: "DYN", path: "/Users/me/PROJECTS/DYNAMO/DYN" },
	]);
	assert.deepEqual(keys(folderRows(input({ query: "projects sideral" })).known), [
		"folder:/Users/me/PROJECTS/SIDERAL",
	]);
});

it("offers no new folder for a name with a separator, nor one where the person may not make one", () => {
	assert.deepEqual(keys(folderRows(input({ query: "a/b" })).actions), ["other"]);
	assert.deepEqual(keys(folderRows(input({ makeFolder: false })).actions), ["other"]);
	assert.deepEqual(keys(folderRows(input({ makeProject: false })).actions), ["new-folder", "other"]);
});

it("names a new folder or project alone while it is being named", () => {
	assert.deepEqual(folderRows(input({ naming: "project", query: "scRNA" })), {
		known: [],
		found: [],
		actions: [{ kind: "new-project", key: "new-project", name: "scRNA", path: "/Users/me/PROJECTS/DYNAMO/scRNA" }],
	});
	assert.deepEqual(folderRows(input({ naming: "folder", query: "" })).actions, [
		{ kind: "new-folder", key: "new-folder", name: undefined, path: undefined },
	]);
});

it("says paths from the home and joins names in the base's own separator", () => {
	assert.equal(shortPath("/Users/me/PROJECTS/DYNAMO", "/Users/me"), "~/PROJECTS/DYNAMO");
	assert.equal(shortPath("/Users/me", "/Users/me/"), "~");
	assert.equal(shortPath("/Users/meet/x", "/Users/me"), "/Users/meet/x");
	assert.equal(shortPath("/srv/data", undefined), "/srv/data");
	assert.equal(joined("/Users/me/", "x"), "/Users/me/x");
	assert.equal(joined("C:\\Users\\me", "x"), "C:\\Users\\me\\x");
	assert.equal(joined("/", "x"), "/x");
	assert.equal(validName("DYNAMO"), true);
	assert.equal(validName(".."), false);
	assert.equal(validName(""), false);
});
