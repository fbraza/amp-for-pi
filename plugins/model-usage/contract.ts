// The usage format every host may read: how much of a model account's limits is used (`Usage`), and the object a page
// holds for one model provider's (`ProviderUsage`). Data only, plus the one rule the picker and any other reader share
// to pick the line it shows (`weeklyUsage`). Another repository takes this file through the npm package
// `@fbraza/model-usage` (`@fbraza/model-usage/contract`), a copy pinned to a version: Chord binds `ProviderUsage` by
// its name and version, never by the object.

import { arr, EpochMs, nul, num, obj, oneOf, opt, Server, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { modelUsagePlugin } from "./plugin.ts";

/** How long a limit's window runs before it starts again. */
export const UsagePeriod = oneOf("five_hours", "day", "week", "month");

/** How long a limit's window runs (see `UsagePeriod`). */
export type UsagePeriod = Static<typeof UsagePeriod>;

/**
 * One limit of an account: what its service calls it (`label`), how long it runs (`period`), how much of it is used
 * (`used`, 0 to 1), when it starts again (`resetsAt`, epoch ms; `null` when the service doesn't say) and the model
 * family it is for (`model`: "opus", "sonnet"…; none, the whole account).
 */
export const UsageWindow = obj({
	label: str({ max: 200 }),
	period: UsagePeriod,
	used: num({ min: 0, max: 1 }),
	resetsAt: union([EpochMs, nul()]),
	model: opt(str({ max: 100 })),
});

/** One limit of an account (see `UsageWindow`). */
export type UsageWindow = Static<typeof UsageWindow>;

/** What an account has left to spend, in `currency` (an ISO code: "USD"). */
export const Credits = obj({ remaining: num(), currency: str({ max: 16 }) });

/** What an account has left to spend (see `Credits`). */
export type Credits = Static<typeof Credits>;

/**
 * An account's usage as its service told it at `readAt` (epoch ms): its limits (`windows`, none when it has none) and
 * its credits (`null` when it has none). `error` says why the last read failed, in the service's or the source's
 * words; the windows and credits are then the last good read's, if any.
 */
export const Usage = obj({
	windows: arr(UsageWindow, { max: 50 }),
	credits: union([Credits, nul()]),
	readAt: EpochMs,
	error: union([str({ max: 500 }), nul()]),
});

/** An account's usage (see `Usage`). */
export type Usage = Static<typeof Usage>;

/**
 * Model provider `provider`'s usage (Pi's model provider thing, as `ProviderRows.provider` names it), for whoever may
 * read that provider. `usage` is `null` while no source plugin knows its kind of account. It is read from the
 * account's service only while someone holds this object, and at most every few minutes per provider however many
 * hold it; with the core plugin off the hold waits `not_served`.
 */
export const ProviderUsage = modelUsagePlugin.remote("provider-usage", {
	version: 1,
	params: { provider: ProviderId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { usage: union([Usage, nul()]) },
});

/** The one usage line a picker shows: a limit's window, or the credits left. */
export type UsageLine =
	| { readonly kind: "window"; readonly window: UsageWindow }
	| { readonly kind: "credits"; readonly credits: Credits };

/**
 * The line to show for a model of family `family` (none: the account) in `usage`: the weekly window for that family,
 * else the account's weekly window, else the credits, else `undefined` (no line). Of several windows that fit, the
 * most used: it is the one that stops the account first.
 */
export function weeklyUsage(usage: Usage | null | undefined, family?: string): UsageLine | undefined {
	if (usage === null || usage === undefined) return undefined;
	const weekly = usage.windows.filter((window) => window.period === "week");
	const forFamily = family === undefined ? [] : weekly.filter((window) => window.model === family);
	const window = mostUsed(forFamily.length > 0 ? forFamily : weekly.filter((window) => window.model === undefined));
	if (window !== undefined) return { kind: "window", window };
	return usage.credits === null ? undefined : { kind: "credits", credits: usage.credits };
}

/** The most used of `windows`; the first of equals. */
function mostUsed(windows: readonly UsageWindow[]): UsageWindow | undefined {
	return windows.reduce<UsageWindow | undefined>(
		(most, window) => (most === undefined || window.used > most.used ? window : most),
		undefined,
	);
}
