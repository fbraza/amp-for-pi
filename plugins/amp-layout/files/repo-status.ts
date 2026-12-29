// `RepoStatus { workspace, machine, folder }` on the server: the git repository holding a folder, for the Files view's
// colours. The access is the layout's one machine check (`shared/machine-access-server.ts`): admitted as Files is
// (`admitMachine`: a person with Use or Read on the machine at the workspace, live); each read takes the follower's reach
// (`reachOfFolders`: the folders Read reaches as they are now; a followed member has no caller's context to ask with),
// reaches the machine anew (`reachedMachine`), places the folder through Files' `reachablePath` (anywhere for Use, the
// workspace's folders and its uploads folder for Read, links followed), asks git for the repository's root and, for Read,
// refuses a root outside the workspace's folders (`inFolders`, `outsideFolders`), as Pi's `Vcs` does. Then `git status
// --porcelain=v2 -z --ignored=matching --untracked-files=normal --ignore-submodules=dirty` through one hardened `Git`
// (`git-command.ts`), bounded (`STATUS_MAX`, 15 s a command): an untracked or ignored folder is one entry, never its
// files (20,000 untracked files in 200 folders: 4 records, in the same 90 ms), and a row below it takes its state from
// it (`row-status.ts`); a submodule's work tree is never walked (its own filter drivers would run). An untracked or
// ignored folder holding `.git` is a repository of its own (`nested`), which the view shows plain.
//
// While followed, `follow` (`repo-follow.ts`) reads it again as the disk changes and sends what is new. A read names
// what to watch: the repository's folder itself (its entries), each of its top folders but `.git`, its ignored folders
// and its repositories of their own (each a root of the view, followed on its own) whole, and its git folder's `index`
// and `HEAD`; an ignored or nested folder deeper down is left out of its top folder's watch by its name (a big
// `web/node_modules` would pass the watcher's 10,000 folders) and quiet (its changes read nothing). The watch leaves
// out only names: one top folder's watch leaves out every folder of that name in it (a tracked `web/src/node_modules`
// beside an ignored `web/node_modules`), never one in another top folder (`src/build` with an ignored `build/` at the
// top stays watched). The folders Read reaches are followed too. `refresh` (the page's Retry, its tab shown again, its
// window focused) reads again at once. The object outlives its last holder by `LINGER_MS`, so a tab shown again reads
// nothing.

import {
	type Context,
	type FacetHost,
	type FolderPath,
	isChordError,
	type MessageData,
	type PiRoamPrincipal,
	pathBelow,
	type Reference,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { type ExecutionEnv, placedFolder, Things } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections, type MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { inFolders, outsideFolders, PlaceFoldersOf, reachablePath } from "@earendil-works/pi-roam/v1/server/files";
import { type GitEntry, type RepoRead, RepoStatus } from "../contract.ts";
import { admitMachine, reachedMachine, reachOfFolders } from "../shared/machine-access-server.ts";
import { type Git, gitOn } from "./git-command.ts";
import { parseStatus } from "./git-status.ts";
import { type Follower, follow, type Read, type WatchPlan } from "./repo-follow.ts";

/** The most of git's status output kept: about 40,000 entries of 100 characters. */
const STATUS_MAX = 4 * 1024 * 1024;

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
			// Read's folders: the workspace's, read at each read and followed (Use reads none).
			const folders = access === "read" ? self.get(PlaceFoldersOf, { workspace, machine }) : undefined;
			const reader: Reader = { things, keep: () => keep.value, folders, workspace, machine, folder };
			const followers = new Set<Follower>();
			return {
				status: self.follow(async (observer, context) => {
					const source = { read: (ctx: Context) => readRepo(reader, ctx), folders };
					const follower = await follow(source, context, (read, ctx) =>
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

/** What a read needs: the World, the keeper now, the folders Read reaches, and the object's params. */
type Reader = {
	readonly things: Reference<typeof Things>;
	readonly keep: () => MachineKeep;
	readonly folders: Reference<typeof PlaceFoldersOf> | undefined;
	readonly workspace: WorkspaceId;
	readonly machine: MachineId;
	readonly folder: string;
};

/** The repository holding the reader's folder now (see the file's head); a failure is its value. */
async function readRepo(reader: Reader, context: Context): Promise<Read> {
	try {
		const { things, keep, folders, workspace, machine } = reader;
		const reach = await reachOfFolders(folders, context);
		const host = await reachedMachine(things, keep(), { workspace, machine }, context);
		const git = gitOn(host.env, context);
		const where = await reachablePath(host, reach, workspace, reader.folder, context);
		const found = await repositoryOf(git, host.env, where, context);
		if (found === undefined) return NONE_READ;
		if (reach.kind === "read" && !inFolders(reach.folders, found.root)) throw outsideFolders(found.root);
		const out = await git.run(found.root, STATUS_ARGS, STATUS_MAX);
		if (out.exitCode !== 0) return failed(out.stderr.trim().split(/\r?\n/)[0] || "git status failed");
		const entries = parseStatus(out.stdout, out.cut);
		const nested = await nestedRepositories(host.env, found.root, entries, context);
		return {
			read: { kind: "repository", root: found.root, entries, nested, cut: out.cut },
			same: JSON.stringify([found.root, out.stdout, nested, out.cut]),
			watch: await watchPlan(host.env, found, entries, nested, context),
		};
	} catch (error) {
		context.abortSignal?.throwIfAborted();
		return failed(failureOf(error));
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
 * What watches `found`'s repository (see the file's head): its folder's entries, each top folder but `.git` and the
 * ignored and nested ones whole (`.git` and the names of the ignored and nested folders below it left out), its git
 * folder's `index` and `HEAD`; every ignored or nested folder quiet.
 */
async function watchPlan(
	env: ExecutionEnv,
	found: { readonly root: string; readonly gitDir: string },
	entries: readonly GitEntry[],
	nested: readonly string[],
	context: Context,
): Promise<WatchPlan> {
	const relative = [
		...entries
			.filter((entry) => entry.change === "ignored" && entry.path.endsWith("/"))
			.map((e) => e.path.slice(0, -1)),
		...nested,
	];
	const quiet: string[] = [];
	for (const folder of relative) {
		const joined = await env.joinPath([found.root, ...folder.split("/")], context);
		if (joined.ok) quiet.push(joined.value);
	}
	const listed = await env.listDir(found.root, context);
	const tops = (listed.ok ? listed.value : [])
		.filter((entry) => entry.kind === "directory" && entry.name !== ".git" && !quiet.includes(entry.path))
		.map((entry) => entry.path)
		.sort();
	const files: string[] = [];
	for (const name of ["index", "HEAD"]) {
		const joined = await env.joinPath([found.gitDir, name], context);
		if (joined.ok) files.push(joined.value);
	}
	const targets = [
		{ path: found.root },
		...tops.map((path) => ({ path, recursive: true, exclude: { names: [".git", ...namesBelow(path, quiet)] } })),
		...files.map((path) => ({ path })),
	];
	return { env, targets, quiet, key: JSON.stringify([found.root, tops, files, quiet]) };
}

/** The last names of the `quiet` folders below folder `top`, each once, sorted. */
function namesBelow(top: string, quiet: readonly string[]): string[] {
	const names = quiet.flatMap((folder) => {
		const below = pathBelow(top, folder);
		const name = below?.at(-1);
		return below === undefined || below.length === 0 || name === undefined ? [] : [name];
	});
	return [...new Set(names)].sort();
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
const NONE_READ: Read = { read: { kind: "none" }, same: "none" };

/** A failed read (`failure`, or its words), nothing to watch. */
function failed(failure: RepoRead | string): Read {
	const read: RepoRead = typeof failure === "string" ? { kind: "failed", details: failure } : failure;
	return { read, same: JSON.stringify(read) };
}

/** A refusal as a read's failure: Files', the machine rule's and the layout's carry `{ message }` as their details. */
function failureOf(error: unknown): RepoRead {
	const message = isChordError(error)
		? (error.details as { readonly message?: MessageData } | undefined)?.message
		: undefined;
	const details = error instanceof Error ? error.message : String(error);
	return message === undefined ? { kind: "failed", details } : { kind: "failed", message, details };
}
