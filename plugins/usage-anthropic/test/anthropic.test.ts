// The Anthropic source: what it asks Anthropic (its address alone, the bearer, the beta header), for which accounts,
// how it reads the usage answer, and that a failure never tells the token. The endpoint can't be called from here (no
// Claude sign-in in a test), so the answers are fixtures in the shape Claude Code's `/usage` reads: a subscription's,
// and one with every oddity the parse must survive.

import assert from "node:assert/strict";
import { it } from "node:test";
import { account, fakeFetch, fixture, usageRead } from "../../../test-kit/fakes.ts";
import { anthropicSource } from "../server.ts";

const TOKEN = "sk-ant-oat01-secret";
const PATH = "/api/oauth/usage";

/** The windows the source reads from the fixture `name` as Anthropic's answer. */
async function windowsOf(name: string) {
	const { fetch } = fakeFetch({ [PATH]: { body: await fixture(name) } });
	const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
	return (await anthropicSource(fetch).read(read)).windows;
}

it("reads a subscription's limits as windows, skipping what it doesn't know and clamping what goes past its bounds", async () => {
	// Percentages as shares, times as epoch ms.
	assert.deepEqual(await windowsOf("anthropic-subscription.json"), [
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
	assert.deepEqual(await windowsOf("anthropic-odd.json"), [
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

it("asks Anthropic alone, with the account's OAuth token as a bearer and the OAuth beta header", async () => {
	const { fetch, requests } = fakeFetch({ [PATH]: { body: await fixture("anthropic-subscription.json") } });
	const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
	const source = anthropicSource(fetch);
	// Whose token goes to Anthropic: an Anthropic account's, no other's.
	assert.equal(source.matches(account()), true);
	assert.equal(source.matches(account({ kind: "pi.radius.models", providerType: "radius" })), false);
	const reading = await source.read(read);
	assert.equal(reading.windows.length, 4);
	assert.equal(reading.credits, null);
	assert.equal(requests.length, 1);
	assert.equal(requests[0]?.url, "https://api.anthropic.com/api/oauth/usage");
	assert.equal(requests[0]?.headers.authorization, `Bearer ${TOKEN}`);
	assert.equal(requests[0]?.headers["anthropic-beta"], "oauth-2025-04-20");
});

it("asks nothing for an account signed in with an API key (it has no such limits), nor for one that gives no token", async () => {
	const { fetch, requests } = fakeFetch({});
	const { read, asked } = usageRead(account({ method: "api_key" }), { auth: { apiKey: "sk-ant-api03-key" } });
	assert.deepEqual(await anthropicSource(fetch).read(read), { windows: [], credits: null });
	assert.equal(asked.authorized, 0);
	await assert.rejects(anthropicSource(fetch).read(usageRead(account(), { auth: {} }).read), /gave no sign-in/);
	assert.equal(requests.length, 0);
});

it("fails in words that never hold the token", async () => {
	for (const status of [401, 429, 500]) {
		const { fetch } = fakeFetch({ [PATH]: { status, body: { error: { message: `bad ${TOKEN}` } } } });
		const { read } = usageRead(account(), { auth: { apiKey: TOKEN } });
		await assert.rejects(anthropicSource(fetch).read(read), (error: Error) => {
			assert.doesNotMatch(error.message, /secret/);
			return true;
		});
	}
});
