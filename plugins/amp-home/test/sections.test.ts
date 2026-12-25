// The home page's sections from the lists: a session asking something or failed needs the person (asking wins, also
// over work), the newest first; work that asks nothing is Working now; Earlier is the first resting ones left.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { sessionRow } from "../../../test-kit/session-row.ts";
import { EARLIER, sectionsOf } from "../sessions/sections.ts";

const id = (name: string) => name as WorkspaceId;
const at = (ms: number) => ms as EpochMs;
const row = (name: string, attention: "none" | "working" | "failed", touchedAt: number) =>
	sessionRow({ row: id(name), name, attention, touchedAt: at(touchedAt) });

it("puts the waiting and the failed in Needs you, newest first, and no one twice", () => {
	const working = [row("busy", "working", 50), row("asking-busy", "working", 40)];
	const failed = [row("broke", "failed", 30)];
	const resting = [row("asking", "none", 20), row("idle", "none", 10)];
	const waiting = new Map([
		[id("asking"), 60],
		[id("asking-busy"), 25],
	]);
	const sections = sectionsOf(working, failed, resting, waiting);
	assert.deepEqual(
		sections.needing.map(({ row: { row }, reason, at }) => [row, reason, at]),
		[
			["asking", "waiting", 60],
			["broke", "failed", 30],
			["asking-busy", "waiting", 25],
		],
	);
	assert.deepEqual(
		sections.working.map(({ row }) => row),
		["busy"],
		"asking wins over work",
	);
	assert.deepEqual(
		sections.earlier.map(({ row }) => row),
		["idle"],
	);
});

it("shows the first few resting sessions in Earlier", () => {
	const resting = Array.from({ length: EARLIER + 3 }, (_, n) => row(`s${n}`, "none", 100 - n));
	const { needing, working, earlier } = sectionsOf([], [], resting, new Map());
	assert.equal(needing.length, 0);
	assert.equal(working.length, 0);
	assert.deepEqual(
		earlier.map(({ row }) => row),
		resting.slice(0, EARLIER).map(({ row }) => row),
	);
});
