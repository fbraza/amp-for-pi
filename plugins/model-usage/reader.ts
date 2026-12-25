// Who may read a provider's usage: whoever may read the provider itself (`ModelProvider`'s Read, a person let in on it
// with Viewer at least). `ProviderUsage` is hosted on the server and reads as the server, which no tick binds, so its
// admission asks this itself: the provider's place (`ThingPlace`, held as the server) and what that place gives the
// caller now (`Gives`), followed live, so a role taken away while the picker is open denies the hold at once.
//
// Only the provider's own place counts, not a workspace it is linked into: the picker names no workspace, and a
// provider is let in on from where it lives (Settings makes it in Pi or a place, and the places below see it from
// there). Someone who reads it only through a link is refused, which errs on the side of showing nothing.

import {
	type Admission,
	type AdmitSelf,
	allow,
	bool,
	type CallerKey,
	constant,
	deny,
	type FacetHost,
	type PiRoamPrincipal,
	type RefState,
	str,
	ThingPlace,
	untilAborted,
	type Watchable,
	type WorkspaceId,
	withCancel,
} from "@earendil-works/pi-roam/v1";
import { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { callerKey, Gives, ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { modelUsagePlugin } from "./plugin.ts";

/** Whether caller `callerKey` reads model provider `provider` now, followed live. */
export const UsageReader = modelUsagePlugin.local("usage-reader", {
	version: 1,
	params: { provider: ProviderId, callerKey: str<CallerKey>() },
	members: { reads: bool() },
});

/** Where a provider lives: its place, or `null` while it is given nowhere (removed, its place archived, no such thing). */
type Home = WorkspaceId | null;

/** What a place gives one caller, by thing (`Gives`' answers, the part read here). */
type Answers = Readonly<Record<string, { readonly ticks: readonly string[] }>>;

/** Serves `UsageReader` on `host`. */
export function serveUsageReader(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(UsageReader, ({ provider, callerKey }, self) => {
		const runtime = self.registry(ServerRuntime);
		// `undefined` until the place first answers: the follow below waits for it.
		const home = self.writable<Home | undefined>(undefined);
		self.open(
			async (context) => {
				const place = runtime.value.host.hold(ThingPlace, { thing: provider }, context);
				try {
					const watch = await place.state.watch(context);
					// The place's own state, live or denied; loading and waiting change nothing.
					const seen = (state: RefState) => {
						if (state.kind === "live") home.set(place.workspace.value);
						else if (state.kind === "failed" && state.cause.kind === "denied") home.set(null);
					};
					seen(watch.value);
					watch.start(async (call) => {
						if (call.kind === "value") seen(call.value);
					});
					// A provider moved to another place stays live: its place's member says where.
					void place.workspace.watch(context).then(
						(moves) =>
							moves.start(async (call) => {
								if (call.kind === "value" && place.state.value.kind === "live") home.set(call.value);
							}),
						() => {},
					);
					return place;
				} catch (error) {
					// Given up before its first answer: the close below never gets the hold.
					place.release();
					throw error;
				}
			},
			(place) => place.release(),
		);
		const reads = self.follow(home, async (workspace, observer, context) => {
			if (workspace === null) return { value: false, detach: () => {} };
			const { context: lifetime, cancel } = withCancel(context);
			try {
				const answers = await givenAt(runtime.value.host, workspace, callerKey, lifetime);
				const watch = await answers.watch(lifetime);
				let now = readsIn(watch.value, provider);
				watch.start(async (call) => {
					if (call.kind !== "value") return;
					const next = readsIn(call.value, provider);
					if (next === now) return;
					now = next;
					observer.advance({ kind: "value", value: next, ops: [["r", next]], retired: false }, context);
				});
				return { value: now, detach: cancel };
			} catch (error) {
				cancel();
				throw error;
			}
		});
		return { reads };
	});
}

/** What `workspace` gives `callerKey`, held as the server for as long as `lifetime` lasts. */
async function givenAt(
	host: ServerRuntime["host"],
	workspace: WorkspaceId,
	callerKey: CallerKey,
	lifetime: Parameters<typeof untilAborted>[0],
): Promise<Watchable<Answers>> {
	const held = Promise.withResolvers<Watchable<Answers>>();
	const root = host.root(async (ctx) => {
		held.resolve((await ctx.get(Gives, { workspace, callerKey })).answers);
		await untilAborted(lifetime);
	}, lifetime);
	root.catch((error: unknown) => held.reject(error));
	return held.promise;
}

/** Whether `answers` give Read on `provider` (an answer's ticks hold the ticks its ticks give: Manage gives Read). */
function readsIn(answers: Answers, provider: ProviderId): boolean {
	// Own keys only: a thing's id is no key of the object's prototype.
	return Object.hasOwn(answers, provider) && answers[provider]?.ticks.includes("read") === true;
}

const READER: Admission<Record<string, never>> = allow({});
const NOT_A_READER: Admission<never> = deny("model usage: you may not read this model provider");

/**
 * `ProviderUsage`'s admission: a person or agent who reads the provider (`UsageReader`); the server's own code too.
 */
export function admitReader(
	{ provider }: { readonly provider: ProviderId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> {
	if (principal.kind === "server") return constant(READER);
	const reader = self.get(UsageReader, { provider, callerKey: callerKey(principal) });
	return self.derive([reader.reads], ([reads]) => (reads ? READER : NOT_A_READER));
}
