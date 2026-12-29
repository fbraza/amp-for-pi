// How `RepoStatus` follows a repository for one holder (`follow`), apart from what a read is (`repo-status.ts`), so a
// test drives it with reads and a watch of its own. The first read is the holder's first value; each later read is
// sent only when it says something new (its `same` differs), or when it came from a change seen on disk: the page then
// lists its open folders again (a file added inside an untracked folder changes no status). So a refresh asked (the
// window focused, the tab shown again) or a poll that finds nothing new sends nothing, but for a refresh asked while no
// watch follows the repository: no change can be seen then, so it sends, and the page lists its folders again.
//
// What a read names to watch (`WatchPlan`) is watched while it stays the same (`key`), and a burst of changes reads
// again once it settles (`settleMs`), never later than `settleMaxMs` after its first change; changes only below a
// quiet path (an ignored folder, a repository of its own) read nothing. A watch just made reads once more, for what
// changed between the read naming it and the watch. Without a watch (none could be made, it failed, the read failed
// or found nothing to watch) the status is read every `pollMs`, but for a folder in no repository, which a refresh
// reads again. A watch that couldn't be made is tried again after `watchRetryMs`, twice as long after each failure
// up to `watchRetryMaxMs`, from the first again once one is made; one that failed while it ran is tried again after
// `watchRetryMaxMs` (a running watcher reports most errors as `invalid`); a repository too big to watch (Pi's
// watcher refuses past 10,000 folders: `TOO_MANY_FOLDERS`) is never tried again while it is the same, polled alone.
// A change of the folders Read reaches reads again.

import { BACKGROUND_CONTEXT, type Context, pathBelow, type Reference, withCancel } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv, FileError } from "@earendil-works/pi-roam/v1/server";
import type { PlaceFoldersOf } from "@earendil-works/pi-roam/v1/server/files";
import type { RepoRead } from "../contract.ts";

/** What one watch covers, as the machine's file watch takes it. */
type WatchTargets = Parameters<ExecutionEnv["watch"]>[0];

/** What a read names to watch for the next: the targets on its machine, the quiet paths, `key` naming the whole. */
export type WatchPlan = {
	readonly env: Pick<ExecutionEnv, "watch">;
	readonly targets: WatchTargets;
	/** Full paths whose changes read nothing again: ignored folders, repositories of their own. */
	readonly quiet: readonly string[];
	readonly key: string;
};

/** A read: what it says, a value equal for two reads that say the same (`same`), and what to watch (none: nothing). */
export type Read = { readonly read: RepoRead; readonly same: string; readonly watch?: WatchPlan };

/** One follower of a status: its first read, a read asked at once, its end. */
export type Follower = { readonly first: RepoRead; readNow(): void; stop(): void };

/** What a follower reads with: its read, and the folders Read reaches, to follow (none for Use). */
export type FollowSource = {
	readonly read: (context: Context) => Promise<Read>;
	readonly folders: Reference<typeof PlaceFoldersOf> | undefined;
};

/** A follower's clock (see the file's head). */
export type FollowTiming = {
	readonly settleMs: number;
	readonly settleMaxMs: number;
	readonly pollMs: number;
	readonly watchRetryMs: number;
	readonly watchRetryMaxMs: number;
};

/** `RepoStatus`' clock: a burst waited 300 ms (2 s at most), a poll every 10 s, a watch retried after 1 to 30 min. */
const TIMING: FollowTiming = {
	settleMs: 300,
	settleMaxMs: 2_000,
	pollMs: 10_000,
	watchRetryMs: 60_000,
	watchRetryMaxMs: 30 * 60_000,
};

/** Follows `source` for one holder, handing each read worth sending after the first to `send` (see the file's head). */
export async function follow(
	source: FollowSource,
	context: Context,
	send: (read: RepoRead, context: Context) => void,
	timing: FollowTiming = TIMING,
): Promise<Follower> {
	const life = withCancel(BACKGROUND_CONTEXT);
	let last = await source.read(context);
	let stopped = false;
	let watcher: { readonly key: string; readonly stop: () => void } | undefined;
	// When a watch may be tried again (0: now), the wait after the next failure, a plan too big to watch.
	let retryAt = 0;
	let retryWait = timing.watchRetryMs;
	let tooBig: string | undefined;
	let reading = false;
	let again = false;
	// Whether a change seen on disk is waiting to be read (the next read is sent whatever it says).
	let changed = false;
	let burst: number | undefined;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let pollTimer: ReturnType<typeof setTimeout> | undefined;
	const dropWatch = () => {
		watcher?.stop();
		watcher = undefined;
	};
	const readNow = async (): Promise<void> => {
		if (stopped) return;
		if (reading) {
			again = true;
			return;
		}
		reading = true;
		clearTimeout(pollTimer);
		const seen = changed;
		changed = false;
		try {
			const next = await source.read(life.context);
			if (stopped) return;
			const worth = seen || next.same !== last.same;
			last = next;
			if (worth) send(next.read, life.context);
			await watchLast();
		} catch {
			// Ended: no longer followed.
		} finally {
			reading = false;
			if (again && !stopped) {
				again = false;
				void readNow();
			}
		}
	};
	// A trailing wait for a burst to settle, never past its first change by more than `settleMaxMs`.
	const settle = () => {
		const now = Date.now();
		burst ??= now;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(
			() => {
				burst = undefined;
				void readNow();
			},
			Math.max(0, Math.min(timing.settleMs, burst + timing.settleMaxMs - now)),
		);
	};
	const failedWatch = (error: FileError, running: boolean, key: string) => {
		dropWatch();
		if (tooManyFolders(error)) tooBig = key;
		retryAt = Date.now() + (running ? timing.watchRetryMaxMs : retryWait);
		retryWait = Math.min(retryWait * 2, timing.watchRetryMaxMs);
	};
	// The last read's plan watched, the watch kept while it covers the same; without one, read again by the clock.
	const watchLast = async () => {
		const plan = last.watch;
		if (plan === undefined) dropWatch();
		else if (watcher?.key !== plan.key) {
			dropWatch();
			if (tooBig !== plan.key && Date.now() >= retryAt) await watchPlan(plan);
		}
		if (watcher === undefined && !stopped && last.read.kind !== "none")
			pollTimer = setTimeout(() => void readNow(), timing.pollMs);
	};
	const watchPlan = async (plan: WatchPlan) => {
		const made = await plan.env.watch(
			plan.targets,
			(change) => {
				if (change.kind === "failed") {
					// Given up (too many folders, the machine gone): read now, then by the clock.
					failedWatch(change.error, true, plan.key);
					changed = true;
					return settle();
				}
				if (change.kind === "paths" && change.paths.every((path) => quietly(plan.quiet, path))) return;
				changed = true;
				settle();
			},
			life.context,
		);
		if (!made.ok) return failedWatch(made.error, false, plan.key);
		if (stopped) return void made.value.stop(BACKGROUND_CONTEXT);
		watcher = { key: plan.key, stop: () => void made.value.stop(BACKGROUND_CONTEXT) };
		retryAt = 0;
		retryWait = timing.watchRetryMs;
		tooBig = undefined;
		// What changed since the read, before the watch was made, is seen by neither: read again, sent if it says so.
		settle();
	};
	// The folders Read reaches: a change reads again (a folder given or taken changes what may be read).
	const foldersWatch = source.folders === undefined ? undefined : await source.folders.folders.watch(life.context);
	foldersWatch?.start(async (call) => {
		if (call.kind === "value") settle();
	});
	await watchLast();
	return {
		first: last.read,
		readNow: () => {
			// No watch: a change on disk can't be seen, so this read is sent (the page lists its folders again).
			if (watcher === undefined) changed = true;
			void readNow();
		},
		stop: () => {
			stopped = true;
			life.cancel(new Error("repo status: no longer followed"));
			clearTimeout(settleTimer);
			clearTimeout(pollTimer);
			dropWatch();
			void foldersWatch?.stop();
		},
	};
}

/** Pi's watcher's refusal of a tree past its folders' bound (`node-watch.js`: `Watched paths exceed N directories`). */
const TOO_MANY_FOLDERS = /exceed \d+ directories/;

/** Whether `error` says the tree is too big to watch, not that the watch failed otherwise. */
function tooManyFolders(error: FileError): boolean {
	return error.code === "invalid" && TOO_MANY_FOLDERS.test(error.message);
}

/** Whether `path` is at or below one of the quiet paths. */
function quietly(quiet: readonly string[], path: string): boolean {
	return quiet.some((folder) => pathBelow(folder, path) !== undefined);
}
