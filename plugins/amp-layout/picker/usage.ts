// What the account billing a model has left this week, for the picker's detail panel: Amp's "Weekly limit 95% left ·
// resets in 5d 19h" over a bar, or "$12.40 credits left" without one. The numbers come from the model usage plugins
// (`plugins/model-usage/USAGE-CONTRACT.md`: a core plugin holding one `ProviderUsage` per account, a source plugin
// per kind of account), whose contract this plugin carries a copy of (a relative import). With the core
// plugin off, or no source for the account, the hold answers nothing and the panel shows no usage line. A read that
// failed shows its words: alone, or under the last good read's figures with their time, which are not the account's
// now.

import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { type Usage, type UsagePeriod, weeklyUsage } from "../../model-usage/contract.ts";
import { useProviderUsage } from "../../model-usage/contract.web.ts";
import { preview } from "./preview.ts";

/** Why figures shown are not the account's now: the last read's failure (`error`), and when they were read. */
export type StaleUsage = { readonly error: string; readonly readAt: number };

/**
 * An account's limit window (`used` of it, 0 to 1; when it starts again, epoch ms; its `period`, none: a week) or its
 * credits left, each with `stale` when the last read failed and the figures are an earlier read's; or a failed read
 * with no figures to show (`failed`, its words).
 */
export type WeeklyUsage =
	| {
			readonly kind: "window";
			readonly used: number;
			readonly resetsAt: number | null;
			readonly period?: UsagePeriod;
			readonly stale?: StaleUsage;
	  }
	| { readonly kind: "credits"; readonly remaining: number; readonly currency: string; readonly stale?: StaleUsage }
	| { readonly kind: "failed"; readonly error: string };

/**
 * What the account `provider` has left this week, for a model of `family` ("opus", "sonnet"…) where the account counts
 * that family apart, as `shownUsage` tells its usage; `undefined` for no line. Held only while a caller renders it
 * (the picker's open card).
 */
export function useWeeklyUsage(provider: ProviderId, family?: string): WeeklyUsage | undefined {
	const usage = useProviderUsage(provider);
	// The pictures' line (`preview.ts`), where the test Pi has no usage plugin.
	return preview()?.usage ?? shownUsage(usage, family);
}

/**
 * The line for a model of `family` in `usage`: the most used of its family's and the account's weekly windows, else
 * of their windows of another period, else the credits (the usage contract's `weeklyUsage`); `undefined` for no
 * line. With a failed read, the figures carry its words and their own time (`stale`), and without figures the words
 * are the line (`failed`).
 */
export function shownUsage(usage: Usage | null | undefined, family?: string): WeeklyUsage | undefined {
	if (usage === null || usage === undefined) return undefined;
	const line = weeklyUsage(usage, family);
	const stale = usage.error === null ? {} : { stale: { error: usage.error, readAt: usage.readAt } };
	if (line?.kind === "window") {
		const { used, resetsAt, period } = line.window;
		return { kind: "window", used, resetsAt, period, ...stale };
	}
	// No credits is no line: an account billed otherwise (a plan, a subscription) says nothing by "$0.00 left".
	if (line?.kind === "credits" && line.credits.remaining > 0) {
		return { kind: "credits", remaining: line.credits.remaining, currency: line.credits.currency, ...stale };
	}
	return usage.error === null ? undefined : { kind: "failed", error: usage.error };
}

/** The time of day of `at` as the page's language writes it: "14:32", "2:32 PM". */
export function timeWords(at: number): string {
	return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(at);
}

/** How long until `at` from `now`, as Amp writes it: "5d 19h", "3h 20m", "12m"; `undefined` once it is past. */
export function untilWords(at: number, now: number): string | undefined {
	const minutes = Math.floor((at - now) / 60_000);
	if (minutes < 1) return undefined;
	const days = Math.floor(minutes / 1440);
	const hours = Math.floor((minutes % 1440) / 60);
	if (days > 0) return `${days}d ${hours}h`;
	return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** An amount of `currency` as the page's language writes money: "$12.40". */
export function moneyWords(amount: number, currency: string): string {
	try {
		return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
	} catch {
		// A currency Intl doesn't know (credits of a gateway's own): the number and its code.
		return `${amount.toFixed(2)} ${currency}`;
	}
}
