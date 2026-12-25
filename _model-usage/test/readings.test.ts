// The kept readings: a good one answers for five minutes and a failed one for a minute, callers during a read share it,
// a failure keeps the last good figures beside its words, and what a source gives is brought within `Usage`'s bounds.
// The clock is the test's own.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { UsageReading } from "../core/contract.server.ts";
import type { UsageWindow } from "../core/contract.ts";
import { checkedWindows, FRESH_MS, RETRY_MS, Readings } from "../core/readings.ts";

const WEEK: UsageWindow = { label: "Weekly limit", period: "week", used: 0.25, resetsAt: 5_000 as EpochMs };

/** Readings on a clock the test moves (`clock.now`), and a read answering `answers` in turn, counted. */
function setUp(answers: readonly (UsageReading | Error)[]) {
	const clock = { now: 1_000 };
	const readings = new Readings(() => clock.now);
	let reads = 0;
	const read = async (): Promise<UsageReading> => {
		const answer = answers[Math.min(reads, answers.length - 1)];
		reads += 1;
		if (answer instanceof Error) throw answer;
		return answer ?? { windows: [], credits: null };
	};
	return { clock, readings, read, reads: () => reads };
}

describe("keeping", () => {
	it("answers a good reading for five minutes, then reads again", async () => {
		const { clock, readings, read, reads } = setUp([{ windows: [WEEK], credits: null }]);
		const first = await readings.usage("p anthropic", read);
		assert.deepEqual(first, { windows: [WEEK], credits: null, readAt: 1_000, error: null });
		clock.now += FRESH_MS - 1;
		assert.equal(await readings.usage("p anthropic", read), first);
		assert.equal(reads(), 1);
		clock.now += 1;
		assert.equal((await readings.usage("p anthropic", read)).readAt, 1_000 + FRESH_MS);
		assert.equal(reads(), 2);
	});

	it("keeps each key apart", async () => {
		const { readings, read, reads } = setUp([{ windows: [WEEK], credits: null }]);
		await readings.usage("p anthropic", read);
		await readings.usage("q anthropic", read);
		await readings.usage("p radius", read);
		assert.equal(reads(), 3);
	});

	it("shares one read among the callers that ask while it runs", async () => {
		const { readings, read, reads } = setUp([{ windows: [WEEK], credits: null }]);
		const [a, b] = await Promise.all([readings.usage("p", read), readings.usage("p", read)]);
		assert.equal(a, b);
		assert.equal(reads(), 1);
	});

	it("keeps the last good figures beside a failure's words, and asks again after a minute", async () => {
		const { clock, readings, read, reads } = setUp([
			{ windows: [WEEK], credits: { remaining: 3, currency: "USD" } },
			new Error("Anthropic answered 500 for the usage"),
			{ windows: [], credits: null },
		]);
		await readings.usage("p", read);
		clock.now += FRESH_MS;
		const failed = await readings.usage("p", read);
		assert.deepEqual(failed, {
			windows: [WEEK],
			credits: { remaining: 3, currency: "USD" },
			readAt: 1_000 + FRESH_MS,
			error: "Anthropic answered 500 for the usage",
		});
		clock.now += RETRY_MS - 1;
		assert.equal(await readings.usage("p", read), failed);
		clock.now += 1;
		assert.deepEqual(await readings.usage("p", read), {
			windows: [],
			credits: null,
			readAt: 1_000 + FRESH_MS + RETRY_MS,
			error: null,
		});
		assert.equal(reads(), 3);
	});

	it("keeps no failure of a read its caller let go of: the next caller reads again", async () => {
		const { readings, read, reads } = setUp([new Error("aborted"), { windows: [WEEK], credits: null }]);
		assert.equal((await readings.usage("p", read, () => true)).error, "aborted");
		assert.equal((await readings.usage("p", read)).error, null);
		assert.equal(reads(), 2);
	});

	it("answers a first failure with no figures", async () => {
		const { readings, read } = setUp([new Error("")]);
		assert.deepEqual(await readings.usage("p", read), {
			windows: [],
			credits: null,
			readAt: 1_000,
			error: "the usage could not be read",
		});
	});
});

describe("bounds", () => {
	it("clamps shares to 0..1, rounds reset times, drops shares that are no number and cuts long words", () => {
		const long = "x".repeat(300);
		assert.deepEqual(
			checkedWindows([
				{ ...WEEK, used: 1.4, resetsAt: 12.6 as EpochMs },
				{ ...WEEK, used: -0.1, label: long, model: long },
				{ ...WEEK, used: Number.NaN },
				{ ...WEEK, resetsAt: Number.POSITIVE_INFINITY as EpochMs },
			]),
			[
				{ ...WEEK, used: 1, resetsAt: 13 },
				{ ...WEEK, used: 0, label: "x".repeat(200), model: "x".repeat(100) },
				{ ...WEEK, resetsAt: null },
			],
		);
	});

	it("keeps at most fifty windows", () => {
		assert.equal(checkedWindows(Array.from({ length: 60 }, () => WEEK)).length, 50);
	});
});
