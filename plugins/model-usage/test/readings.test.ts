// The kept readings: a good one answers for five minutes and a failed one for a minute, callers during a read share it,
// a failure keeps the last good figures beside its words at the time they were read, for a quarter of an hour and a
// window until it starts again, and what a source gives is brought within `Usage`'s bounds. The clock is the test's
// own.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { UsageReading } from "../contract.server.ts";
import type { UsageWindow } from "../contract.ts";
import { checkedWindows, FRESH_MS, KEPT_MS, RETRY_MS, Readings } from "../readings.ts";

/** A day: past every time a case reaches. */
const LATER = 86_400_000 as EpochMs;
const WEEK: UsageWindow = { label: "Weekly limit", period: "week", used: 0.25, resetsAt: LATER };
const CREDITS = { remaining: 3, currency: "USD" };
const FAILED = new Error("Anthropic answered 500 for the usage");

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

	it("keeps the last good figures beside a failure's words, as of their read, and asks again after a minute", async () => {
		const { clock, readings, read, reads } = setUp([
			{ windows: [WEEK], credits: CREDITS },
			FAILED,
			{ windows: [], credits: null },
		]);
		await readings.usage("p", read);
		clock.now += FRESH_MS;
		const failed = await readings.usage("p", read);
		// The figures' time, not the failure's: a reader tells them as of then.
		assert.deepEqual(failed, { windows: [WEEK], credits: CREDITS, readAt: 1_000, error: FAILED.message });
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

	it("never moves the figures' time on through failure after failure, and drops them after a quarter of an hour", async () => {
		const { clock, readings, read, reads } = setUp([{ windows: [WEEK], credits: CREDITS }, FAILED]);
		await readings.usage("p", read);
		// A sign-in that expired: every read from here fails.
		clock.now = 1_000 + FRESH_MS;
		let asked = 1;
		for (; clock.now < 1_000 + KEPT_MS; clock.now += RETRY_MS) {
			assert.deepEqual(
				await readings.usage("p", read),
				{ windows: [WEEK], credits: CREDITS, readAt: 1_000, error: FAILED.message },
				`${clock.now - 1_000} ms after the good read`,
			);
			asked += 1;
			assert.equal(reads(), asked, "asked again each minute");
		}
		// A quarter of an hour after the good read: nothing of it is told, and the time is the failure's.
		assert.deepEqual(await readings.usage("p", read), {
			windows: [],
			credits: null,
			readAt: 1_000 + KEPT_MS,
			error: FAILED.message,
		});
		clock.now += RETRY_MS;
		assert.equal((await readings.usage("p", read)).readAt, 1_000 + KEPT_MS + RETRY_MS);
	});

	it("drops figures older than a quarter of an hour at the first failure after nobody asked", async () => {
		const { clock, readings, read } = setUp([{ windows: [WEEK], credits: CREDITS }, FAILED]);
		await readings.usage("p", read);
		// The picker closed for two hours.
		clock.now += 2 * 3_600_000;
		assert.deepEqual(await readings.usage("p", read), {
			windows: [],
			credits: null,
			readAt: clock.now,
			error: FAILED.message,
		});
	});

	it("drops a window once it has started again, keeping the others and the credits", async () => {
		const soon: UsageWindow = {
			label: "5-hour limit",
			period: "five_hours",
			used: 0.9,
			resetsAt: (1_000 + FRESH_MS + 30_000) as EpochMs,
		};
		const open: UsageWindow = { ...WEEK, label: "Budget", resetsAt: null };
		const { clock, readings, read } = setUp([{ windows: [soon, WEEK, open], credits: CREDITS }, FAILED]);
		await readings.usage("p", read);
		clock.now += FRESH_MS;
		assert.deepEqual((await readings.usage("p", read)).windows, [soon, WEEK, open]);
		clock.now += RETRY_MS;
		assert.deepEqual(await readings.usage("p", read), {
			windows: [WEEK, open],
			credits: CREDITS,
			readAt: 1_000,
			error: FAILED.message,
		});
	});

	it("takes a failure's time once its last window has started again", async () => {
		const soon = { ...WEEK, resetsAt: (1_000 + FRESH_MS) as EpochMs };
		const { clock, readings, read } = setUp([{ windows: [soon], credits: null }, FAILED]);
		await readings.usage("p", read);
		clock.now += FRESH_MS;
		assert.deepEqual(await readings.usage("p", read), {
			windows: [],
			credits: null,
			readAt: 1_000 + FRESH_MS,
			error: FAILED.message,
		});
	});

	it("answers a good read after failures as read then", async () => {
		const { clock, readings, read } = setUp([
			{ windows: [WEEK], credits: null },
			FAILED,
			{ windows: [{ ...WEEK, used: 0.5 }], credits: null },
		]);
		await readings.usage("p", read);
		clock.now += FRESH_MS;
		await readings.usage("p", read);
		clock.now += RETRY_MS;
		const good = await readings.usage("p", read);
		assert.deepEqual(good, {
			windows: [{ ...WEEK, used: 0.5 }],
			credits: null,
			readAt: 1_000 + FRESH_MS + RETRY_MS,
			error: null,
		});
		// A good reading again: five minutes.
		clock.now += FRESH_MS - 1;
		assert.equal(await readings.usage("p", read), good);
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
