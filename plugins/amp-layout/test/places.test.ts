// The Threads list's groups by where a session works, and their names where two folders read alike.

import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { byPlace, folderTitle, namesakes, type Place, placeOf, projectFolderAside } from "../threads/places.ts";

const root = "root" as WorkspaceId;
const project = "p1" as WorkspaceId;
const session = "01s" as WorkspaceId;
const here = new Set(["mac"]);
const mac = "mac" as MachineId;
const steamos = "steamos" as MachineId;
const at = (machine: string, folder: string) => ({ machine: machine as MachineId, folder });

it("puts a session in its project, else in its working folder's group, a home or scratch folder left to its machine's or No project", () => {
	const none: Place = { kind: "none" };
	const folder = (path: string): Place => ({ kind: "folder", machine: mac, folder: path });
	const cases: readonly (readonly [string, WorkspaceId, ReturnType<typeof at> | undefined, Place])[] = [
		[
			"in a project, whatever folder it works in",
			project,
			at("mac", "/Users/me/pi-cite"),
			{ kind: "project", project },
		],
		["at the root: its working folder", root, at("mac", "/Users/me/dev/pi-cite/"), folder("/Users/me/dev/pi-cite")],
		["a folder below a home", root, at("mac", "/home/deck/games"), folder("/home/deck/games")],
		["a home on this device", root, at("mac", "/Users/me"), none],
		["a home on another machine", root, at("steamos", "/home/deck"), { kind: "machine", machine: steamos }],
		["a drive's home", root, at("mac", "C:\\Users\\me"), none],
		["a scratch folder", root, at("mac", "/data/scratch/abc"), none],
		["a folder named by the session", root, at("mac", "/x/01s"), none],
		["working nowhere yet", root, undefined, none],
	];
	for (const [what, parent, location, expected] of cases)
		assert.deepEqual(placeOf(session, parent, root, location, here), expected, what);
});

it("orders the groups by their newest session, No project last, one group for one folder", () => {
	const amp = (folder: string) => placeOf(session, root, root, at("mac", folder), here);
	const rows = [
		{ id: "a", place: { kind: "none" } },
		{ id: "b", place: { kind: "project", project } },
		{ id: "c", place: { kind: "machine", machine: steamos } },
		{ id: "d", place: { kind: "project", project } },
		{ id: "e", place: amp("/Users/me/dev/amp") },
		{ id: "f", place: amp("/Users/me/dev/amp/") },
	] as const;
	assert.deepEqual(
		byPlace(rows, (row) => row.place).map(({ key, rows }) => [key, rows.map(({ id }) => id)]),
		[
			["project:p1", ["b", "d"]],
			["machine:steamos", ["c"]],
			["folder:mac:/Users/me/dev/amp", ["e", "f"]],
			["none", ["a"]],
		],
	);
});

it("tells two folders of one name on one machine apart by the folder each is in, never on two machines", () => {
	const folders: Place[] = [
		{ kind: "folder", machine: mac, folder: "/work/notes" },
		{ kind: "folder", machine: mac, folder: "/home/me/notes" },
		{ kind: "folder", machine: steamos, folder: "/home/deck/agents" },
		{ kind: "folder", machine: mac, folder: "/work/agents" },
	];
	const groups = byPlace(folders, (place) => place);
	const alike = namesakes(groups.map(({ place }) => place));
	assert.deepEqual(
		groups.map(({ place, key }) => (place.kind === "folder" ? folderTitle(place.folder, alike.has(key)) : "")),
		["work/notes", "me/notes", "agents", "agents"],
	);
});

it("says a project's start folder beside its name only where the folder is named otherwise", () => {
	assert.equal(projectFolderAside("Cite", "/Users/me/AGENTS/pi-cite/"), "pi-cite", "named apart: the folder muted");
	assert.equal(projectFolderAside("pi-cite", "/Users/me/AGENTS/pi-cite"), undefined, "named alike: no second fact");
	assert.equal(projectFolderAside("Cite", undefined), undefined, "no start folder of its own");
	assert.equal(projectFolderAside("", "/Users/me/AGENTS/pi-cite"), undefined, "its name still loading");
});
