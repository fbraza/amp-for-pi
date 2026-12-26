// A Claude subscription's limits, as Anthropic's OAuth usage endpoint tells them (the one Claude Code's `/usage`
// reads): `GET https://api.anthropic.com/api/oauth/usage` with the subscription's OAuth access token as a bearer and
// the OAuth beta header. Its answer names each limit by a key, each `{ utilization, resets_at }` or `null`:
//
//   five_hour            the five-hour limit                     -> period five_hours, the whole account
//   seven_day            the weekly limit                        -> period week, the whole account
//   seven_day_<family>   a model family's weekly limit (opus…)   -> period week, model <family>
//
// `utilization` is a percentage (35.0 is 35 %), `resets_at` an ISO time or `null`. The endpoint isn't documented:
// the parse takes what it knows and skips the rest, so a new key or a changed one leaves the others readable. An
// account signed in with an API key has no such limits: nothing is asked for it.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { UsageRead, UsageReading } from "../model-usage/contract.server.ts";
import type { UsageWindow } from "../model-usage/contract.ts";

export const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";

/** The beta Anthropic's OAuth endpoints ask for. */
export const OAUTH_BETA = "oauth-2025-04-20";

/** How a family's weekly key starts. */
const WEEKLY = "seven_day_";

/** Weekly keys that are no model family: their limits are not one model's. */
const NOT_A_FAMILY = new Set(["oauth_apps"]);

/** A model family as its key names it: one word ("opus", "sonnet", "haiku"). */
const FAMILY = /^[a-z][a-z0-9]*$/;

const EMPTY: UsageReading = { windows: [], credits: null };

/** Reads the usage of an Anthropic account with `fetch`: its limits for a subscription, none for an API key. */
export async function readAnthropic(read: UsageRead, fetch: typeof globalThis.fetch): Promise<UsageReading> {
	if (read.account.method === "api_key") return EMPTY;
	const { auth } = await read.authorize();
	const token = auth.apiKey;
	if (token === undefined || token === "") throw new Error("Anthropic: the account gave no sign-in to read its usage");
	const signal = read.context.abortSignal;
	const response = await fetch(USAGE_URL, {
		headers: { authorization: `Bearer ${token}`, "anthropic-beta": OAUTH_BETA, accept: "application/json" },
		redirect: "error",
		...(signal === undefined ? {} : { signal }),
	}).catch((error: unknown) => {
		// The read's own end (its deadline) is told in the core's words; anything else is the network's, whose words
		// ("fetch failed") tell people nothing.
		if (signal?.aborted === true) throw error;
		throw new Error("Anthropic couldn't be reached for the usage");
	});
	if (!response.ok) throw new Error(refusal(response.status));
	const body: unknown = await response.json().catch(() => {
		throw new Error("Anthropic: the usage answer was no JSON");
	});
	return { windows: anthropicWindows(body), credits: null };
}

/** Anthropic's refusal in words people may read, from its status alone (its body may echo the request). */
function refusal(status: number): string {
	if (status === 401) return "Anthropic refused the sign-in: sign in to the Anthropic provider again";
	if (status === 403) return "Anthropic refused to tell this account's usage";
	if (status === 429) return "Anthropic asked to wait before reading the usage again";
	return `Anthropic answered ${status} for the usage`;
}

/** The limits Anthropic's usage answer `body` holds, in its keys' order; anything it doesn't know is skipped. */
export function anthropicWindows(body: unknown): UsageWindow[] {
	if (!isRecord(body)) return [];
	const windows: UsageWindow[] = [];
	for (const [key, value] of Object.entries(body)) {
		const shape = shapeOf(key);
		if (shape === undefined || !isRecord(value)) continue;
		const used = shareOf(value.utilization);
		if (used === undefined) continue;
		windows.push({ ...shape, used, resetsAt: timeOf(value.resets_at) });
	}
	return windows;
}

/** What limit key `key` names, its label, period and family; `undefined` for a key that is no limit known here. */
function shapeOf(key: string): Omit<UsageWindow, "used" | "resetsAt"> | undefined {
	if (key === "five_hour") return { label: "5-hour limit", period: "five_hours" };
	if (key === "seven_day") return { label: "Weekly limit", period: "week" };
	if (!key.startsWith(WEEKLY)) return undefined;
	const family = key.slice(WEEKLY.length);
	if (NOT_A_FAMILY.has(family) || !FAMILY.test(family)) return undefined;
	return { label: `Weekly limit · ${family[0]?.toUpperCase()}${family.slice(1)}`, period: "week", model: family };
}

/** A utilization as a share: Anthropic's percentage over 100, clamped to 0..1; `undefined` when it is no number. */
function shareOf(value: unknown): number | undefined {
	const percent = typeof value === "string" ? Number(value) : value;
	if (typeof percent !== "number" || !Number.isFinite(percent)) return undefined;
	return Math.min(1, Math.max(0, percent / 100));
}

/** An ISO time as epoch ms; `null` for none or one that can't be read. */
function timeOf(value: unknown): EpochMs | null {
	if (typeof value !== "string") return null;
	const at = Date.parse(value);
	return Number.isNaN(at) ? null : (at as EpochMs);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
