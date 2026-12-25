// What the account billing a model has left this week, for the picker's detail panel: Amp's "Weekly limit 95% left ·
// resets in 5d 19h" over a bar, or "$12.40 credits left" without one. The numbers come from the model usage plugins
// (`USAGE-CONTRACT.md`: a core plugin holding one `ProviderUsage` per account, a source plugin per kind of account);
// until they are wired in, `useWeeklyUsage` answers nothing and the panel shows no usage line.
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";

/** An account's weekly window (`used` of it, 0 to 1; when it starts again, epoch ms) or its credits left. */
export type WeeklyUsage =
	| { readonly kind: "window"; readonly used: number; readonly resetsAt: number | null }
	| { readonly kind: "credits"; readonly remaining: number; readonly currency: string };

/**
 * What the account `provider` has left this week, for a model of `family` ("opus", "sonnet"…) where the account counts
 * that family apart: its week's window for the family, else the account's week, else its credits; `undefined` for no
 * line. Held only while a caller renders it (the picker's open card).
 */
export function useWeeklyUsage(_provider: ProviderId, _family?: string): WeeklyUsage | undefined {
	return previewed();
}

/**
 * A value set on the page for the pictures alone (`screenshots/take.ts` sets `ampUsagePreview` on the window before it
 * opens the card), so the panel can be looked at with its usage line before any usage plugin answers one.
 */
function previewed(): WeeklyUsage | undefined {
	return (globalThis as { ampUsagePreview?: WeeklyUsage }).ampUsagePreview;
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
