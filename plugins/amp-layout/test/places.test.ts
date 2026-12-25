// The Threads list's groups by where a session works.

import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { folderName } from "../shared/folder-name.ts";
import {
	byPlace,
	folderOfPlace,
	isHome,
	isScratch,
	type Place,
	placeKey,
	placeMark,
	placeOf,
} from "../threads/places.ts";

const root = "root" as WorkspaceId;
const project = "p1" as WorkspaceId;
const session = "01s" as WorkspaceId;
const here = new Set(["mac"]);
const mac = "mac" as MachineId;
const steamos = "steamos" as MachineId;
const at = (machine: string, folder: string) => ({ machine: machine as MachineId, folder });

it("puts a session in its project, whatever folder it works in", () => {
	assert.deepEqual(placeOf(session, project, root, at("mac", "/Users/me/pi-cite"), here), {
		kind: "project",
		project,
	});
});

it("groups a session at the root by its working folder, named by its last part", () => {
	assert.deepEqual(placeOf(session, root, root, at("mac", "/Users/me/dev/pi-cite/"), here), {
		kind: "folder",
		machine: "mac",
		folder: "/Users/me/dev/pi-cite",
	});
	const a = placeOf(session, root, root, at("mac", "/Users/me/dev/pi-cite"), here);
	const b = placeOf("02s" as WorkspaceId, root, root, at("mac", "/Users/me/dev/pi-cite/"), here);
	assert.equal(placeKey(a), placeKey(b), "one group for one folder");
});

it("leaves a home or scratch folder to the machine's group, or No Project on this device", () => {
	assert.deepEqual(placeOf(session, root, root, at("mac", "/Users/me"), here), { kind: "none" });
	assert.deepEqual(placeOf(session, root, root, at("steamos", "/home/deck"), here), {
		kind: "machine",
		machine: "steamos",
	});
	assert.deepEqual(placeOf(session, root, root, at("mac", "/data/scratch/01s"), here), { kind: "none" });
	assert.deepEqual(placeOf(session, root, root, undefined, here), { kind: "none" }, "working nowhere yet");
});

it("knows home and scratch folders", () => {
	for (const home of ["~", "/root", "/Users/me", "/Users/me/", "/home/deck", "/var/home/me", "C:\\Users\\me"])
		assert.equal(isHome(home), true, home);
	for (const other of ["/Users/me/dev", "/home/deck/games", "/Users", "/srv/app"])
		assert.equal(isHome(other), false, other);
	assert.equal(isScratch("/x/scratch/abc", "zzz" as WorkspaceId), true);
	assert.equal(isScratch("/x/01s", session), true);
	assert.equal(isScratch("/x/project", session), false);
});

it("orders the groups by their newest session, No Project last", () => {
	const rows = [
		{ id: "a", place: { kind: "none" } },
		{ id: "b", place: { kind: "project", project } },
		{ id: "c", place: { kind: "machine", machine: steamos } },
		{ id: "d", place: { kind: "project", project } },
	] as const;
	assert.deepEqual(
		byPlace(rows, (row) => row.place).map(({ key, rows }) => [key, rows.map(({ id }) => id)]),
		[
			["project:p1", ["b", "d"]],
			["machine:steamos", ["c"]],
			["none", ["a"]],
		],
	);
	assert.equal(folderName("C:\\work\\pi-cite"), "pi-cite");
	assert.equal(folderName("/"), undefined);
});

it("asks about a project's own folder from the project, a folder's from the root, nothing else", () => {
	const folder: Place = { kind: "folder", machine: mac, folder: "/Users/me/dev/amp" };
	assert.deepEqual(folderOfPlace(folder, root, undefined), {
		workspace: root,
		machine: "mac",
		folder: "/Users/me/dev/amp",
	});
	const inProject: Place = { kind: "project", project };
	assert.deepEqual(folderOfPlace(inProject, root, at("mac", "/Users/me/pi-cite")), {
		workspace: project,
		machine: "mac",
		folder: "/Users/me/pi-cite",
	});
	assert.equal(folderOfPlace(inProject, root, undefined), undefined, "a project without a folder of its own");
	assert.equal(folderOfPlace({ kind: "machine", machine: steamos }, root, at("steamos", "/srv")), undefined);
	assert.equal(folderOfPlace({ kind: "none" }, root, undefined), undefined);
});

it("marks a project's or a folder's group as a repository's only when its folder is one", () => {
	const places: readonly Place[] = [
		{ kind: "project", project },
		{ kind: "folder", machine: mac, folder: "/Users/me/dev/amp" },
		{ kind: "machine", machine: steamos },
		{ kind: "none" },
	];
	assert.deepEqual(
		places.map((place) => placeMark(place, true)),
		["repository", "repository", "machine", "none"],
	);
	assert.deepEqual(
		places.map((place) => placeMark(place, false)),
		["folder", "folder", "machine", "none"],
	);
});
