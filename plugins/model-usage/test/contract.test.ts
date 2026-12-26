// The line a picker shows (`weeklyUsage`): the most used of the weekly windows that limit the model (its family's and
// the account's), else of their windows of another period, else the credits, else none.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { type Usage, type UsageWindow, weeklyUsage } from "../contract.ts";

const AT = 0 as EpochMs;

function window(fields: Partial<UsageWindow>): UsageWindow {
	return { label: "Weekly limit", period: "week", used: 0.1, resetsAt: null, ...fields };
}

function usage(windows: UsageWindow[], credits: Usage["credits"] = null): Usage {
	return { windows, credits, readAt: AT, error: null };
}

const ACCOUNT = window({ used: 0.05 });
const OPUS = window({ label: "Weekly limit · Opus", model: "opus", used: 0.3 });
const FIVE = window({ label: "5-hour limit", period: "five_hours", used: 0.9 });
const CREDITS = { remaining: 12.4, currency: "USD" };

describe("weeklyUsage", () => {
	it("picks the most used weekly window that limits the model, else another period's, else the credits", () => {
		const month = window({ label: "Company", period: "month", used: 0.2 });
		const day = window({ label: "Engineering", period: "day", used: 0.2 });
		const all = [FIVE, ACCOUNT, OPUS];
		const cases: readonly (readonly [Usage, string | undefined, UsageWindow | Usage["credits"] | undefined])[] = [
			// The family's window, when it is the most used; the account's for another family, or none named.
			[usage(all), "opus", OPUS],
			[usage(all), "sonnet", ACCOUNT],
			[usage(all), undefined, ACCOUNT],
			// The week when there is one, however used the others are.
			[usage([window({ period: "month", used: 1 }), FIVE, ACCOUNT]), undefined, ACCOUNT],
			// Without a week, the most used of the other periods; the longest of equals; a limit before the credits.
			[usage([FIVE, day, month], CREDITS), undefined, FIVE],
			[usage([day, month]), undefined, month],
			// The credits without a window that limits the model (a family's alone answers no other family), then no line.
			[usage([OPUS], CREDITS), "haiku", CREDITS],
			[usage([OPUS]), "haiku", undefined],
		];
		for (const [from, family, picked] of cases) {
			const line =
				picked === undefined || picked === null
					? undefined
					: "period" in picked
						? { kind: "window", window: picked }
						: { kind: "credits", credits: picked };
			assert.deepEqual(weeklyUsage(from, family), line, `${family}: ${JSON.stringify(from.windows)}`);
		}
	});

	it("lets a family's untouched window never hide the account's spent one", () => {
		const spent = window({ used: 1 });
		const untouched = window({ label: "Weekly limit · Sonnet", model: "sonnet", used: 0, resetsAt: null });
		assert.deepEqual(weeklyUsage(usage([spent, untouched]), "sonnet"), { kind: "window", window: spent });
	});

	it("falls back to a window of another period without a weekly one: a seat's month", () => {
		const seat = window({ label: "Monthly allowance · Pro", period: "month", used: 0.25 });
		assert.deepEqual(weeklyUsage(usage([seat])), { kind: "window", window: seat });
		assert.deepEqual(weeklyUsage(usage([seat]), "opus"), { kind: "window", window: seat });
	});
});
