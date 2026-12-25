// Which account Plan limits reads and which of its limits it shows, pure (`test/limits.test.ts`): Anthropic's alone for
// now, the nearest one new sessions are offered (rows come nearest last); its five-hour and weekly windows of the
// whole account, in that order (a model family's weekly window is the picker's to show).
import { BUILT_IN_PROVIDERS, type ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { Usage, UsageWindow } from "../../model-usage/contract.ts";
import { countsAsClaude } from "./preview.ts";

/** Anthropic's pi-ai provider name, folded: what `ProviderRows.providerName` says of an Anthropic account. */
const ANTHROPIC = (
	BUILT_IN_PROVIDERS.find((each) => each.providerType === "anthropic")?.name ?? "Anthropic"
).toLowerCase();

/** The Anthropic account Plan limits reads among `rows`: the nearest; none without one. */
export function claudeAccount(rows: readonly ProviderRows[] | undefined): ProviderRows | undefined {
	return rows?.findLast((row) => row.providerName.toLowerCase() === ANTHROPIC || countsAsClaude(row));
}

/** One limit as the section shows it. */
export type Limit = {
	readonly period: "five_hours" | "week";
	/** How much of it is used, 0 to 1. */
	readonly used: number;
	/** When it starts again, epoch ms; `null` when the service doesn't say. */
	readonly resetsAt: number | null;
};

/** The account's five-hour and weekly windows in `usage`, in that order; none without a reading. */
export function limitsOf(usage: Usage | null | undefined): readonly Limit[] {
	if (usage === null || usage === undefined) return [];
	const account = (period: Limit["period"]): UsageWindow | undefined =>
		usage.windows.find((window) => window.period === period && window.model === undefined);
	return (["five_hours", "week"] as const).flatMap((period) => {
		const window = account(period);
		return window === undefined ? [] : [{ period, used: window.used, resetsAt: window.resetsAt }];
	});
}
