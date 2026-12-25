// The activity history's gathering, on the server, after Pi's backup catch-up: a worker feeds the index only while it
// runs (`indexer.ts`), and a session nobody opens never runs one, so its usage would never show. Once the server is up,
// the gathering lists the live sessions touched within the page's longest window (`WINDOW_MS`), leaves out those read
// through once (the index's `gathered`), and wakes the others' workers one at a time, the most recently touched
// first: each held (`SessionStart`) until it says it is caught up, at most `BOUND_MS`, then let go. New usage comes
// only while a worker runs, and its feed reads it then, so a session read through once never needs waking again.
//
// Gentle on a Pi with many sessions: a woken worker idles a few minutes before it stops, so no more than `PER_IDLE`
// are woken within that time; a session that failed is left for the next gathering (the next server start). What is
// read through is stored, so a gathering cut off (a restart) goes on with the rest, never walks one again. Archived
// sessions are no rows of the World and are never woken. The progress (`ActivityIndex.progress`) is what the page shows
// while it goes on ("Gathering history…").
import {
	type Context,
	contribute,
	epochNow,
	type FacetHost,
	type Host,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	reportError,
	SelectionList,
	type SessionId,
	sessionOf,
	sleep,
	type WorkspaceId,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { SessionStart, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { threadsPlugin } from "../plugin.ts";
import { WINDOW_MS } from "./chart.ts";
import { ActivityIndex } from "./index-server.ts";
import { duePlan } from "./pacing.ts";

/** Every live session, in id order: what the gathering walks, held as the server at Pi. */
const LiveSessions = threadsPlugin.selection("activity-sessions", {
	kinds: [SessionWorkspace],
	depth: "everything",
	sort: [],
});

/** The gathering's own window of its list. */
const SCREEN = threadsPlugin.id("activity-gathering");

/** How long the gathering waits after the server started: its start is busy enough. */
const START_MS = 30_000;

/** How long a woken worker is held for its report: a long history reads in seconds. */
const BOUND_MS = 2 * 60_000;

/** How long a worker idles before it stops (the runner's five minutes), and a margin. */
const IDLE_MS = 5.5 * 60_000;

/** How many workers the gathering wakes within `IDLE_MS`: at most these idle at once because of it. */
const PER_IDLE = 3;

/** Serves the gathering's list and runs it on `host`. */
export function serveGathering(host: FacetHost<PiRoamPrincipal>): void {
	serveSelections(host, [LiveSessions]);
	contribute(host, threadsPlugin.id("activity-gathering"), (self) => {
		const index = self.get(ActivityIndex, {});
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			try {
				await sleep(START_MS, ctx);
				await gather(
					{
						sessions: (context) => liveSessions(runtime.value.host, context),
						gathered: (sessions, context) => index.gathered({ sessions }, context),
						progress: (value, context) => index.progress(value, context),
						wake: (session, context) =>
							wake(runtime.value.host, (args, settleCtx) => index.settle(args, settleCtx), session, context),
						now: () => epochNow(),
						sleep: (ms, context) => sleep(ms, context),
					},
					ctx,
				);
			} catch (error) {
				if (ctx.abortSignal?.aborted !== true)
					reportError("amp layout: the activity history's gathering failed", error, ctx);
			} finally {
				// Cut off (a reload, the server's close): nothing shows as under way.
				await index.progress(null, ctx).catch(() => undefined);
			}
		});
	});
}

/** What a gathering works with: given, so a test drives it alone. */
export type GatherParts = {
	/** The live sessions: each one's id and when it was last touched. */
	readonly sessions: (context: Context) => Promise<readonly LiveSession[]>;
	/** Of `sessions`, those read through once. */
	readonly gathered: (sessions: SessionId[], context: Context) => Promise<readonly SessionId[]>;
	readonly progress: (value: { done: number; total: number } | null, context: Context) => Promise<unknown>;
	/** Wakes `session`'s worker until it is caught up: whether it said so. */
	readonly wake: (session: SessionId, context: Context) => Promise<boolean>;
	readonly now: () => number;
	readonly sleep: (ms: number, context: Context) => Promise<unknown>;
};

/** A live session and when it was last touched. */
export type LiveSession = { readonly session: SessionId; readonly touchedAt: number };

/** One gathering (see the file's head). */
export async function gather(parts: GatherParts, context: Context): Promise<void> {
	const since = parts.now() - WINDOW_MS;
	const recent = [...(await parts.sessions(context))]
		.filter(({ touchedAt }) => touchedAt >= since)
		.sort((a, b) => b.touchedAt - a.touchedAt)
		.map(({ session }) => session);
	const done = new Set(await parts.gathered(recent, context));
	if (done.size === recent.length) return;
	const woken: number[] = [];
	for (const session of recent) {
		if (context.abortSignal?.aborted === true) return;
		// Opened meanwhile, its own worker read it through.
		for (const each of await parts.gathered(
			recent.filter((one) => !done.has(one)),
			context,
		))
			done.add(each);
		await parts.progress({ done: done.size, total: recent.length }, context);
		if (done.has(session)) continue;
		const wait = duePlan(woken, parts.now(), PER_IDLE, IDLE_MS);
		if (wait > 0) await parts.sleep(wait, context);
		woken.push(parts.now());
		if (await parts.wake(session, context)) done.add(session);
	}
	await parts.progress(null, context);
}

/** Holds `session`'s worker until it says it is caught up, at most `BOUND_MS`: whether it said so. */
export async function wake(
	host: Pick<Host<PiRoamPrincipal>, "root">,
	settle: (args: { readonly session: SessionId }, context: Context) => Promise<unknown>,
	session: SessionId,
	context: Context,
): Promise<boolean> {
	const bounded = withAbortSignal(AbortSignal.timeout(BOUND_MS), context);
	// Waiting before the worker starts: it may say so before the hold answers.
	const settled = settle({ session }, bounded);
	try {
		await host.root(
			async (root) => Promise.race([settled, root.get(SessionStart, { session }).then(() => settled)]),
			bounded,
		);
		return true;
	} catch (error) {
		settled.catch(() => {});
		if (context.abortSignal?.aborted === true) throw error;
		reportError(`amp layout: session ${session}'s worker didn't read its activity through`, error, context);
		return false;
	}
}

/** Every live session, walked as the server a page at a time. */
export async function liveSessions(
	host: Pick<Host<PiRoamPrincipal>, "root">,
	context: Context,
): Promise<LiveSession[]> {
	return await host.root(async (root) => {
		const list = await root.get(SelectionList, {
			screen: SCREEN,
			selection: LiveSessions.name,
			workspace: PI_WORKSPACE,
		});
		// A list has a window only while followed.
		const followed = await list.list.watch(context);
		followed.start(async () => {});
		try {
			while (list.list.value.moreAfter && context.abortSignal?.aborted !== true) await list.more(context);
			return list.list.value.rows.map((row) => ({
				// A Selection of a workspace kind lists lines: each row's key is its workspace's id.
				session: sessionOf(row.row as WorkspaceId),
				touchedAt: row.touchedAt,
			}));
		} finally {
			await followed.stop();
		}
	}, context);
}
