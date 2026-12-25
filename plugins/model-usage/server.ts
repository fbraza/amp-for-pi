// The core on the server: the usage sources' registry, who may read a provider's usage (`reader.ts`), and
// `ProviderUsage`, which finds the source that knows the provider's kind of account and reads it, through the kept
// readings (`readings.ts`), only while someone holds it.
//
// A read is one root as the server: the provider's kind (`Things.kindOf`) and login (its `info`, held as
// `ModelProvider`), the first source that matches, then the source's read with the provider's request auth at hand.
// The server's hold of the provider passes no tick, so the caller was checked before (`admitReader`). The object's
// value follows the sources (a source plugin turned on or off answers at once) and is read again every few minutes
// while held; a read never blocks longer than `READ_MS`.

import {
	BACKGROUND_CONTEXT,
	type Ctx,
	defineFacet,
	type FacetHost,
	orderedEntries,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type TableItem,
	withCancel,
} from "@earendil-works/pi-roam/v1";
import { ModelProvider, type ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { type InterfaceHolder, ServerRuntime, Things, thingAs } from "@earendil-works/pi-roam/v1/server";
import { type UsageAccount, type UsageSource, UsageSources } from "./contract.server.ts";
import { ProviderUsage, type Usage } from "./contract.ts";
import { admitReader, serveUsageReader } from "./reader.ts";
import { RETRY_MS, Readings } from "./readings.ts";

/** How long one read of an account's service may take before it counts as failed. */
const READ_MS = 20_000;

export default defineFacet((host) => {
	// The sources in their plugins' order: the first that matches an account answers for it.
	host.serve(UsageSources, { compose: (table) => orderedEntries(table, (sources) => sources) });
	serveUsageReader(host);
	serveProviderUsage(host, new Readings());
});

/** Serves `ProviderUsage` on `host`, its reads kept in `readings`. */
export function serveProviderUsage(host: FacetHost<PiRoamPrincipal>, readings: Readings): void {
	host.serve(
		ProviderUsage,
		({ provider }, _principal, _admitted, self) => {
			const runtime = self.registry(ServerRuntime);
			const sources = self.registry(UsageSources);
			const asProvider = thingAs(self, ModelProvider);
			const usageNow = (list: readonly TableItem<UsageSource>[]) =>
				usageOf(provider, list, readings, runtime.value.host, asProvider);
			self.retryOn(sources);
			const usage = self.follow(sources, async (list, observer, context) => {
				const first = await usageNow(list);
				let last = first;
				// Asked every minute while held: the kept reading answers until it is stale (five minutes; a failure's,
				// one), so the service is asked again as soon as it may be, and an unchanged answer sends nothing.
				const timer = setInterval(() => {
					void usageNow(list).then(
						(now) => {
							if (JSON.stringify(now) === JSON.stringify(last)) return;
							last = now;
							observer.advance({ kind: "value", value: now, ops: [["r", now]], retired: false }, context);
						},
						() => {},
					);
				}, RETRY_MS);
				return { value: first, detach: () => clearInterval(timer) };
			});
			return { usage };
		},
		{ admit: admitReader },
	);
}

/**
 * Provider `provider`'s usage: `null` while it is no model provider or no source of `list` knows its account; else the
 * kept reading of the first source that does, or a new one.
 */
async function usageOf(
	provider: ProviderId,
	list: readonly TableItem<UsageSource>[],
	readings: Readings,
	host: ServerRuntime["host"],
	asProvider: InterfaceHolder<typeof ModelProvider>,
): Promise<Usage | null> {
	// The read runs to its deadline even when its holder lets go (a pointer moving between rows swaps the hold): its
	// answer is kept for the next holder, so passing over an account never asks its service again and again.
	const { context: read, cancel } = withCancel(BACKGROUND_CONTEXT);
	const deadline = setTimeout(() => cancel(new Error("model usage: the account's service took too long")), READ_MS);
	try {
		return await host.root(async (ctx) => {
			const account = await accountOf(provider, asProvider, ctx);
			if (account === null) return null;
			const source = list.find(({ value }) => matches(value, account))?.value;
			if (source === undefined) return null;
			return readings.usage(`${provider} ${source.id}`, () =>
				source.read({
					account,
					ctx,
					context: read,
					authorize: async () => {
						const ref = await asProvider({ workspace: PI_WORKSPACE, thing: provider }, ctx);
						// The server is granted every member: `authorize` is there.
						return ref.authorize!({}, ctx);
					},
				}),
			);
		}, read);
	} finally {
		clearTimeout(deadline);
	}
}

/** Whether `source` knows `account`; a source that throws knows none. */
function matches(source: UsageSource, account: UsageAccount): boolean {
	try {
		return source.matches(account);
	} catch {
		return false;
	}
}

/**
 * Provider `provider` as the sources match it: its kind, and its login as its `info` says (held as the server, which
 * sees every thing wherever it lives); `null` when it is no thing, or no model provider.
 */
async function accountOf(
	provider: ProviderId,
	asProvider: InterfaceHolder<typeof ModelProvider>,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<UsageAccount | null> {
	const kind = await (await ctx.get(Things, {})).kindOf({ thing: provider }, ctx);
	if (kind === null) return null;
	try {
		const ref = await asProvider({ workspace: PI_WORKSPACE, thing: provider }, ctx);
		const { providerType, method } = ref.info.value;
		return { provider, kind, providerType, method };
	} catch {
		// A thing of a kind that implements no `ModelProvider`, or one removed meanwhile.
		return null;
	}
}
