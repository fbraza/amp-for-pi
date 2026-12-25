// `RepoStatus { workspace, machine, folder }` on the server: the git repository holding a folder, for the Files view's
// colours. The access is the layout's one machine check (`shared/machine-access-server.ts`): admitted as Files is
// (`admitMachine`: a person with Use or Read on the machine at the place, live); each read takes the follower's reach
// (`reachOfFolders`: Read's place folders as they are now; a followed member has no caller's context to ask with),
// reaches the machine anew (`reachedMachine`), places the folder through Files' `reachablePath` (anywhere for Use, the
// place's folders and its uploads folder for Read, links followed), asks git for the repository's root and, for Read,
// refuses a root outside the place's folders (`inFolders`, `outsideFolders`), as Pi's `Vcs` does. Then `git status
// --porcelain=v2 -z --ignored=matching --untracked-files=normal --ignore-submodules=dirty` through one hardened `Git`
// (`git-command.ts`), bounded (`STATUS_MAX`, 15 s a command): an untracked or ignored folder is one entry, never its
// files (20,000 untracked files in 200 folders: 4 records, in the same 90 ms), and a row below it takes its state from
// it (`row-status.ts`); a submodule's work tree is never walked (its own filter drivers would run). An untracked or
// ignored folder holding `.git` is a repository of its own (`nested`), which the view shows plain.
//
// While followed (`follow`), the machine's file watch (`ExecutionEnv.watch`) over the work tree (its ignored and nested
// repositories' folders and `.git` left out: each nested one is a root of the view, followed on its own) and the git
// folder's `index` and `HEAD` reads it again once a burst of changes settles (`SETTLE_MS`, never later than
// `SETTLE_MAX_MS` after its first change). A watch that can't be set up or fails (Pi's watcher gives up past 10,000
// folders) leaves the status read again every `POLL_MS`, a new watch tried at most every `WATCH_RETRY_MS`. Read's place
// folders are followed too: a change reads again. `refresh` (the page's Retry, its tab shown again, its window focused)
// reads again at once. The object outlives its last holder by `LINGER_MS`, so a tab shown again reads nothing.

import {
	BACKGROUND_CONTEXT,
	type Context,
	type FacetHost,
	type FolderPath,
	isChordError,
	type MessageData,
	type PiRoamPrincipal,
	type Reference,
	type WorkspaceId,
	withCancel,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { type ExecutionEnv, placedFolder, Things } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections, type MachineHost, type MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { inFolders, outsideFolders, PlaceFoldersOf, reachablePath } from "@earendil-works/pi-roam/v1/server/files";
import { type GitEntry, type RepoRead, RepoStatus } from "../contract.ts";
import { admitMachine, reachedMachine, reachOfFolders } from "../shared/machine-access-server.ts";
import { type Git, gitOn } from "./git-command.ts";
import { parseStatus } from "./git-status.ts";

/** The most of git's status output kept: about 40,000 entries of 100 characters. */
export const STATUS_MAX = 4 * 1024 * 1024;

/** How long a burst of file changes is waited out before the status is read again. */
const SETTLE_MS = 300;

/** The longest a burst delays the next read: a file written every 200 ms still shows. */
const SETTLE_MAX_MS = 2_000;

/** How often the status is read again while no watch follows the repository. */
const POLL_MS = 10_000;

/** How often a watch that failed is tried again. */
const WATCH_RETRY_MS = 60_000;

/** How long the object outlives its last holder: a tab hidden and shown again reads nothing. */
const LINGER_MS = 30_000;

/** The most untracked or ignored folders looked into for a `.git` of their own, per read. */
const NESTED_MAX = 64;

/** The git status of a repository, as `RepoRead` lists it. */
const STATUS_ARGS = [
	"status",
	"--porcelain=v2",
	"-z",
	"--ignored=matching",
	"--untracked-files=normal",
	"--ignore-submodules=dirty",
];

/** Serves `RepoStatus` on `host` (see the file's head). */
export function serveRepoStatus(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		RepoStatus,
		({ workspace, machine, folder }, _principal, { access }, self) => {
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			// Read's folders: the place's, read at each read and followed (Use reads none).
			const place = access === "read" ? self.get(PlaceFoldersOf, { workspace, machine }) : undefined;
			const reader: Reader = { things, keep: () => keep.value, place, workspace, machine, folder };
			const followers = new Set<Follower>();
			return {
				status: self.follow(async (observer, context) => {
					const follower = await follow(reader, context, (read, ctx) =>
						observer.advance({ kind: "value", value: read, ops: [["r", read]], retired: false }, ctx),
					);
					followers.add(follower);
					return {
						value: follower.first,
						detach: () => {
							followers.delete(follower);
							follower.stop();
						},
					};
				}),
				refresh: async () => {
					for (const follower of followers) follower.readNow();
					return null;
				},
			};
		},
		{ admit: admitMachine, linger: LINGER_MS },
	);
}

/** What a read needs: the World, the keeper now, Read's place folders, and the object's params. */
type Reader = {
	readonly things: Reference<typeof Things>;
	readonly keep: () => MachineKeep;
	readonly place: Reference<typeof PlaceFoldersOf> | undefined;
	readonly workspace: WorkspaceId;
	readonly machine: MachineId;
	readonly folder: string;
};

/** What a repository's watch covers: its work tree (names left out), its git folder's files; `key` names the whole. */
type WatchTargets = {
	readonly host: MachineHost;
	readonly root: string;
	readonly files: readonly string[];
	readonly names: readonly string[];
	readonly key: string;
};

/** A read, and what to watch for the next (none: nothing to watch). */
type Read = { readonly read: RepoRead; readonly watch?: WatchTargets };

/** One follower of the status: its first read, a read asked at once, its end. */
type Follower = { readonly first: RepoRead; readNow(): void; stop(): void };

/**
 * Follows the reader's repository for one holder, handing each read after the first to `send` (see the file's head).
 */
async function follow(
	reader: Reader,
	context: Context,
	send: (read: RepoRead, context: Context) => void,
): Promise<Follower> {
	const life = withCancel(BACKGROUND_CONTEXT);
	let last = await readRepo(reader, context);
	let stopped = false;
	let watcher: { readonly key: string; readonly stop: () => void } | undefined;
	let watchFailed = false;
	let watchTried = 0;
	let reading = false;
	let again = false;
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
		try {
			last = await readRepo(reader, life.context);
			if (stopped) return;
			send(last.read, life.context);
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
	// A trailing wait for a burst to settle, never past its first change by more than `SETTLE_MAX_MS`.
	const settle = () => {
		const now = Date.now();
		burst ??= now;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(
			() => {
				burst = undefined;
				void readNow();
			},
			Math.max(0, Math.min(SETTLE_MS, burst + SETTLE_MAX_MS - now)),
		);
	};
	// The last read's repository watched, the watch kept while it covers the same; without one, read again later.
	const watchLast = async () => {
		const targets = last.watch;
		if (targets === undefined) return dropWatch();
		if (watcher?.key === targets.key) return;
		dropWatch();
		if (!watchFailed || Date.now() - watchTried >= WATCH_RETRY_MS) {
			watchTried = Date.now();
			const made = await targets.host.env.watch(
				[
					{ path: targets.root, recursive: true, exclude: { names: [...targets.names] } },
					...targets.files.map((path) => ({ path })),
				],
				(change) => {
					if (change.kind !== "failed") return settle();
					// Given up (too many folders, the machine gone): read now, then by the clock.
					watchFailed = true;
					dropWatch();
					settle();
				},
				life.context,
			);
			if (made.ok && stopped) void made.value.stop(BACKGROUND_CONTEXT);
			else if (made.ok) watcher = { key: targets.key, stop: () => void made.value.stop(BACKGROUND_CONTEXT) };
			else watchFailed = true;
		}
		if (watcher === undefined && !stopped) pollTimer = setTimeout(() => void readNow(), POLL_MS);
	};
	// Read's place folders: a change reads again (a folder given or taken changes what may be read).
	const placeWatch = reader.place === undefined ? undefined : await reader.place.folders.watch(life.context);
	placeWatch?.start(async (call) => {
		if (call.kind === "value") settle();
	});
	await watchLast();
	return {
		first: last.read,
		readNow: () => void readNow(),
		stop: () => {
			stopped = true;
			life.cancel(new Error("repo status: no longer followed"));
			clearTimeout(settleTimer);
			clearTimeout(pollTimer);
			dropWatch();
			void placeWatch?.stop();
		},
	};
}

/** The repository holding the reader's folder now (see the file's head); a failure is its value. */
async function readRepo(reader: Reader, context: Context): Promise<Read> {
	try {
		const { things, keep, place, workspace, machine } = reader;
		const reach = await reachOfFolders(place, context);
		const host = await reachedMachine(things, keep(), { workspace, machine }, context);
		const git = gitOn(host.env, context);
		const where = await reachablePath(host, reach, workspace, reader.folder, context);
		const found = await repositoryOf(git, host.env, where, context);
		if (found === undefined) return { read: NONE };
		if (reach.kind === "read" && !inFolders(reach.folders, found.root)) throw outsideFolders(found.root);
		const out = await git.run(found.root, STATUS_ARGS, STATUS_MAX);
		if (out.exitCode !== 0) return { read: failed(out.stderr.trim().split(/\r?\n/)[0] || "git status failed") };
		const entries = parseStatus(out.stdout, out.cut);
		const nested = await nestedRepositories(host.env, found.root, entries, context);
		return {
			read: { kind: "repository", root: found.root, entries, nested, cut: out.cut },
			watch: await watchTargets(host, found, entries, nested, context),
		};
	} catch (error) {
		context.abortSignal?.throwIfAborted();
		return { read: failureOf(error) };
	}
}

/** The repository holding placed folder `folder`: its root placed, its git folder; none outside any repository. */
async function repositoryOf(
	git: Git,
	env: ExecutionEnv,
	folder: string,
	context: Context,
): Promise<{ readonly root: FolderPath; readonly gitDir: string } | undefined> {
	const out = await git.run(folder, ["rev-parse", "--show-toplevel", "--absolute-git-dir"], 64 * 1024);
	if (out.exitCode !== 0) return undefined;
	// One path a line, the machine's line ends.
	const [top = "", gitDir = ""] = out.stdout.split(/\r?\n/);
	const placed = await placedFolder(env, top, context);
	return placed.ok && gitDir !== "" ? { root: placed.value, gitDir } : undefined;
}

/**
 * What watches `found`'s repository: its work tree, `.git`, its ignored folders' names (their churn, an install or a
 * build, changes no status) and its nested repositories' names (each a root followed on its own) left out; its git
 * folder's `index` and `HEAD`.
 */
async function watchTargets(
	host: MachineHost,
	found: { readonly root: string; readonly gitDir: string },
	entries: readonly GitEntry[],
	nested: readonly string[],
	context: Context,
): Promise<WatchTargets | undefined> {
	const folders = [
		...entries
			.filter((entry) => entry.change === "ignored" && entry.path.endsWith("/"))
			.map((e) => e.path.slice(0, -1)),
		...nested,
	];
	const names = [...new Set([".git", ...folders.map((path) => path.split("/").at(-1) ?? "")])]
		.filter((name) => name !== "")
		.sort();
	const files: string[] = [];
	for (const name of ["index", "HEAD"]) {
		const joined = await host.env.joinPath([found.gitDir, name], context);
		if (joined.ok) files.push(joined.value);
	}
	return { host, root: found.root, files, names, key: [found.root, ...files, ...names].join("\0") };
}

/**
 * The untracked or ignored folders of `entries` holding a `.git` of their own (a repository, a worktree, a submodule
 * not yet added), relative to `root` without the trailing `/`; the first `NESTED_MAX` looked into.
 */
async function nestedRepositories(
	env: ExecutionEnv,
	root: string,
	entries: readonly GitEntry[],
	context: Context,
): Promise<string[]> {
	const folders = entries
		.filter((entry) => entry.path.endsWith("/") && (entry.change === "untracked" || entry.change === "ignored"))
		.slice(0, NESTED_MAX)
		.map((entry) => entry.path.slice(0, -1));
	const found = await Promise.all(
		folders.map(async (folder) => {
			const git = await env.joinPath([root, ...folder.split("/"), ".git"], context);
			if (!git.ok) return false;
			const there = await env.exists(git.value, context);
			return there.ok && there.value;
		}),
	);
	return folders.filter((_folder, at) => found[at]);
}

/** In no repository: one value. */
const NONE: RepoRead = { kind: "none" };

/** A failure in plain words. */
function failed(details: string): RepoRead {
	return { kind: "failed", details };
}

/** A refusal as a read's failure: Files', the machine rule's and the layout's carry `{ message }` as their details. */
function failureOf(error: unknown): RepoRead {
	const message = isChordError(error)
		? (error.details as { readonly message?: MessageData } | undefined)?.message
		: undefined;
	const details = error instanceof Error ? error.message : String(error);
	return message === undefined ? { kind: "failed", details } : { kind: "failed", message, details };
}
