// A Radius organization's usage for its member this Pi is signed in as, from Radius's API at the Pi's gateway with the
// Pi's own Radius sign-in (`RadiusAccess`: gateway, organization, principal and a fresh bearer). Three answers, in
// order, the first that has something wins:
//
// 1. The budgets that cover the member (`GET /v1/organizations/{org}/budgets/usage`, the member's own selection, as a
//    manager gets averages unless asked so): each budget's limits by period (five_hours, day, week, month), each a
//    per-member and a shared amount (used of limit, in the organization's currency, and when it resets). A limit is a
//    window of its period, its share the larger of the two: whichever stops the member first.
// 2. The member's membership seat (`/billing/membership`): its allowance this month and how much of it is used, a
//    monthly window that resets when the membership's period ends.
// 3. The organization's balance (`/billing/balance`): the credits available.
//
// Only an answer Radius has (budgets that cover nobody, no seat) or says the member may not read or isn't there (403,
// 404) leaves the next one to try. Anything else fails the whole read (a refused sign-in, a 5xx, a network failure, an
// answer that is no JSON): going on would tell a seat or a balance as the usage of an account whose budgets just
// couldn't be read, kept as a good reading.
//
// The shapes are those Radius's API answered on 2026-12-25 (its MCP tools `budgets_usage_list`,
// `billing_membership_read` and `billing_balance_read` name the same routes); the parse takes what it knows and skips
// the rest.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { RadiusAccessValue } from "@earendil-works/pi-roam/v1/server/radius";
import type { UsageRead, UsageReading } from "../model-usage/contract.server.ts";
import type { Credits, UsagePeriod, UsageWindow } from "../model-usage/contract.ts";

const PERIODS: ReadonlySet<string> = new Set<UsagePeriod>(["five_hours", "day", "week", "month"]);

/** The statuses that say an answer isn't the member's to read, or isn't there: the next answer is tried. */
const NOT_FOR_THE_MEMBER: ReadonlySet<number> = new Set([403, 404]);

/** Reads the usage of the Radius organization `access` is signed in to, as its member, with `fetch`. */
export async function readRadius(
	access: RadiusAccessValue | undefined,
	read: UsageRead,
	fetch: typeof globalThis.fetch,
): Promise<UsageReading> {
	if (access === undefined) throw new Error("Radius: this Pi isn't signed in to Radius");
	const bearer = await access.token(read.context);
	const organization = `/v1/organizations/${encodeURIComponent(access.organization)}`;
	const get = (path: string) => getJson(fetch, access.gateway, bearer, path, read.context.abortSignal);
	const member = encodeURIComponent(access.principal);
	// A refusal of one answer (a member who may not read billing, a route this organization hasn't) leaves the next
	// one to try; any other failure is the read's.
	let refused: Refused | undefined;
	const tried = async <T>(path: string, parse: (body: unknown) => T): Promise<T | undefined> => {
		try {
			return parse(await get(path));
		} catch (error) {
			if (!(error instanceof Refused) || !NOT_FOR_THE_MEMBER.has(error.status)) throw error;
			refused = error;
			return undefined;
		}
	};
	const budgets = await tried(
		`${organization}/budgets/usage?selection=principal&principalId=${member}`,
		budgetWindows,
	);
	if (budgets !== undefined && budgets.length > 0) return { windows: budgets, credits: null };
	const seat = await tried(`${organization}/billing/membership`, (body) => seatWindows(body, access.principal));
	if (seat !== undefined && seat.length > 0) return { windows: seat, credits: null };
	const credits = await tried(`${organization}/billing/balance`, balanceCredits);
	if (credits !== undefined && credits !== null) return { windows: [], credits };
	if (refused !== undefined) throw refused;
	return { windows: [], credits: null };
}

/**
 * One GET of Radius's API, its JSON; a refusal throws `Refused` in words people may read, from its status alone, and
 * a request that got no answer says so.
 */
async function getJson(
	fetch: typeof globalThis.fetch,
	gateway: string,
	bearer: string,
	path: string,
	signal: AbortSignal | undefined,
): Promise<unknown> {
	const response = await fetch(new URL(path, gateway), {
		headers: { authorization: `Bearer ${bearer}`, accept: "application/json" },
		redirect: "error",
		...(signal === undefined ? {} : { signal }),
	}).catch((error: unknown) => {
		// The read's own end (its deadline) is told in the core's words; anything else is the network's, whose words
		// ("fetch failed") tell people nothing.
		if (signal?.aborted === true) throw error;
		throw new Error("Radius couldn't be reached for the usage");
	});
	if (!response.ok) throw new Refused(response.status);
	return response.json().catch(() => {
		throw new Error("Radius: the usage answer was no JSON");
	});
}

/** Radius's refusal, in words people may read, from its status alone (its body may echo the request). */
class Refused extends Error {
	readonly status: number;

	constructor(status: number) {
		super(
			status === 401
				? "Radius refused this Pi's sign-in: sign in to Radius again"
				: `Radius answered ${status} for the usage`,
		);
		this.status = status;
	}
}

/** The budgets' limits in `body` (budgets/usage's answer) as windows, an enabled budget's only. */
export function budgetWindows(body: unknown): UsageWindow[] {
	const budgets = field(field(body, "overview"), "budgets");
	if (!Array.isArray(budgets)) return [];
	const windows: UsageWindow[] = [];
	for (const entry of budgets) {
		const budget = field(entry, "budget");
		if (field(budget, "enabled") === false) continue;
		const name = field(budget, "name");
		const limits = field(entry, "limits");
		if (!Array.isArray(limits)) continue;
		for (const limit of limits) {
			const period = field(limit, "period");
			if (typeof period !== "string" || !PERIODS.has(period)) continue;
			// The larger share of the member's and the shared amount: the one that stops the member first.
			const amounts = [field(limit, "perMember"), field(limit, "shared")]
				.map(amountOf)
				.filter((amount) => amount !== undefined)
				.sort((a, b) => b.used - a.used);
			const binding = amounts[0];
			if (binding === undefined) continue;
			windows.push({
				label: typeof name === "string" && name !== "" ? name : "Budget",
				period: period as UsagePeriod,
				used: binding.used,
				resetsAt: binding.resetsAt,
			});
		}
	}
	return windows;
}

/** A budget's amount (`{ limit, used, resetAt }`) as a share and a reset; `undefined` when it says no usage. */
function amountOf(amount: unknown): { readonly used: number; readonly resetsAt: EpochMs | null } | undefined {
	const limit = field(amount, "limit");
	const used = field(amount, "used");
	if (typeof limit !== "number" || typeof used !== "number" || !Number.isFinite(limit) || !Number.isFinite(used)) {
		return undefined;
	}
	// A limit of nothing is used up by any spend.
	const share = limit > 0 ? used / limit : used > 0 ? 1 : 0;
	return { used: Math.min(1, Math.max(0, share)), resetsAt: timeOf(field(amount, "resetAt")) };
}

/** The member `principal`'s seat in `body` (billing/membership's answer) as a monthly window; none without one. */
export function seatWindows(body: unknown, principal: string): UsageWindow[] {
	const seats = field(body, "seats");
	if (!Array.isArray(seats)) return [];
	const seat = seats.find((one) => field(one, "principal_id") === principal);
	const allowance = field(seat, "allowance");
	const used = field(seat, "used");
	if (typeof allowance !== "number" || typeof used !== "number" || !(allowance > 0)) return [];
	const tier = field(seat, "tier");
	const tiers = field(body, "tiers");
	const label = Array.isArray(tiers)
		? field(
				tiers.find((one) => field(one, "id") === tier),
				"label",
			)
		: undefined;
	return [
		{
			label: typeof label === "string" ? `Monthly allowance · ${label}` : "Monthly allowance",
			period: "month",
			used: Math.min(1, Math.max(0, used / allowance)),
			resetsAt: timeOf(field(field(body, "membership"), "current_period_end")),
		},
	];
}

/** The credits available in `body` (billing/balance's answer); `null` without a balance. */
export function balanceCredits(body: unknown): Credits | null {
	const available = field(field(body, "balance"), "available");
	if (typeof available !== "number" || !Number.isFinite(available)) return null;
	const currency = field(body, "currency");
	return { remaining: available, currency: typeof currency === "string" ? currency : "USD" };
}

/** `value`'s own field `name`, if `value` is an object. */
function field(value: unknown, name: string): unknown {
	return typeof value === "object" && value !== null && Object.hasOwn(value, name)
		? (value as Record<string, unknown>)[name]
		: undefined;
}

/** An ISO time as epoch ms; `null` for none or one that can't be read. */
function timeOf(value: unknown): EpochMs | null {
	if (typeof value !== "string") return null;
	const at = Date.parse(value);
	return Number.isNaN(at) ? null : (at as EpochMs);
}
