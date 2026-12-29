// Whether a folder is a git repository, as Amp marks one with Lucide's `folder-git`: it holds a `.git` entry (a folder,
// or the file of a worktree or a submodule), as the files plugin's `Files.entry` answers for the person from a
// workspace (`Files { workspace, machine }`: their Use or Read on the machine there, Read reaching only the workspace's
// folders). Asked once per workspace, machine and folder, the answer kept for the page's life in a page slot every
// reader shares (the session list's groups, the Files view's roots); a refusal or a failure is no repository. Never
// asked again: a folder made a repository meanwhile shows at the next page. The `Files` hold is Pi's, one per workspace
// and machine whatever the folder, and let go once the answer is known.
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { slotOf, useHeld, useHost } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { FolderAt, MachineAt } from "./at.ts";
import { useStableStrings } from "./stable.ts";
import { ampLayoutWeb } from "./web-plugin.ts";

/** What the page knows of a folder: nothing yet (`null`), asked, or the answer. */
type Known = null | "asking" | "repository" | "plain";

/** The answers by folder (`partOf`), for the page's life. */
const Repositories = ampLayoutWeb.pageSlot<Known>("repository", { initial: null });

/** What a repository holds. */
const GIT = ".git";

/** No member of `Files` is read: only its `entry`. */
const NO_READ = [] as const;

const partOf = ({ workspace, machine, folder }: FolderAt): string => `${workspace} ${machine} ${folder}`;

/** No folders. */
const NONE: readonly string[] = [];

/**
 * Whether `at`'s folder is a git repository; `false` while unknown, for none (`undefined`), and where it can't tell.
 */
export function useIsRepository(at: FolderAt | undefined): boolean {
	const folder = at?.folder;
	const folders = useStableStrings(folder === undefined ? NONE : [folder]);
	const workspace = at?.workspace;
	const machine = at?.machine;
	const reached = useMemo(
		() => (workspace === undefined || machine === undefined ? undefined : { workspace, machine }),
		[workspace, machine],
	);
	return useRepositories(reached, folders).size > 0;
}

/**
 * Which of `folders` of `at`'s machine are git repositories, as `useIsRepository` tells each (one answer per folder
 * for the page's life, shared with every reader): one set while the answers are the same; none while unknown.
 */
export function useRepositories(at: MachineAt | undefined, folders: readonly string[]): ReadonlySet<string> {
	const host = useHost();
	const workspace = at?.workspace;
	const machine = at?.machine;
	const parts = useMemo(
		() =>
			workspace === undefined || machine === undefined
				? NONE
				: folders.map((folder) => partOf({ workspace, machine, folder })),
		[workspace, machine, folders],
	);
	const subscribe = useCallback(
		(changed: () => void) => {
			const stops = parts.map((part) => slotOf(host, Repositories, part).subscribe(changed));
			return () => {
				for (const stop of stops) stop();
			};
		},
		[host, parts],
	);
	// The answers as one string: the same while none changes.
	const snapshot = useCallback(
		() => parts.map((part) => slotOf(host, Repositories, part).read() ?? "").join("\n"),
		[host, parts],
	);
	const known = useSyncExternalStore(subscribe, snapshot, snapshot);
	const answers = useMemo(() => (parts.length === 0 ? NONE : known.split("\n")), [parts.length, known]);
	// Held while an answer is unknown or on its way (the call goes through the hold).
	const unanswered = answers.some((answer) => answer !== "repository" && answer !== "plain");
	const params = workspace === undefined || machine === undefined || !unanswered ? undefined : { workspace, machine };
	const held = useHeld(Files, params, NO_READ);
	const files = held.kind === "ready" ? held.held.plain : undefined;
	useEffect(() => {
		if (files === undefined) return;
		parts.forEach((part, at) => {
			const folder = folders[at];
			// The slot as it is now, not as this render read it: another reader of the folder may have asked meanwhile.
			const answer = slotOf(host, Repositories, part);
			if (folder === undefined || answer.read() !== null) return;
			answer.set("asking");
			// The page's context, not the reader's: the answer is kept for every reader to come, whether or not this one
			// stays.
			queued(() =>
				files.entry({ folder, name: GIT }, BACKGROUND_CONTEXT).then(
					(found) => answer.set(found.kind === "present" ? "repository" : "plain"),
					() => answer.set("plain"),
				),
			);
		});
	}, [files, folders, host, parts]);
	return useMemo(() => new Set(folders.filter((_folder, at) => answers[at] === "repository")), [folders, answers]);
}

/** The most `.git` questions on their way at once, for the page: a folder of 200 folders asks 8 at a time. */
const ASKED_AT_ONCE = 8;

/** The questions on their way, and those waiting their turn. */
let asking = 0;
const waiting: (() => Promise<unknown>)[] = [];

/** Runs `ask` once fewer than `ASKED_AT_ONCE` are on their way, in the order asked. */
function queued(ask: () => Promise<unknown>): void {
	waiting.push(ask);
	pump();
}

/** Starts the waiting questions while there is room. */
function pump(): void {
	while (asking < ASKED_AT_ONCE) {
		const next = waiting.shift();
		if (next === undefined) return;
		asking++;
		void next().finally(() => {
			asking--;
			pump();
		});
	}
}
