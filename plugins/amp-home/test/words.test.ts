// The home page's arithmetic words: the greeting's part of the day and first name, a run's timer, a run's step, the
// summary under the greeting.
import assert from "node:assert/strict";
import { it } from "node:test";
import { elapsed, firstName, partOfDay, stepWords, summaryOf } from "../sessions/words.ts";

it("names the part of the day by the hour", () => {
	assert.deepEqual([0, 4, 5, 11, 12, 17, 18, 23].map(partOfDay), [
		"evening",
		"evening",
		"morning",
		"morning",
		"afternoon",
		"afternoon",
		"evening",
		"evening",
	]);
});

it("greets by the first word of a name", () => {
	assert.equal(firstName("Moe Szyslak"), "Moe");
	assert.equal(firstName("  Ada  "), "Ada");
	assert.equal(firstName(""), "");
});

it("counts a run up in minutes and seconds, then hours and minutes", () => {
	const at = 1_000_000;
	assert.deepEqual(elapsed(at, at + 246_000), { unit: "seconds", minutes: 4, seconds: "06" });
	assert.deepEqual(elapsed(at, at + 59_999), { unit: "seconds", minutes: 0, seconds: "59" });
	assert.deepEqual(elapsed(at, at + 3_720_000), { unit: "minutes", hours: 1, minutes: "02" });
	assert.deepEqual(elapsed(at, at - 5_000), { unit: "seconds", minutes: 0, seconds: "00" }, "never below zero");
});

const STEPS = {
	thinking: "Thinking",
	compacting: "Compacting",
	working: "Working",
	running: (t: string) => `Running ${t}`,
};

it("says what a run does now, each tool once", () => {
	assert.equal(stepWords({ kind: "tools", names: ["bash"] }, STEPS), "Running bash");
	assert.equal(stepWords({ kind: "tools", names: ["read", "read", "grep"] }, STEPS), "Running read, grep");
	assert.equal(stepWords({ kind: "tools", names: [] }, STEPS), "Working");
	assert.equal(stepWords({ kind: "thinking" }, STEPS), "Thinking");
	assert.equal(stepWords({ kind: "compacting" }, STEPS), "Compacting");
	assert.equal(stepWords({ kind: "working" }, STEPS), "Working");
});

const SUMMARY = {
	waitNone: "Nothing waits for you.",
	waitCount: (count: number) => (count === 1 ? "One session waits for you." : `${count} sessions wait for you.`),
	workCount: (count: number) => (count === 1 ? "One session is working." : `${count} sessions are working.`),
};

it("sums up what waits and what works, nothing of work when none works", () => {
	assert.equal(summaryOf(0, 0, SUMMARY), "Nothing waits for you.");
	assert.equal(summaryOf(0, 1, SUMMARY), "Nothing waits for you. One session is working.");
	assert.equal(summaryOf(1, 0, SUMMARY), "One session waits for you.");
	assert.equal(summaryOf(3, 2, SUMMARY), "3 sessions wait for you. 2 sessions are working.");
});
