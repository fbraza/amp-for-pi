// The activity index on the server: every session's usage in hourly buckets (`buckets.ts`), fed by the sessions'
// workers (`ActivityFeed`, each its own session only, `indexer.ts`), read by people (`UsageActivity`).
//
// A conversation's feed is a bookmark, the last entry read: a batch is taken only after the bookmark it was read from,
// with its buckets and the new bookmark in one commit, so a batch sent twice (a retry, two workers of a session across
// a restart) counts once. A session removed for good leaves a mark here (`removed`), which refuses its late batches.
// Archiving removes nothing: its rows stay, and show again once it is restored.
//
// A person's read sums the window's buckets per session and model, then keeps the sessions they may read now, each
// asked as `SessionSearch` asks (`SessionAccess`'s Read, the name from `Locate`, a few at a time): an archived session
// is no session anyone reaches. The history's gathering (`gathering-server.ts`) reports its progress here, and waits
// for a worker to say it is caught up (`settle`).
import {
	allow,
	arr,
	type Ctx,
	callerKeyOf,
	constant,
	deny,
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	gte,
	inArray,
	int,
	isChordError,
	Locate,
	method,
	NOT_ASKED,
	nul,
	num,
	obj,
	type PersonId,
	type PiRoamPrincipal,
	query,
	type Reference,
	SessionId,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { SessionAccess } from "@earendil-works/pi-roam/v1/server";
import { ActivityFeed, ActivityHour, Bookmark, FeedBatch, Gathering, ModelSpent, UsageActivity } from "../contract.ts";
import { ampLayoutPlugin } from "../plugin.ts";
import { activityOf, type Bucket, bucketed, NO_SUMS, plus, windowsOf } from "./buckets.ts";

/** The index. It checks no caller: `ActivityFeed` and `UsageActivity` do. */
export const ActivityIndex = ampLayoutPlugin.local("activity-index", {
	version: 1,
	params: {},
	members: {
		/** The history's gathering under way (`null`: none). */
		gathering: union([Gathering, nul()]),
		/** Sets the gathering's progress. */
		progress: method(union([Gathering, nul()])),
		/** Where session `session`'s conversation `conversation` is read through (`Bookmark`). */
		bookmark: method(obj({ session: SessionId, conversation: ConversationKey }), Bookmark),
		/** Takes session `session`'s batch if it follows the bookmark; answers the bookmark now. */
		add: method(obj({ session: SessionId, batch: FeedBatch }), Bookmark),
		/** Session `session` is read through: marked, and every wait for it ends. */
		caughtUp: method(obj({ session: SessionId })),
		/** Of `sessions`, those read through once. */
		gathered: method(obj({ sessions: arr(SessionId) }), arr(SessionId)),
		/** Waits until session `session` says it is read through. */
		settle: method(obj({ session: SessionId })),
		/** Every session's usage from `since` on, per session. Raw: the caller checks who may read which. */
		windows: method(
			obj({ since: EpochMs }),
			arr(obj({ session: SessionId, hours: arr(ActivityHour), models: arr(ModelSpent) })),
		),
		/** Forgets session `session`, removed for good, and refuses its late batches. Safe to repeat. */
		remove: method(obj({ session: SessionId })),
	},
});

const Buckets = ampLayoutPlugin.table("activity-buckets", {
	version: 1,
	columns: {
		session: SessionId,
		conversation: str<ConversationKey>(),
		hour: EpochMs,
		provider: str(),
		model: str(),
		input: num(),
		output: num(),
		cacheRead: num(),
		cacheWrite: num(),
		cost: num(),
		answers: int(),
	},
	key: ["session", "conversation", "hour", "provider", "model"],
	indexes: { by_hour: ["hour"] },
});

const Bookmarks = ampLayoutPlugin.table("activity-bookmarks", {
	version: 1,
	columns: { session: SessionId, conversation: str<ConversationKey>(), through: int() },
	key: ["session", "conversation"],
});

/** The sessions read through once, and when. */
const Gathered = ampLayoutPlugin.table("activity-gathered", {
	version: 1,
	columns: { session: SessionId, at: EpochMs },
	key: ["session"],
});

/** The sessions removed for good: their late batches are refused. */
const Removed = ampLayoutPlugin.table("activity-removed", {
	version: 1,
	columns: { session: SessionId },
	key: ["session"],
});

export function serveActivity(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		ActivityIndex,
		(_params, self) => {
			const buckets = self.table(Buckets);
			const bookmarks = self.table(Bookmarks);
			const gathered = self.table(Gathered);
			const removed = self.table(Removed);
			const gathering = self.writable<Gathering | null>(null);
			const waits = new Map<SessionId, Set<() => void>>();
			return {
				gathering: self.derive([gathering], ([value]) => value),
				progress: async (value) => {
					gathering.set(value);
					return null;
				},
				bookmark: ({ session, conversation }, ctx) =>
					self.tx(async (tx) => {
						if ((await tx.get(removed, { session })) !== undefined) return null;
						return (await tx.get(bookmarks, { session, conversation }))?.through ?? 0;
					}, ctx),
				add: ({ session, batch }, ctx) =>
					self.tx(async (tx) => {
						if ((await tx.get(removed, { session })) !== undefined) return null;
						const { conversation, after, through, rows } = batch;
						const now = (await tx.get(bookmarks, { session, conversation }))?.through ?? 0;
						if (now !== after || through < after) return now;
						for (const bucket of bucketed(rows)) {
							const key = {
								session,
								conversation,
								hour: bucket.hour,
								provider: bucket.provider,
								model: bucket.model,
							};
							const before = await tx.get(buckets, key);
							tx.put(buckets, { ...key, ...plus(before ?? NO_SUMS, bucket) });
						}
						tx.put(bookmarks, { session, conversation, through });
						return through;
					}, ctx),
				caughtUp: async ({ session }, ctx) => {
					await self.tx(async (tx) => {
						if (
							(await tx.get(removed, { session })) === undefined &&
							(await tx.get(gathered, { session })) === undefined
						)
							tx.put(gathered, { session, at: epochNow() });
						return null;
					}, ctx);
					for (const done of waits.get(session) ?? []) done();
					return null;
				},
				gathered: ({ sessions }, ctx) =>
					sessions.length === 0
						? Promise.resolve([])
						: self.tx(async (tx) => {
								const found: SessionId[] = [];
								for await (const row of tx.rows(
									gathered,
									query(Gathered).where((c) => inArray(c.session, sessions)),
								))
									found.push(row.session);
								return found;
							}, ctx),
				settle: ({ session }, ctx) =>
					new Promise<null>((resolve, reject) => {
						const signal = ctx.abortSignal;
						const forSession = waits.get(session) ?? new Set();
						waits.set(session, forSession);
						const off = () => {
							forSession.delete(done);
							if (forSession.size === 0) waits.delete(session);
							signal?.removeEventListener("abort", aborted);
						};
						const done = () => {
							off();
							resolve(null);
						};
						const aborted = () => {
							off();
							reject(signal?.reason);
						};
						forSession.add(done);
						if (signal?.aborted === true) aborted();
						else signal?.addEventListener("abort", aborted);
					}),
				windows: ({ since }, ctx) =>
					self.tx(async (tx) => {
						const found: Bucket[] = [];
						for await (const row of tx.rows(
							buckets,
							query(Buckets).where((c) => gte(c.hour, since)),
						))
							found.push(row);
						return windowsOf(found).map(({ session, hours, models }) => ({
							session,
							hours: [...hours],
							models: [...models],
						}));
					}, ctx),
				remove: ({ session }, ctx) =>
					self.tx(async (tx) => {
						tx.deleteWhere(buckets, (c) => eq(c.session, session));
						tx.deleteWhere(bookmarks, (c) => eq(c.session, session));
						tx.deleteWhere(gathered, (c) => eq(c.session, session));
						tx.put(removed, { session });
						return null;
					}, ctx),
			};
		},
		// Batches come often while a session catches up: no second span for each.
		{ untraced: true },
	);
	host.serve(
		ActivityFeed,
		(_params, _principal, { session }, self) => {
			const index = self.get(ActivityIndex, {});
			return {
				bookmark: ({ conversation }, ctx) => index.bookmark({ session, conversation }, ctx),
				add: (batch, ctx) => index.add({ session, batch }, ctx),
				caughtUp: (_args, ctx) => index.caughtUp({ session }, ctx),
			};
		},
		{
			admit: (_params, principal) =>
				constant(
					principal.kind === "worker"
						? allow({ session: principal.session })
						: deny("amp layout: a session's worker only"),
				),
		},
	);
	host.serve(
		UsageActivity,
		(_params, _principal, { person }, self) => {
			const index = self.get(ActivityIndex, {});
			return {
				gathering: index.gathering,
				read: async ({ since }, ctx) => {
					const windows = await index.windows({ since }, ctx);
					const names = await readable(
						person,
						windows.map(({ session }) => session),
						ctx,
					);
					return activityOf(windows, names);
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(
					principal.kind === "person" ? allow({ person: principal.person }) : deny("amp layout: people only"),
				),
		},
	);
}

/** How many sessions are asked about at once: a bound on the references under way, not on the sessions. */
const AT_ONCE = 16;

/** Of `sessions`, those `person` may read now, by their names now. */
async function readable(
	person: PersonId,
	sessions: readonly SessionId[],
	ctx: Ctx<PiRoamPrincipal>,
): Promise<Map<SessionId, string>> {
	const names = new Map<SessionId, string>();
	for (let at = 0; at < sessions.length; at += AT_ONCE) {
		ctx.abortSignal?.throwIfAborted();
		const batch = sessions.slice(at, at + AT_ONCE);
		const found = await Promise.all(batch.map((session) => nameFor(person, session, ctx)));
		for (const [i, name] of found.entries()) if (name !== null) names.set(batch[i]!, name);
	}
	return names;
}

/** Session `session`'s name if `person` may read it now (Read on its agent thing), else `null`. */
async function nameFor(person: PersonId, session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<string | null> {
	const access = await ctx.get(SessionAccess, { session, callerKey: callerKeyOf({ kind: "person", person }) });
	try {
		const given = readOf(access);
		if (given === null) return null;
		const name = await nameOf(session, given.agentThing, ctx);
		return name !== null && readOf(access) !== null ? name : null;
	} finally {
		access.release();
	}
}

/** What `access` answers if it gives Read, else `null`. */
function readOf(access: Reference<typeof SessionAccess>) {
	const given = access.state.value.kind === "live" ? access.answer.value : null;
	return given?.ticks.includes("read") === true ? given : null;
}

/** Session `session`'s name as its agent thing `thing` is located; `null` where it isn't. */
async function nameOf(
	session: SessionId,
	thing: NonNullable<ReturnType<typeof readOf>>["agentThing"],
	ctx: Ctx<PiRoamPrincipal>,
): Promise<string | null> {
	try {
		const locate = await ctx.get(Locate, { ...NOT_ASKED, workspace: session, thing });
		try {
			const located = locate.state.value.kind === "live" ? locate.located.value : null;
			return located?.kind === "ready" ? (located.path.at(-1)?.name ?? null) : null;
		} finally {
			locate.release();
		}
	} catch (error) {
		if (isChordError(error) && error.code === "forbidden") return null;
		throw error;
	}
}
