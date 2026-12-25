// What the account billing a model has left this week, for the picker's detail panel: Amp's "Weekly limit 95% left ·
// resets in 5d 19h" over a bar, or "$12.40 credits left" without one. The numbers come from the model usage plugins
// (`USAGE-CONTRACT.md`; the repository `@fbraza/model-usage`: a core plugin holding one `ProviderUsage` per account, a
// source plugin per kind of account), whose contract this plugin carries a copy of (its npm dependency). With the core
// plugin off, or no source for the account, the hold answers nothing and the panel shows no usage line.

import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { useWeeklyUsage as useUsageLine } from "@fbraza/model-usage/contract.web";
import { preview } from "./preview.ts";

/** An account's weekly window (`used` of it, 0 to 1; when it starts again, epoch ms) or its credits left. */
export type WeeklyUsage =
	| { readonly kind: "window"; readonly used: number; readonly resetsAt: number | null }
	| { readonly kind: "credits"; readonly remaining: number; readonly currency: string };

/**
 * What the account `provider` has left this week, for a model of `family` ("opus", "sonnet"…) where the account counts
 * that family apart: its week's window for the family, else the account's week, else its credits; `undefined` for no
 * line. Held only while a caller renders it (the picker's open card).
 */
export function useWeeklyUsage(provider: ProviderId, family?: string): WeeklyUsage | undefined {
	const line = useUsageLine(provider, family);
	// The pictures' line (`preview.ts`), where the test Pi has no usage plugin.
	const shown = preview()?.usage;
	if (shown !== undefined) return shown;
	if (line === undefined) return undefined;
	if (line.kind === "window") return { kind: "window", used: line.window.used, resetsAt: line.window.resetsAt };
	// No credits is no line: an account billed otherwise (a plan, a subscription) says nothing by "$0.00 left".
	return line.credits.remaining > 0
		? { kind: "credits", remaining: line.credits.remaining, currency: line.credits.currency }
		: undefined;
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
