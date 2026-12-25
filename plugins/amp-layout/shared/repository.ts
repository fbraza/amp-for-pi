// Whether a folder is a git repository, as Amp marks one with Lucide's `folder-git`: it holds a `.git` entry (a folder,
// or the file of a worktree or a submodule), as the files plugin's `Files.entry` answers for the person from a place
// (`Files { workspace, machine }`: their Use or Read on the machine there, Read reaching only the place's folders).
// Asked once per place, machine and folder, the answer kept for the page's life in a page slot every reader shares
// (the Threads list's groups; a Files view later); a refusal or a failure is no repository. Never asked again: a
// folder made a repository meanwhile shows at the next page. The `Files` hold is Pi's, one per place and machine
// whatever the folder, and let go once the answer is known.
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { slotOf, useHeld, useHost, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { threadsWeb } from "./web-plugin.ts";

/** A folder on a machine as a person reaches it from a place: the place whose access to the machine applies. */
export type FolderAt = { readonly workspace: WorkspaceId; readonly machine: string; readonly folder: string };

/** What the page knows of a folder: nothing yet (`null`), asked, or the answer. */
type Known = null | "asking" | "repository" | "plain";

/** The answers by folder (`partOf`), for the page's life. */
const Repositories = threadsWeb.pageSlot<Known>("repository", { initial: null });

/** What a repository holds. */
const GIT = ".git";

/** No member of `Files` is read: only its `entry`. */
const NO_READ = [] as const;

const partOf = ({ workspace, machine, folder }: FolderAt): string => `${workspace} ${machine} ${folder}`;

/** Whether `at`'s folder is a git repository; `false` while unknown, for none (`undefined`), and where it can't tell. */
export function useIsRepository(at: FolderAt | undefined): boolean {
	const part = at === undefined ? "" : partOf(at);
	const [known] = usePageSlot(Repositories, part);
	// Held while the answer is unknown or on its way (the call goes through the hold); a folder's machine as the files
	// plugin names it: the places' and the locations' machines are its ids, untyped.
	const answered = known === "repository" || known === "plain";
	const params =
		at === undefined || answered ? undefined : { workspace: at.workspace, machine: at.machine as MachineId };
	const held = useHeld(Files, params, NO_READ);
	const files = held.kind === "ready" ? held.held.plain : undefined;
	const host = useHost();
	const folder = at?.folder;
	useEffect(() => {
		if (files === undefined || folder === undefined) return;
		// The slot as it is now, not as this render read it: another reader of the folder may have asked meanwhile.
		const answer = slotOf(host, Repositories, part);
		if (answer.read() !== null) return;
		answer.set("asking");
		// The page's context, not the reader's: the answer is kept for every reader to come, whether or not this one stays.
		files.entry({ folder, name: GIT }, BACKGROUND_CONTEXT).then(
			(found) => answer.set(found.kind === "present" ? "repository" : "plain"),
			() => answer.set("plain"),
		);
	}, [files, folder, host, part]);
	return known === "repository";
}
