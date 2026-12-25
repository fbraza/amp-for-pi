// The line a picker shows (`weeklyUsage`): the family's weekly window, else the account's, else the credits, else none;
// of several that fit, the most used.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { type Usage, type UsageWindow, weeklyUsage } from "../core/contract.ts";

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
	it("picks the family's weekly window", () => {
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS]), "opus"), { kind: "window", window: OPUS });
	});

	it("falls back to the account's weekly window for another family, or none named", () => {
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS]), "sonnet"), { kind: "window", window: ACCOUNT });
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS])), { kind: "window", window: ACCOUNT });
	});

	it("takes the most used of several weekly windows that fit", () => {
		const tight = window({ label: "Engineering", used: 0.8 });
		assert.deepEqual(weeklyUsage(usage([ACCOUNT, tight])), { kind: "window", window: tight });
	});

	it("falls back to the credits without a weekly window, then to no line", () => {
		assert.deepEqual(weeklyUsage(usage([FIVE], CREDITS)), { kind: "credits", credits: CREDITS });
		assert.equal(weeklyUsage(usage([FIVE])), undefined);
		// A family's window alone answers no other family.
		assert.equal(weeklyUsage(usage([OPUS]), "haiku"), undefined);
	});

	it("answers no line without usage", () => {
		assert.equal(weeklyUsage(null), undefined);
		assert.equal(weeklyUsage(undefined, "opus"), undefined);
	});
});
