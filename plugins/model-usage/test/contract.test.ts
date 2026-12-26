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
	it("picks the family's weekly window when it is the most used", () => {
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS]), "opus"), { kind: "window", window: OPUS });
	});

	it("lets a family's untouched window never hide the account's spent one", () => {
		const spent = window({ used: 1 });
		const untouched = window({ label: "Weekly limit · Sonnet", model: "sonnet", used: 0, resetsAt: null });
		assert.deepEqual(weeklyUsage(usage([spent, untouched]), "sonnet"), { kind: "window", window: spent });
	});

	it("falls back to the account's weekly window for another family, or none named", () => {
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS]), "sonnet"), { kind: "window", window: ACCOUNT });
		assert.deepEqual(weeklyUsage(usage([FIVE, ACCOUNT, OPUS])), { kind: "window", window: ACCOUNT });
	});

	it("takes the most used of several weekly windows that fit", () => {
		const tight = window({ label: "Engineering", used: 0.8 });
		assert.deepEqual(weeklyUsage(usage([ACCOUNT, tight])), { kind: "window", window: tight });
	});

	it("falls back to a window of another period without a weekly one: a seat's month", () => {
		const seat = window({ label: "Monthly allowance · Pro", period: "month", used: 0.25 });
		assert.deepEqual(weeklyUsage(usage([seat])), { kind: "window", window: seat });
		assert.deepEqual(weeklyUsage(usage([seat]), "opus"), { kind: "window", window: seat });
		// A limit before the credits: it is what stops the account.
		assert.deepEqual(weeklyUsage(usage([FIVE], CREDITS)), { kind: "window", window: FIVE });
	});

	it("takes the most used of the other periods' windows that limit the model, the longest of equals", () => {
		const month = window({ label: "Company", period: "month", used: 0.2 });
		const day = window({ label: "Engineering", period: "day", used: 0.2 });
		const fable = window({ label: "5-hour limit · Fable", period: "five_hours", used: 1, model: "fable" });
		assert.deepEqual(weeklyUsage(usage([FIVE, day, month])), { kind: "window", window: FIVE });
		assert.deepEqual(weeklyUsage(usage([day, month])), { kind: "window", window: month });
		// Untouched budgets: the month's, not whichever comes first.
		const idle = [window({ period: "five_hours", used: 0 }), window({ period: "month", used: 0 })];
		assert.deepEqual(weeklyUsage(usage(idle)), { kind: "window", window: idle[1] });
		// Another family's window limits no other model.
		assert.deepEqual(weeklyUsage(usage([fable, month]), "opus"), { kind: "window", window: month });
		assert.deepEqual(weeklyUsage(usage([fable, month]), "fable"), { kind: "window", window: fable });
	});

	it("keeps to the week when there is one, however used the others are", () => {
		const spent = window({ label: "Company", period: "month", used: 1 });
		assert.deepEqual(weeklyUsage(usage([spent, FIVE, ACCOUNT])), { kind: "window", window: ACCOUNT });
	});

	it("falls back to the credits without a window that limits the model, then to no line", () => {
		assert.deepEqual(weeklyUsage(usage([], CREDITS)), { kind: "credits", credits: CREDITS });
		assert.deepEqual(weeklyUsage(usage([OPUS], CREDITS), "haiku"), { kind: "credits", credits: CREDITS });
		assert.equal(weeklyUsage(usage([])), undefined);
		// A family's window alone answers no other family.
		assert.equal(weeklyUsage(usage([OPUS]), "haiku"), undefined);
	});

	it("picks among the figures whatever the last read said: a failure is the reader's to show", () => {
		const failed: Usage = { ...usage([ACCOUNT]), error: "Anthropic answered 500 for the usage" };
		assert.deepEqual(weeklyUsage(failed), { kind: "window", window: ACCOUNT });
		assert.equal(weeklyUsage({ ...usage([]), error: "Anthropic answered 500 for the usage" }), undefined);
	});

	it("answers no line without usage", () => {
		assert.equal(weeklyUsage(null), undefined);
		assert.equal(weeklyUsage(undefined, "opus"), undefined);
	});
});
