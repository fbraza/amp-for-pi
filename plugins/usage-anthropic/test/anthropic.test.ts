// The Anthropic source: which accounts it knows, what it asks Anthropic (the bearer, the beta header), and how it reads
// the usage answer. The endpoint can't be called from here (no Claude sign-in in a test), so the answers are fixtures
// in the shape Claude Code's `/usage` reads: a subscription's, and one with every oddity the parse must survive.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT, withCancel } from "@earendil-works/pi-roam/v1";
import { account, fakeFetch, fixture, usageRead } from "../../../test-kit/fakes.ts";
import { anthropicSource } from "../server.ts";
import { anthropicWindows, OAUTH_BETA, USAGE_URL } from "../usage.ts";

const TOKEN = "sk-ant-oat01-secret";
const PATH = new URL(USAGE_URL).pathname;

describe("which accounts", () => {
	it("knows Anthropic's accounts, whatever their sign-in, and no other", () => {
		const source = anthropicSource();
		assert.equal(source.matches(account({ method: "oauth" })), true);
		assert.equal(source.matches(account({ method: "api_key" })), true);
		assert.equal(source.matches(account({ kind: "pi.radius.models", providerType: "radius" })), false);
		assert.equal(source.matches(account({ providerType: undefined, method: undefined })), false);
	});
});

describe("the usage answer", () => {
	it("reads a subscription's limits as windows, percentages as shares, times as epoch ms", async () => {
		assert.deepEqual(anthropicWindows(await fixture("anthropic-subscription.json")), [
			{ label: "5-hour limit", period: "five_hours", used: 0.23, resetsAt: Date.parse("2026-12-25T15:00:00Z") },
			{ label: "Weekly limit", period: "week", used: 0.05, resetsAt: Date.parse("2026-12-31T08:00:00Z") },
			{
				label: "Weekly limit · Opus",
				period: "week",
				model: "opus",
				used: 0.125,
				resetsAt: Date.parse("2026-12-31T08:00:00Z"),
			},
			{ label: "Weekly limit · Sonnet", period: "week", model: "sonnet", used: 0, resetsAt: null },
		]);
	});

	it("skips what it doesn't know and clamps what goes past its bounds", async () => {
		assert.deepEqual(anthropicWindows(await fixture("anthropic-odd.json")), [
			// A number as text is read; past 100 % is all of it; a time it can't read is none.
			{ label: "Weekly limit", period: "week", used: 1, resetsAt: null },
			// One word is a family; below 0 % is none of it.
			{
				label: "Weekly limit · Cowork",
				period: "week",
				model: "cowork",
				used: 0,
				resetsAt: Date.parse("2026-12-31T08:00:00Z"),
			},
		]);
	});

	it("reads nothing from an answer that is no object", () => {
		assert.deepEqual(anthropicWindows(null), []);
		assert.deepEqual(anthropicWindows([{ utilization: 5 }]), []);
		assert.deepEqual(anthropicWindows("seven_day"), []);
	});
});

describe("asking Anthropic", () => {
	it("asks with the account's OAuth token as a bearer and the OAuth beta header", async () => {
		const { fetch, requests } = fakeFetch({ [PATH]: { body: await fixture("anthropic-subscription.json") } });
		const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
		const reading = await anthropicSource(fetch).read(read);
		assert.equal(reading.windows.length, 4);
		assert.equal(reading.credits, null);
		assert.equal(requests.length, 1);
		assert.equal(requests[0]?.url, USAGE_URL);
		assert.equal(requests[0]?.headers.authorization, `Bearer ${TOKEN}`);
		assert.equal(requests[0]?.headers["anthropic-beta"], OAUTH_BETA);
	});

	it("asks nothing for an account signed in with an API key: it has no such limits", async () => {
		const { fetch, requests } = fakeFetch({});
		const { read, asked } = usageRead(account({ method: "api_key" }), { auth: { apiKey: "sk-ant-api03-key" } });
		assert.deepEqual(await anthropicSource(fetch).read(read), { windows: [], credits: null });
		assert.equal(asked.authorized, 0);
		assert.equal(requests.length, 0);
	});

	it("fails in words people may read, never with the token", async () => {
		for (const [status, words] of [
			[401, /sign in to the Anthropic provider again/],
			[429, /wait/],
			[500, /answered 500/],
		] as const) {
			const { fetch } = fakeFetch({ [PATH]: { status, body: { error: { message: `bad ${TOKEN}` } } } });
			const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
			await assert.rejects(anthropicSource(fetch).read(read), (error: Error) => {
				assert.match(error.message, words);
				assert.doesNotMatch(error.message, /secret/);
				return true;
			});
		}
	});

	it("says so when Anthropic can't be reached, and tells the read's own end as it is", async () => {
		const { fetch } = fakeFetch({ [PATH]: { unreachable: true } });
		const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
		await assert.rejects(anthropicSource(fetch).read(read), /Anthropic couldn't be reached/);
		const { context, cancel } = withCancel(BACKGROUND_CONTEXT);
		cancel(new Error("the account's service took too long to answer"));
		const ended = (async (_input: unknown, init?: RequestInit) => {
			throw init?.signal?.reason;
		}) as typeof globalThis.fetch;
		await assert.rejects(anthropicSource(ended).read({ ...read, context }), /took too long/);
	});

	it("fails when the account gives no token", async () => {
		const { fetch, requests } = fakeFetch({});
		const { read } = usageRead(account(), { auth: {} });
		await assert.rejects(anthropicSource(fetch).read(read), /gave no sign-in/);
		assert.equal(requests.length, 0);
	});
});
