// The Threads list's sessions, read as the sidebar reads them: one selection per filing (unfiled, come back, revived,
// pinned, working, snoozed, settled) at the rail's root, on the rail's own screen (`SCREEN`), so moving about in the
// app opens no new list. Pi shares a hold by its params: the palette reading the same lists (`palette/workspaces.ts`) and
// the thread tab its session's row (`useSessionRow`: its attention, its filing) fetch nothing more than the sidebar.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type PagedHold, useSelection } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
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

/** A session's row in the lists. */
type Row = SelectionRow<WorkspaceId>;

const rowsOf = (list: PagedHold<Row>): readonly Row[] => (list.kind === "ready" ? list.rows : []);

/** The sessions the lists at `root` hold (every filing but the archived), each once, in the lists' order. */
export function useListedSessions(root: WorkspaceId): readonly Row[] {
	const { unfiled, returned, revived, pinned, working, snoozed, settled } = useSessionLists(root);
	return useMemo(() => {
		const sessions = new Map<WorkspaceId, Row>();
		for (const list of [unfiled, returned, revived, pinned, working, snoozed, settled])
			for (const row of rowsOf(list))
				if (row.kind === SessionWorkspace.name && !sessions.has(row.row)) sessions.set(row.row, row);
		return [...sessions.values()];
	}, [unfiled, returned, revived, pinned, working, snoozed, settled]);
}

/** Session `session`'s row in the lists at `root`; none while they load or where it isn't listed (archived). */
export function useSessionRow(root: WorkspaceId, session: WorkspaceId): Row | undefined {
	const sessions = useListedSessions(root);
	return useMemo(() => sessions.find((row) => row.row === session), [sessions, session]);
}
