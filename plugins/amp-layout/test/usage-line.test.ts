// The picker's usage line from an account's usage (`shownUsage`): the week's window, another period's with its period,
// the credits, or no line; and after a read that failed, the earlier figures with the failure's words and their own
// time, or the words alone.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Usage, UsageWindow } from "../../model-usage/contract.ts";
import { shownUsage } from "../picker/usage.ts";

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

it("shows a good read's window with its period, or its credits, and no line without figures", () => {
	const window = { kind: "window", used: 0.3, resetsAt: RESETS, period: "week" };
	const cases: readonly (readonly [Usage | null | undefined, string | undefined, unknown])[] = [
		[usage({ windows: [WEEK, OPUS] }), "opus", window],
		// A member's seat, monthly: the line a Radius account without a weekly budget shows.
		[usage({ windows: [SEAT] }), undefined, { ...window, used: 0.25, period: "month" }],
		[usage({ credits: CREDITS }), undefined, { kind: "credits", remaining: 12.4, currency: "USD" }],
		// No credits is no line: an account billed otherwise says nothing by "$0.00 left".
		[usage({ credits: { remaining: 0, currency: "USD" } }), undefined, undefined],
		[usage({}), undefined, undefined],
		[null, "opus", undefined],
		[undefined, undefined, undefined],
	];
	for (const [from, family, line] of cases) assert.deepEqual(shownUsage(from, family), line, JSON.stringify(from));
});

it("tells an earlier read's figures as stale, with the failure's words and the figures' own time, or the words alone", () => {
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
	// No figures to show: the words are the line.
	assert.deepEqual(shownUsage(usage({ error: ERROR })), { kind: "failed", error: ERROR });
});
