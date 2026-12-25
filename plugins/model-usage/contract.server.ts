// The core's API for other plugins' server code: the registry a source plugin contributes to (`UsageSources`) and what
// a source is handed. A source knows one kind of account (Anthropic's subscription, Radius's organization…) and reads
// its usage from that account's service; the core decides who may read it, when to read and how long to keep it.

import type { Context, Ctx, PiRoamPrincipal, TableItem } from "@earendil-works/pi-roam/v1";
import type { ProviderId, RequestAuth } from "@earendil-works/pi-roam/v1/providers";
import type { Credits, UsageWindow } from "./contract.ts";
import { modelUsagePlugin } from "./plugin.ts";

/**
 * A model provider as a source tells whether it knows its account: the provider (its thing's id), its thing's kind
 * (`pi.providers.anthropic`, `pi.radius.models`…), its pi-ai provider (`anthropic`; `undefined` while its login can't
 * be read) and how it signed in (`api_key`, `oauth`; `undefined` alike).
 */
export type UsageAccount = {
	readonly provider: ProviderId;
	readonly kind: string;
	readonly providerType: string | undefined;
	readonly method: "api_key" | "oauth" | undefined;
};

/** What a source read of an account: its limits and its credits (`null`: none). */
export type UsageReading = {
	readonly windows: readonly UsageWindow[];
	readonly credits: Credits | null;
};

/**
 * What a source reads with: the account, a root's call scope as the server (`ctx`, which bypasses ticks: the core
 * checked the caller already), an abort (`context`: the read's, under a deadline), and the provider's request auth
 * (`authorize`: `ModelProvider.authorize({})` held as the server, its key fresh; refused for a provider with a
 * configuration, which answers only for a model's definition).
 */
export type UsageRead = {
	readonly account: UsageAccount;
	readonly ctx: Ctx<PiRoamPrincipal>;
	readonly context: Context;
	authorize(): Promise<RequestAuth>;
};

/**
 * One kind of account's usage: an id (for logs and the cache), whether it knows `account`, and reading it. A read
 * that fails throws an `Error` whose message people may see (the core keeps the last good reading beside it); it
 * never puts a key or a token into one.
 */
export type UsageSource = {
	readonly id: string;
	matches(account: UsageAccount): boolean;
	read(read: UsageRead): Promise<UsageReading>;
};

/**
 * The usage sources, in the order of their plugins' names: the first that matches an account answers for it.
 * Contributor: each source plugin (`fbraza.usage-anthropic`, `fbraza.usage-radius`…), one or more sources each.
 * Consumer: the core's `ProviderUsage`. With the core off a contribution waits unread.
 */
export const UsageSources = modelUsagePlugin.registry<readonly UsageSource[], readonly TableItem<UsageSource>[]>(
	"sources",
	{ version: 1 },
);
