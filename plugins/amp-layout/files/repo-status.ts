// `RepoStatus { workspace, machine, folder }` on the server: the git repository holding a folder, for the Files view's
// colours. The access is the layout's one machine check (`shared/machine-access-server.ts`): admitted as Files is
// (`admitMachine`: a person with Use or Read on the machine at the place, live); each read takes Read's folders as they
// are now (`PlaceFoldersOf`, `foldersNow`; a followed member has no caller's context to ask with), reaches the machine
// anew (`reachedMachine`), places the folder through Files' `reachablePath` (anywhere for Use, the place's folders and
// its uploads folder for Read, links followed), asks git for the repository's root and, for Read, refuses a root
// outside the place's folders (`inFolders`, `outsideFolders`), as Pi's `Vcs` does. Then `git status --porcelain=v2 -z
// --ignored=matching --untracked-files=normal`, bounded (`STATUS_MAX`, 15 s a command): an untracked or ignored folder
// is one entry, never its files (20,000 untracked files in 200 folders: 4 records, in the same 90 ms), and a row below
// it takes its state from it (`row-status.ts`). Such a folder holding `.git` is a repository of its own (`nested`),
// which the view shows plain. While followed, the machine's file watch (`ExecutionEnv.watch`) over the work tree (its
// ignored folders and `.git` left out) and the git folder's `index` and `HEAD` reads it again, a burst of changes
// waited out (`SETTLE_MS`); the object outlives its last holder by `LINGER_MS`, so a tab shown again reads nothing.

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
import {
	foldersNow,
	inFolders,
	outsideFolders,
	PlaceFoldersOf,
	reachablePath,
} from "@earendil-works/pi-roam/v1/server/files";
import { type GitEntry, type RepoRead, RepoStatus } from "../contract.ts";
import { admitMachine, type CallerReach, reachedMachine } from "../shared/machine-access-server.ts";
import { runGit } from "./git-command.ts";
import { parseStatus } from "./git-status.ts";

/** The most of git's status output kept: about 40,000 entries of 100 characters. */
export const STATUS_MAX = 4 * 1024 * 1024;

/** How long a burst of file changes is waited out before the status is read again. */
const SETTLE_MS = 300;

/** How long the object outlives its last holder: a tab hidden and shown again reads nothing. */
const LINGER_MS = 30_000;

/** The most untracked or ignored folders looked into for a `.git` of their own, per read. */
const NESTED_MAX = 64;

/** Serves `RepoStatus` on `host` (see the file's head). */
export function serveRepoStatus(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		RepoStatus,
		({ workspace, machine, folder }, _principal, { access }, self) => {
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			// Read's folders: the place's, read at each read (Use reads none).
			const place = access === "read" ? self.get(PlaceFoldersOf, { workspace, machine }) : undefined;
			const asked = self.writable(0);
			const reader: Reader = { things, keep: () => keep.value, place, workspace, machine, folder };
			return {
				status: self.follow(asked, async (_asked, observer, context) => {
					const first = await readRepo(reader, context);
					const watching = withCancel(BACKGROUND_CONTEXT);
					const stop = await watchRepo(reader, first, watching.context, (read) =>
						observer.advance(
							{ kind: "value", value: read, ops: [["r", read]], retired: false },
							watching.context,
						),
					);
					return {
						value: first.read,
						detach: () => {
							watching.cancel(new Error("repo status: no longer followed"));
							stop();
						},
					};
				}),
				refresh: async () => {
					asked.set(asked.value + 1);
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

/** A read, and where to watch for the next (none: nothing to watch). */
type Read = { readonly read: RepoRead; readonly watch?: { readonly host: MachineHost; readonly gitDir: string } };

/** The repository holding the reader's folder now (see the file's head); a failure is its value. */
async function readRepo(reader: Reader, context: Context): Promise<Read> {
	try {
		const { things, keep, place, workspace, machine } = reader;
		const reach: CallerReach =
			place === undefined ? USE : { kind: "read", folders: await foldersNow(place, context) };
		const host = await reachedMachine(things, keep(), { workspace, machine }, context);
		const where = await reachablePath(host, reach, workspace, reader.folder, context);
		const found = await repositoryOf(host.env, where, context);
		if (found === undefined) return { read: NONE };
		if (reach.kind === "read" && !inFolders(reach.folders, found.root)) throw outsideFolders(found.root);
		const out = await runGit(
			host.env,
			found.root,
			["status", "--porcelain=v2", "-z", "--ignored=matching", "--untracked-files=normal"],
			STATUS_MAX,
			context,
		);
		if (out.exitCode !== 0) return { read: failed(out.stderr.trim().split("\n")[0] || "git status failed") };
		const entries = parseStatus(out.stdout, out.cut);
		const nested = await nestedRepositories(host.env, found.root, entries, context);
		return {
			read: { kind: "repository", root: found.root, entries, nested, cut: out.cut },
			watch: { host, gitDir: found.gitDir },
		};
	} catch (error) {
		context.abortSignal?.throwIfAborted();
		return { read: failureOf(error) };
	}
}

/** The repository holding placed folder `folder`: its root placed, its git folder; none outside any repository. */
async function repositoryOf(
	env: ExecutionEnv,
	folder: string,
	context: Context,
): Promise<{ readonly root: FolderPath; readonly gitDir: string } | undefined> {
	const out = await runGit(env, folder, ["rev-parse", "--show-toplevel", "--absolute-git-dir"], 64 * 1024, context);
	if (out.exitCode !== 0) return undefined;
	const [top = "", gitDir = ""] = out.stdout.split("\n");
	const placed = await placedFolder(env, top, context);
	return placed.ok ? { root: placed.value, gitDir } : undefined;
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

/**
 * Reads the status again after each settled burst of changes under `read`'s repository, handing each read to `send`;
 * the returned function stops it. Nothing is watched for a read that found no repository (a `refresh` reads again).
 */
async function watchRepo(
	reader: Reader,
	read: Read,
	context: Context,
	send: (read: RepoRead) => void,
): Promise<() => void> {
	const { watch } = read;
	if (watch === undefined || read.read.kind !== "repository") return () => {};
	const { root } = read.read;
	// The ignored folders' names: their churn (an install, a build) changes no status.
	const ignored = read.read.entries
		.filter((entry) => entry.change === "ignored" && entry.path.endsWith("/"))
		.map((entry) => entry.path.slice(0, -1).split("/").at(-1) ?? "")
		.filter((name) => name.length > 0);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let reading = false;
	let again = false;
	const settle = () => {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			if (reading) {
				again = true;
				return;
			}
			reading = true;
			try {
				const next = await readRepo(reader, context);
				if (!context.abortSignal?.aborted) send(next.read);
			} catch {
				// Ended: no longer followed.
			} finally {
				reading = false;
				if (again) {
					again = false;
					settle();
				}
			}
		}, SETTLE_MS);
	};
	const watcher = await watch.host.env.watch(
		[
			{ path: root, recursive: true, exclude: { names: [".git", ...new Set(ignored)] } },
			{ path: `${watch.gitDir}/index` },
			{ path: `${watch.gitDir}/HEAD` },
		],
		(change) => {
			if (change.kind !== "failed") settle();
		},
		context,
	);
	return () => {
		clearTimeout(timer);
		if (watcher.ok) void watcher.value.stop(BACKGROUND_CONTEXT);
	};
}

/** Use's reach: everywhere. */
const USE: CallerReach = { kind: "use" };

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
