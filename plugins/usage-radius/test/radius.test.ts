// The Radius source: the three answers it reads in order (budgets, the member's seat, the balance) and how each
// parses, which failures leave the next one to try (403, 404) and which fail the read, and that a refused sign-in
// never tells the bearer. The "none" fixtures and the balance's shape are Radius's own answers for a real account on
// 2026-12-25 (read through its MCP tools, which name the same routes; amounts changed); the budgets and the seat are
// built from the API's schema, as that account has neither.

import assert from "node:assert/strict";
import { it } from "node:test";
import type { Context } from "@earendil-works/pi-roam/v1";
import type { RadiusAccessValue } from "@earendil-works/pi-roam/v1/server/radius";
import { type Answer, account, fakeFetch, fixture, usageRead } from "../../../test-kit/fakes.ts";
import { RADIUS_MODELS, radiusSource } from "../server.ts";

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

it("answers the budgets when some cover the member, asking for the member's own figures", async () => {
	const { fetch, requests } = fakeFetch({ [BUDGETS]: { body: await fixture("radius-budgets-member.json") } });
	const radius = access();
	const reading = await radiusSource(() => radius, fetch).read(usageRead(RADIUS).read);
	// Each enabled budget's limits as windows, the larger of the member's and the shared share.
	assert.deepEqual(reading, {
		windows: [
			// 10 of 50 for the member, 400 of 1000 shared: the shared one stops the member first.
			{ label: "Engineering", period: "week", used: 0.4, resetsAt: Date.parse("2026-12-28T00:00:00Z") },
			{ label: "Engineering", period: "five_hours", used: 0.25, resetsAt: Date.parse("2026-12-25T13:00:00Z") },
			// An average without a figure says nothing; a limit of nothing is used up by any spend.
			{ label: "Company", period: "month", used: 1, resetsAt: Date.parse("2027-01-01T00:00:00Z") },
		],
		credits: null,
	});
	assert.deepEqual(
		requests.map(({ url }) => url),
		[`https://gateway.radius.test${BUDGETS}`],
	);
	assert.equal(requests[0]?.headers.authorization, "Bearer radius-bearer");
});

it("answers the seat when no budget covers the member, and the credits without a seat", async () => {
	const none = { [BUDGETS]: { body: await fixture("radius-budgets-none.json") } };
	const seat = fakeFetch({ ...none, [MEMBERSHIP]: { body: await fixture("radius-membership-seat.json") } });
	// The member's own seat among the organization's, monthly until the membership's period ends.
	assert.deepEqual(await radiusSource(access, seat.fetch).read(usageRead(RADIUS).read), {
		windows: [
			{
				label: "Monthly allowance · Pro",
				period: "month",
				used: 0.25,
				resetsAt: Date.parse("2027-01-01T00:00:00Z"),
			},
		],
		credits: null,
	});
	assert.equal(seat.requests.length, 2);
	// As for the account these answers were read from.
	const balance = fakeFetch({
		...none,
		[MEMBERSHIP]: { body: await fixture("radius-membership-none.json") },
		[BALANCE]: { body: await fixture("radius-balance.json") },
	});
	assert.deepEqual(await radiusSource(access, balance.fetch).read(usageRead(RADIUS).read), {
		windows: [],
		credits: { remaining: 12.4, currency: "USD" },
	});
	assert.equal(balance.requests.length, 3);
});

it("fails the read when the budgets can't be read, never telling the seat or the balance in their place: only a 403 or a 404 goes on", async () => {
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
	// Not the member's to read (403), or not there (no route: the fake answers 404): the next answer is told.
	const refusals: readonly Record<string, Answer>[] = [{ [BUDGETS]: { status: 403, body: {} } }, {}];
	for (const refused of refusals) {
		const { fetch, requests } = fakeFetch({ ...refused, ...others });
		const reading = await radiusSource(access, fetch).read(usageRead(RADIUS).read);
		assert.deepEqual(
			reading.windows.map(({ label }) => label),
			["Monthly allowance · Pro"],
		);
		assert.equal(requests.length, 2);
	}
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
