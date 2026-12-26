// The Activity page's pure parts: what a worker takes of a conversation's entries (`usage-rows.ts`), the index's
// buckets and its windows (`buckets.ts`), the chart's slots and lanes and the totals (`chart.ts`), the numbers and
// times as Amp writes them (`format.ts`), and the history's gathering: its order, progress and pace (`gather`, over
// stand-ins, `pacing.ts` through it).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	AssistantEntry,
	BACKGROUND_CONTEXT,
	type EpochMs,
	type SessionId,
	ToolResultEntry,
} from "@earendil-works/pi-roam/v1";
import type { ConversationId, EntryId, EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { activityOf, type Bucket, bucketed, windowsOf } from "../activity/buckets.ts";
import { chartOf, totalsOf } from "../activity/chart.ts";
import { costText, spanText, tokensText } from "../activity/format.ts";
import { type GatherParts, gather } from "../activity/gathering-server.ts";
import { TOOLS_PROVIDER, usageRows } from "../activity/usage-rows.ts";
import type { ActivityRead, UsageRow } from "../contract.ts";

const HOUR = 60 * 60 * 1000;
const at = (year: number, month: number, day: number, hour = 0) => new Date(year, month - 1, day, hour).getTime();
const session = (name: string) => name as SessionId;

/** pi-ai's usage of `input` and `output` tokens, `cost` dollars. */
const usage = (input: number, output: number, cost: number, cacheRead = 0) => ({
	input,
	output,
	cacheRead,
	cacheWrite: 0,
	totalTokens: input + output + cacheRead,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: cost },
});

/** An answer of conversation `conversation` at `timestamp`. */
function answer(id: number, conversation: number, timestamp: number, used: ReturnType<typeof usage>): EntryRecord {
	return {
		id: id as EntryId,
		conversationId: conversation as ConversationId,
		kind: AssistantEntry.kind,
		model: [
			{
				role: "assistant",
				content: [],
				api: "anthropic-messages",
				provider: "anthropic",
				model: "claude-opus-5-5",
				usage: used,
				stopReason: "stop",
				timestamp,
			},
		],
	} as EntryRecord;
}

describe("what a worker takes of a conversation's entries", () => {
	it("takes the conversation's own answers and a tool's own usage under Tools, none that counted nothing", () => {
		const tool = {
			id: 5 as EntryId,
			conversationId: 1 as ConversationId,
			kind: ToolResultEntry.kind,
			model: [
				{
					role: "toolResult",
					toolCallId: "c",
					toolName: "generate_images",
					content: [],
					usage: usage(0, 0, 0.04),
					isError: false,
					timestamp: 3000,
				},
			],
		} as unknown as EntryRecord;
		const rows = usageRows(
			[
				answer(1, 1, 1000, usage(10, 20, 0.5, 100)),
				// A fork's window holds its parent's answers: not this conversation's.
				answer(2, 2, 2000, usage(1, 1, 1)),
				{ id: 3 as EntryId, conversationId: 1 as ConversationId, kind: "pi.user", model: [] } as EntryRecord,
				answer(4, 1, 2000, usage(0, 0, 0)),
				tool,
			],
			1 as ConversationId,
		);
		assert.deepEqual(rows, [
			{
				at: 1000 as EpochMs,
				provider: "anthropic",
				model: "claude-opus-5-5",
				input: 10,
				output: 20,
				cacheRead: 100,
				cacheWrite: 0,
				cost: 0.5,
			},
			{
				at: 3000 as EpochMs,
				provider: TOOLS_PROVIDER,
				model: "generate_images",
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				cost: 0.04,
			},
		]);
	});
});

const row = (atMs: number, model: string, tokens: number, cost: number): UsageRow => ({
	at: atMs as EpochMs,
	provider: "anthropic",
	model,
	input: tokens,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	cost,
});

describe("the index's buckets", () => {
	it("sums a batch's rows by hour, provider and model, counting its answers", () => {
		const base = 10 * HOUR;
		const buckets = bucketed([
			row(base + 5, "opus", 10, 1),
			row(base + 50 * 60_000, "opus", 5, 0.5),
			row(base + HOUR, "opus", 1, 0.1),
			row(base + 10, "haiku", 2, 0.2),
		]);
		assert.deepEqual(
			buckets.map(({ hour, model, input, cost, answers }) => [hour, model, input, cost, answers]),
			[
				[base, "opus", 15, 1.5, 2],
				[base + HOUR, "opus", 1, 0.1, 1],
				[base, "haiku", 2, 0.2, 1],
			],
		);
	});

	it("sums a window per session, its conversations together, and per model", () => {
		const bucket = (who: string, conversation: string, hour: number, model: string, tokens: number): Bucket => ({
			session: session(who),
			conversation,
			hour: hour as EpochMs,
			provider: "anthropic",
			model,
			input: tokens,
			output: 1,
			cacheRead: 0,
			cacheWrite: 0,
			cost: tokens / 100,
			answers: 1,
		});
		const windows = windowsOf([
			bucket("a", "main", 2 * HOUR, "opus", 9),
			bucket("a", "sub", HOUR, "haiku", 4),
			bucket("a", "sub", 2 * HOUR, "opus", 19),
			bucket("b", "main", HOUR, "opus", 99),
		]);
		const a = windows.find((each) => each.session === "a");
		assert.deepEqual(a?.hours, [
			{ hour: HOUR, tokens: 5, cost: 0.04 },
			{ hour: 2 * HOUR, tokens: 30, cost: 0.28 },
		]);
		assert.deepEqual(
			a?.models.map(({ model, tokens }) => [model, tokens]),
			[
				["opus", 30],
				["haiku", 5],
			],
		);
		// The person reads `a` alone: `b` is in neither the sessions nor the models.
		const read = activityOf(windows, new Map([[session("a"), "Checkout"]]));
		assert.deepEqual(
			read.sessions.map(({ name }) => name),
			["Checkout"],
		);
		assert.deepEqual(
			read.models.map(({ model, tokens }) => [model, tokens]),
			[
				["opus", 30],
				["haiku", 5],
			],
		);
	});
});

describe("the chart", () => {
	const now = at(2026, 12, 25, 15);

	it("places each session's hours in the window's slots, and a session in the topmost lane free over its span", () => {
		/** A session of one token in each of `hours` of the window's first days. */
		const brief = (name: string, hours: readonly (readonly [day: number, hour: number])[]) => ({
			session: session(name),
			name,
			hours: hours.map(([day, hour]) => ({ hour: at(2026, 12, day, hour) as EpochMs, tokens: 1, cost: 0 })),
		});
		const read: ActivityRead = {
			sessions: [
				{
					session: session("a"),
					name: "Checkout",
					hours: [
						{ hour: at(2026, 12, 18, 23) as EpochMs, tokens: 1000, cost: 1 },
						{ hour: at(2026, 12, 19, 1) as EpochMs, tokens: 10, cost: 0.1 },
						{ hour: at(2026, 12, 19, 3) as EpochMs, tokens: 20, cost: 0.2 },
						{ hour: at(2026, 12, 25, 13) as EpochMs, tokens: 40, cost: 0.4 },
					],
				},
				// Slot 7, slots 2 to 3, slot 4.
				brief("d", [[20, 4]]),
				brief("b", [
					[19, 8],
					[19, 12],
				]),
				brief("c", [[19, 16]]),
			],
			models: [],
		};
		const chart = chartOf(read, now, 7);
		assert.equal(chart.slots, 42);
		const [lane] = chart.lanes;
		assert.deepEqual(lane?.dots, [
			{ slot: 0, tokens: 30, cost: 0.30000000000000004 },
			{ slot: 6 * 6 + 3, tokens: 40, cost: 0.4 },
		]);
		assert.equal(lane?.tokens, 70);
		assert.equal(lane?.from, at(2026, 12, 19, 1));
		assert.equal(lane?.to, at(2026, 12, 25, 13));
		assert.deepEqual(chart.most, { tokens: 40, cost: 0.4 });
		assert.deepEqual(
			chart.lanes.map(({ name, lane: placed }) => `${name} ${placed}`),
			// Never two at once in one: `c` starts right after `b`'s last dot, too close in its lane.
			// Both lanes are free by `d`'s first: it takes the topmost.
			["Checkout 0", "b 1", "c 2", "d 1"],
		);
		assert.equal(chart.height, 3);
	});

	it("totals by provider and by model in the measure, the most first", () => {
		const totals = totalsOf(
			[
				{ provider: "anthropic", model: "opus", tokens: 100, cost: 5 },
				{ provider: "radius", model: "opus", tokens: 300, cost: 1 },
				{ provider: "anthropic", model: "haiku", tokens: 50, cost: 0 },
			],
			"cost",
		);
		assert.equal(totals.total, 6);
		assert.deepEqual(
			totals.providers.map(({ provider, spent }) => [provider, spent]),
			[
				["anthropic", 5],
				["radius", 1],
			],
		);
		// No dollars spent: no line in Cost.
		assert.deepEqual(
			totals.models.map(({ provider, model }) => `${provider}/${model}`),
			["anthropic/opus", "radius/opus"],
		);
	});
});

describe("numbers and times as Amp writes them", () => {
	it("writes tokens short or precise, a spend under a cent as less than one, one day's span once", () => {
		assert.deepEqual(
			[56_200_000, 999_999].map((count) => tokensText(count, "en-US")),
			["56.2M", "1M"],
		);
		assert.deepEqual(
			[332_260_000, 655_400].map((count) => tokensText(count, "en-US", true)),
			["332.26M", "655k"],
		);
		assert.deepEqual(
			[3.15, 0.004].map((dollars) => costText(dollars, "en-US")),
			["$3.15", "<$0.01"],
		);
		const words = {
			at: (day: string, hour: string) => `${day} at ${hour}`,
			span: (a: string, b: string) => `${a} – ${b}`,
		};
		assert.equal(spanText(at(2026, 10, 20, 11), at(2026, 10, 20, 13), "en-US", words), "Oct 20 at 11 AM – 2 PM");
	});
});

describe("the history's gathering", () => {
	/** A gathering's stand-ins: sessions touched at `touched` (days ago), `gathered` read through already. */
	function parts(touched: Record<string, number>, gathered: readonly string[], fails: readonly string[] = []) {
		const now = at(2026, 12, 25, 12);
		const done = new Set(gathered);
		const woken: string[] = [];
		const progress: string[] = [];
		const slept: number[] = [];
		let clock = now;
		const given: GatherParts = {
			sessions: async () =>
				Object.entries(touched).map(([name, days]) => ({
					session: session(name),
					touchedAt: now - days * 24 * HOUR,
				})),
			gathered: async (sessions) => sessions.filter((one) => done.has(one)),
			progress: async (value) => {
				progress.push(value === null ? "none" : `${value.done}/${value.total}`);
			},
			wake: async (one) => {
				woken.push(one);
				if (fails.includes(one)) return false;
				done.add(one);
				return true;
			},
			now: () => clock,
			sleep: async (ms) => {
				slept.push(ms);
				clock += ms;
			},
		};
		return { given, woken, progress, slept };
	}

	it("wakes the recent sessions not read through, the most recently touched first, and says how far it is", async () => {
		const run = parts({ old: 200, a: 3, b: 1, c: 10 }, ["c"]);
		await gather(run.given, BACKGROUND_CONTEXT);
		assert.deepEqual(run.woken, ["b", "a"]);
		assert.deepEqual(run.progress, ["1/3", "2/3", "3/3", "none"]);
		// Every recent session read through: nothing is walked.
		const through = parts({ a: 3, b: 1 }, ["a", "b"]);
		await gather(through.given, BACKGROUND_CONTEXT);
		assert.deepEqual([through.woken, through.progress], [[], []]);
	});

	it("paces the wakes, and leaves a session that failed for the next gathering", async () => {
		const run = parts({ a: 1, b: 2, c: 3, d: 4, e: 5 }, [], ["b"]);
		await gather(run.given, BACKGROUND_CONTEXT);
		assert.deepEqual(run.woken, ["a", "b", "c", "d", "e"]);
		// Three at once (the stand-in's wakes take no time), then a wait a worker's idle time long before the fourth.
		assert.deepEqual(run.slept, [5.5 * 60_000]);
		assert.deepEqual(run.progress.at(-2), "3/5");
		assert.equal(run.progress.at(-1), "none");
	});
});
