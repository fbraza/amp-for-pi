// The session list's sessions, read as the sidebar reads them: one selection per filing (unfiled, come back, pinned,
// working, snoozed, and settled: a stored value of before, listed as unfiled) at the sidebar's root, on the sidebar's
// own screen (`SCREEN`), so moving about in the app opens no new list. Pi shares a hold by its params: the palette
// reading the same lists (`palette/workspaces.ts`) and the session tab its session's row (`useSessionRow`: its
// attention, its filing) fetch nothing more than the sidebar.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type PagedHold, useSelection } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import {
	PinnedSessions,
	ReturnedSessions,
	SettledSessions,
	SnoozedSessions,
	UnfiledSessions,
	WorkingSessions,
} from "../contract.ts";
import { ampLayoutPlugin } from "../plugin.ts";

/** The lists' screen: the sidebar's own. */
export const SCREEN = { screen: ampLayoutPlugin.id("rail") };

/** The sessions at `root` by filing, each a paged hold. */
export function useSessionLists(root: WorkspaceId) {
	const options = { workspace: root, ...SCREEN };
	return {
		unfiled: useSelection(UnfiledSessions, options),
		returned: useSelection(ReturnedSessions, options),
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
	const { unfiled, returned, pinned, working, snoozed, settled } = useSessionLists(root);
	return useMemo(() => {
		const sessions = new Map<WorkspaceId, Row>();
		for (const list of [unfiled, returned, pinned, working, snoozed, settled])
			for (const row of rowsOf(list))
				if (row.kind === SessionWorkspace.name && !sessions.has(row.row)) sessions.set(row.row, row);
		return [...sessions.values()];
	}, [unfiled, returned, pinned, working, snoozed, settled]);
}

/** Session `session`'s row in the lists at `root`; none while they load or where it isn't listed (archived). */
export function useSessionRow(root: WorkspaceId, session: WorkspaceId): Row | undefined {
	const sessions = useListedSessions(root);
	return useMemo(() => sessions.find((row) => row.row === session), [sessions, session]);
}
