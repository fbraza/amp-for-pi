// The Radius source: which accounts it knows, the three answers it reads in order (budgets, the member's seat, the
// balance), which failures leave the next one to try (403, 404) and which fail the read, and how each parses. The "none" fixtures and the balance's shape are Radius's own answers for a real
// account on 2026-12-25 (read through its MCP tools, which name the same routes; amounts changed); the budgets and the
// seat are built from the API's schema, as that account has neither.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT, type Context, withCancel } from "@earendil-works/pi-roam/v1";
import type { RadiusAccessValue } from "@earendil-works/pi-roam/v1/server/radius";
import { account, fakeFetch, fixture, usageRead } from "../../../test-kit/fakes.ts";
import { RADIUS_MODELS, radiusSource } from "../server.ts";
import { balanceCredits, budgetWindows, seatWindows } from "../usage.ts";

const ORG = "/v1/organizations/org%201";
const BUDGETS = `${ORG}/budgets/usage?selection=principal&principalId=user_me`;
const MEMBERSHIP = `${ORG}/billing/membership`;
const BALANCE = `${ORG}/billing/balance`;

/** A Radius access to organization "org 1" as member `user_me`, its bearer counted. */
function access(): RadiusAccessValue & { readonly tokens: Context[] } {
	const tokens: Context[] = [];
	return {
		gateway: "https://gateway.radius.test",
		principal: "user_me",
		organization: "org 1",
		tokens,
		token: async (context) => {
			tokens.push(context);
			return "radius-bearer";
		},
	};
}

const RADIUS = account({ kind: RADIUS_MODELS, providerType: "radius", method: "oauth" });

describe("which accounts", () => {
	it("knows Radius's model provider by its kind, and no other", () => {
		const source = radiusSource(() => undefined);
		assert.equal(source.matches(RADIUS), true);
		assert.equal(source.matches(account({ kind: "pi.providers.anthropic" })), false);
		// Another kind that calls itself radius is not the Pi's own sign-in.
		assert.equal(source.matches(account({ kind: "pi.providers.compatible", providerType: "radius" })), false);
	});
});

describe("the answers", () => {
	it("reads each enabled budget's limits as windows, the larger of the member's and the shared share", async () => {
		assert.deepEqual(budgetWindows(await fixture("radius-budgets-member.json")), [
			// 10 of 50 for the member, 400 of 1000 shared: the shared one stops the member first.
			{ label: "Engineering", period: "week", used: 0.4, resetsAt: Date.parse("2026-12-28T00:00:00Z") },
			{ label: "Engineering", period: "five_hours", used: 0.25, resetsAt: Date.parse("2026-12-25T13:00:00Z") },
			// An average without a figure says nothing; a limit of nothing is used up by any spend.
			{ label: "Company", period: "month", used: 1, resetsAt: Date.parse("2027-01-01T00:00:00Z") },
		]);
	});

	it("reads no windows from an organization without budgets", async () => {
		assert.deepEqual(budgetWindows(await fixture("radius-budgets-none.json")), []);
		assert.deepEqual(budgetWindows({ ok: false }), []);
	});

	it("reads the member's own seat as a monthly window until the membership's period ends", async () => {
		assert.deepEqual(seatWindows(await fixture("radius-membership-seat.json"), "user_me"), [
			{
				label: "Monthly allowance · Pro",
				period: "month",
				used: 0.25,
				resetsAt: Date.parse("2027-01-01T00:00:00Z"),
			},
		]);
		assert.deepEqual(seatWindows(await fixture("radius-membership-seat.json"), "user_nobody"), []);
		assert.deepEqual(seatWindows(await fixture("radius-membership-none.json"), "user_me"), []);
	});

	it("reads the credits available", async () => {
		assert.deepEqual(balanceCredits(await fixture("radius-balance.json")), { remaining: 12.4, currency: "USD" });
		assert.equal(balanceCredits({ ok: true }), null);
	});
});

describe("asking Radius", () => {
	it("answers the budgets when some cover the member, asking for the member's own figures", async () => {
		const { fetch, requests } = fakeFetch({ [BUDGETS]: { body: await fixture("radius-budgets-member.json") } });
		const radius = access();
		const reading = await radiusSource(() => radius, fetch).read(usageRead(RADIUS).read);
		assert.equal(reading.windows.length, 3);
		assert.equal(reading.credits, null);
		assert.deepEqual(
			requests.map(({ url }) => url),
			[`https://gateway.radius.test${BUDGETS}`],
		);
		assert.equal(requests[0]?.headers.authorization, "Bearer radius-bearer");
	});

	it("answers the seat when no budget covers the member", async () => {
		const { fetch, requests } = fakeFetch({
			[BUDGETS]: { body: await fixture("radius-budgets-none.json") },
			[MEMBERSHIP]: { body: await fixture("radius-membership-seat.json") },
		});
		const reading = await radiusSource(access, fetch).read(usageRead(RADIUS).read);
		assert.deepEqual(
			reading.windows.map(({ label }) => label),
			["Monthly allowance · Pro"],
		);
		assert.equal(requests.length, 2);
	});

	it("answers the credits without budgets or a seat, as for this account today", async () => {
		const { fetch, requests } = fakeFetch({
			[BUDGETS]: { body: await fixture("radius-budgets-none.json") },
			[MEMBERSHIP]: { body: await fixture("radius-membership-none.json") },
			[BALANCE]: { body: await fixture("radius-balance.json") },
		});
		const reading = await radiusSource(access, fetch).read(usageRead(RADIUS).read);
		assert.deepEqual(reading, { windows: [], credits: { remaining: 12.4, currency: "USD" } });
		assert.equal(requests.length, 3);
	});

	it("goes on past an answer it may not read, and fails with the last refusal when none answers", async () => {
		const { fetch } = fakeFetch({
			[BUDGETS]: { status: 403, body: {} },
			[MEMBERSHIP]: { status: 403, body: {} },
			[BALANCE]: { body: await fixture("radius-balance.json") },
		});
		assert.equal((await radiusSource(access, fetch).read(usageRead(RADIUS).read)).credits?.remaining, 12.4);
		const none = fakeFetch({
			[BUDGETS]: { status: 403, body: {} },
			[MEMBERSHIP]: { status: 403, body: {} },
			[BALANCE]: { status: 403, body: {} },
		});
		await assert.rejects(radiusSource(access, none.fetch).read(usageRead(RADIUS).read), /answered 403/);
	});

	it("goes on past an answer that isn't there", async () => {
		// No route for the budgets or the membership: the fake answers 404.
		const { fetch, requests } = fakeFetch({ [BALANCE]: { body: await fixture("radius-balance.json") } });
		assert.equal((await radiusSource(access, fetch).read(usageRead(RADIUS).read)).credits?.remaining, 12.4);
		assert.equal(requests.length, 3);
	});

	it("fails the read when the budgets can't be read, never telling the seat or the balance in their place", async () => {
		const others = {
			[MEMBERSHIP]: { body: await fixture("radius-membership-seat.json") },
			[BALANCE]: { body: await fixture("radius-balance.json") },
		};
		const failures = [
			[{ status: 500, body: {} }, /answered 500/],
			[{ status: 429, body: {} }, /answered 429/],
			[{ body: null, text: "<html>" }, /no JSON/],
			[{ unreachable: true }, /couldn't be reached/],
		] as const;
		for (const [answer, words] of failures) {
			const { fetch, requests } = fakeFetch({ [BUDGETS]: answer, ...others });
			await assert.rejects(radiusSource(access, fetch).read(usageRead(RADIUS).read), words);
			assert.equal(requests.length, 1, `nothing asked after ${words}`);
		}
	});

	it("fails the read when the seat can't be read, never telling the balance in its place", async () => {
		const { fetch, requests } = fakeFetch({
			[BUDGETS]: { body: await fixture("radius-budgets-none.json") },
			[MEMBERSHIP]: { status: 503, body: {} },
			[BALANCE]: { body: await fixture("radius-balance.json") },
		});
		await assert.rejects(radiusSource(access, fetch).read(usageRead(RADIUS).read), /answered 503/);
		assert.equal(requests.length, 2);
	});

	it("tells the read's own end as it is, not as the network's", async () => {
		const ended = new Error("the account's service took too long to answer");
		const { context, cancel } = withCancel(BACKGROUND_CONTEXT);
		cancel(ended);
		const fetch = (async (_input: unknown, init?: RequestInit) => {
			throw init?.signal?.reason;
		}) as typeof globalThis.fetch;
		const { read } = usageRead(RADIUS);
		await assert.rejects(radiusSource(access, fetch).read({ ...read, context }), /took too long/);
	});

	it("stops at a refused sign-in, in words without the bearer", async () => {
		const { fetch, requests } = fakeFetch({ [BUDGETS]: { status: 401, body: { echo: "radius-bearer" } } });
		await assert.rejects(radiusSource(access, fetch).read(usageRead(RADIUS).read), (error: Error) => {
			assert.match(error.message, /sign in to Radius again/);
			assert.doesNotMatch(error.message, /radius-bearer/);
			return true;
		});
		assert.equal(requests.length, 1);
	});

	it("fails while the Pi isn't signed in to Radius, asking nothing", async () => {
		const { fetch, requests } = fakeFetch({});
		await assert.rejects(radiusSource(() => undefined, fetch).read(usageRead(RADIUS).read), /isn't signed in/);
		assert.equal(requests.length, 0);
	});
});
