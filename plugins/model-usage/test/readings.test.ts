// The kept readings: a good one answers for five minutes, callers during a read share it, a failure (asked again
// each minute) keeps the last good figures beside its words at the time they were read, for a quarter of an hour and
// a window until it starts again, and what a source gives is brought within `Usage`'s bounds. The clock is the test's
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

	it("shares one read among the callers that ask while it runs", async () => {
		const { readings, read, reads } = setUp([{ windows: [WEEK], credits: null }]);
		const [a, b] = await Promise.all([readings.usage("p", read), readings.usage("p", read)]);
		assert.equal(a, b);
		assert.equal(reads(), 1);
	});

	it("never moves the figures' time on through failure after failure, and drops them after a quarter of an hour", async () => {
		// A window that starts again half a minute after the first failure: told until then, not after.
		const soon: UsageWindow = {
			label: "5-hour limit",
			period: "five_hours",
			used: 0.9,
			resetsAt: (1_000 + FRESH_MS + 30_000) as EpochMs,
		};
		const answers: (UsageReading | Error)[] = [{ windows: [soon, WEEK], credits: CREDITS }, FAILED];
		const { clock, readings, read, reads } = setUp(answers);
		await readings.usage("p", read);
		// A sign-in that expired: every read from here fails.
		clock.now = 1_000 + FRESH_MS;
		// The figures' time, not the failure's: a reader tells them as of then.
		const failed = await readings.usage("p", read);
		assert.deepEqual(failed, { windows: [soon, WEEK], credits: CREDITS, readAt: 1_000, error: FAILED.message });
		// A failure answers for a minute.
		clock.now += RETRY_MS - 1;
		assert.equal(await readings.usage("p", read), failed);
		assert.equal(reads(), 2);
		clock.now += 1;
		let asked = 2;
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
		// The sign-in is back: a good read is told as read then.
		answers.push({ windows: [{ ...WEEK, used: 0.5 }], credits: null });
		clock.now += RETRY_MS;
		assert.deepEqual(await readings.usage("p", read), {
			windows: [{ ...WEEK, used: 0.5 }],
			credits: null,
			readAt: 1_000 + KEPT_MS + RETRY_MS,
			error: null,
		});
	});
});

describe("bounds", () => {
	it("clamps shares to 0..1, rounds reset times, drops shares that are no number, cuts long words and keeps fifty windows", () => {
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
		assert.equal(checkedWindows(Array.from({ length: 60 }, () => WEEK)).length, 50);
	});
});
