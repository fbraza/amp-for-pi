// The usage format every host may read: how much of a model account's limits is used (`Usage`), and the object a page
// holds for one model provider's (`ProviderUsage`). Data only, plus the one rule the picker and any other reader share
// to pick the line it shows (`weeklyUsage`: the week's limit, else another period's, else the credits). The plugins of this repository import it by relative path, another
// repository through an npm dependency on this one (`package.json`'s `exports`): each a copy, and Chord binds
// `ProviderUsage` by its name and version, never by the object.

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
 * words: the windows and credits are then the last good read's and `readAt` that read's time, not the failure's, so
 * a reader shows them as of then, beside the error. They are kept so for a quarter of an hour at most, and a window
 * only until its `resetsAt`; with none left (or none ever read) `windows` is empty, `credits` `null` and `readAt`
 * when the read failed.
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

/** The periods a line falls back to without a weekly window, the longest first: of equally used ones it wins. */
const OTHER_PERIODS: readonly UsagePeriod[] = ["month", "day", "five_hours"];

/**
 * The line to show for a model of family `family` (none: the account) in `usage`: the most used of the weekly windows
 * that limit it, its family's and the account's (an account's week stops every model, a family's only its own: a
 * family's untouched window never hides an account's spent one); without a weekly one, the most used of the windows
 * of another period that limit it (an account limited by the month only, as a membership's seat is: the window's
 * `period` says which, so a reader names the line by it); else the credits; else `undefined` (no line). It looks at
 * the figures only: whether they are the account's now is `usage.error`'s and `usage.readAt`'s to say.
 */
export function weeklyUsage(usage: Usage | null | undefined, family?: string): UsageLine | undefined {
	if (usage === null || usage === undefined) return undefined;
	const limiting = usage.windows.filter(
		(window) => window.model === undefined || (family !== undefined && window.model === family),
	);
	const window =
		mostUsed(limiting.filter((window) => window.period === "week")) ??
		mostUsed(OTHER_PERIODS.flatMap((period) => limiting.filter((window) => window.period === period)));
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
