// The picker's usage line from an account's usage (`shownUsage`): the week's window, another period's with its period,
// the credits; and after a read that failed, the earlier figures with the failure's words and their own time, or the
// words alone.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Usage, UsageWindow } from "../../model-usage/contract.ts";
import { shownUsage, timeWords } from "../picker/usage.ts";

const READ_AT = 1_000 as EpochMs;
const RESETS = 9_000 as EpochMs;
const WEEK: UsageWindow = { label: "Weekly limit", period: "week", used: 0.05, resetsAt: RESETS };
const OPUS: UsageWindow = { ...WEEK, label: "Weekly limit · Opus", used: 0.3, model: "opus" };
const SEAT: UsageWindow = { label: "Monthly allowance · Pro", period: "month", used: 0.25, resetsAt: RESETS };
const CREDITS = { remaining: 12.4, currency: "USD" };
const ERROR = "Anthropic refused the sign-in: sign in to the Anthropic provider again";

function usage(fields: Partial<Usage>): Usage {
	return { windows: [], credits: null, readAt: READ_AT, error: null, ...fields };
}

it("shows a good read's window with its period, or its credits, and nothing of a failure", () => {
	assert.deepEqual(shownUsage(usage({ windows: [WEEK, OPUS] }), "opus"), {
		kind: "window",
		used: 0.3,
		resetsAt: RESETS,
		period: "week",
	});
	// A member's seat, monthly: the line a Radius account without a weekly budget shows.
	assert.deepEqual(shownUsage(usage({ windows: [SEAT] })), {
		kind: "window",
		used: 0.25,
		resetsAt: RESETS,
		period: "month",
	});
	assert.deepEqual(shownUsage(usage({ credits: CREDITS })), { kind: "credits", remaining: 12.4, currency: "USD" });
});

it("shows no line without usage, without figures, or for credits of nothing", () => {
	assert.equal(shownUsage(undefined), undefined);
	assert.equal(shownUsage(null, "opus"), undefined);
	assert.equal(shownUsage(usage({})), undefined);
	assert.equal(shownUsage(usage({ credits: { remaining: 0, currency: "USD" } })), undefined);
});

it("tells an earlier read's figures as stale, with the failure's words and the figures' own time", () => {
	const stale = { error: ERROR, readAt: READ_AT };
	assert.deepEqual(shownUsage(usage({ windows: [WEEK], error: ERROR })), {
		kind: "window",
		used: 0.05,
		resetsAt: RESETS,
		period: "week",
		stale,
	});
	assert.deepEqual(shownUsage(usage({ credits: CREDITS, error: ERROR })), {
		kind: "credits",
		remaining: 12.4,
		currency: "USD",
		stale,
	});
});

it("shows a failure's words alone when there are no figures to show", () => {
	assert.deepEqual(shownUsage(usage({ error: ERROR })), { kind: "failed", error: ERROR });
	// Credits of nothing are no line; a window of another family limits no other model.
	assert.deepEqual(shownUsage(usage({ credits: { remaining: 0, currency: "USD" }, error: ERROR })), {
		kind: "failed",
		error: ERROR,
	});
	assert.deepEqual(shownUsage(usage({ windows: [OPUS], error: ERROR }), "haiku"), { kind: "failed", error: ERROR });
});

it("writes a read's time as a time of day", () => {
	const at = new Date(2026, 11, 25, 14, 32).getTime();
	assert.match(timeWords(at), /^(14|2)[:.h ]?32/);
});
