// The core's API for pages: a provider's usage as a hook, and the one line a picker shows for a model. Holding is
// reading: the server asks the account's service only while some page holds the provider's usage, so a picker calls
// these while its card is open, not while it is closed.

import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { ProviderUsage, type Usage, type UsageLine, weeklyUsage } from "./contract.ts";

const READ = ["usage"] as const;

/**
 * Provider `provider`'s usage while the page holds it (none: no hold): `undefined` while it loads, while the core
 * plugin is off, and for someone who may not read the provider; `null` while no source knows its kind of account.
 * With an `error` its figures are the last good read's, of `readAt`: show them as of then, beside the error.
 */
export function useProviderUsage(provider: ProviderId | undefined): Usage | null | undefined {
	const hold = useHeld(ProviderUsage, provider === undefined ? undefined : { provider }, READ);
	return hold.kind === "ready" ? hold.held.data.usage : undefined;
}

/**
 * The usage line for a model of family `family` ("opus", "sonnet"…; none: the account's) of provider `provider`: the
 * most used of its family's and the account's weekly windows, else of their windows of another period, else the
 * credits left, else `undefined` (no line), as `weeklyUsage` picks. It tells nothing of a failed read: a reader that
 * shows the failure, or the figures' age, takes `useProviderUsage` and `weeklyUsage`.
 */
export function useWeeklyUsage(provider: ProviderId | undefined, family?: string): UsageLine | undefined {
	return weeklyUsage(useProviderUsage(provider), family);
}
