// The Threads list's sessions, read as the sidebar reads them: one selection per filing (unfiled, come back, revived,
// pinned, working, snoozed, settled) at the rail's root, on the rail's own screen (`SCREEN`), so moving about in the
// app opens no new list. Pi shares a hold by its params: the palette reading the same lists (`palette/places.ts`)
// fetches nothing more than the sidebar does.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useSelection } from "@earendil-works/pi-roam/v1/web";
import {
	PinnedSessions,
	ReturnedSessions,
	RevivedSessions,
	SettledSessions,
	SnoozedSessions,
	UnfiledSessions,
	WorkingSessions,
} from "../contract.ts";
import { threadsPlugin } from "../plugin.ts";

/** The lists' screen: the rail's own. */
export const SCREEN = { screen: threadsPlugin.id("rail") };

/** The sessions at `root` by filing, each a paged hold. */
export function useSessionLists(root: WorkspaceId) {
	const options = { workspace: root, ...SCREEN };
	return {
		unfiled: useSelection(UnfiledSessions, options),
		returned: useSelection(ReturnedSessions, options),
		revived: useSelection(RevivedSessions, options),
		pinned: useSelection(PinnedSessions, options),
		working: useSelection(WorkingSessions, options),
		snoozed: useSelection(SnoozedSessions, options),
		settled: useSelection(SettledSessions, options),
	};
}
