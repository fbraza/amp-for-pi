// The places the palette offers, read where the sidebar reads them, so nothing is fetched twice: the sessions (Amp's
// threads) from the Threads list's own selections at the rail's root (`threads/session-lists.ts`), every filing but the
// archived, each once; the workspaces right below the root from the rail's own level (`RailModel.source.useLevel`, the
// project tree's): the projects (the coding app's `Project` kind) and every other workspace not a session (Amp's
// spaces).
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import type { PagedHold } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useMemo } from "react";
import { useSessionLists } from "../threads/session-lists.ts";
import type { PlaceItem } from "./results.ts";

/** A session the palette offers: its item, and its row (its place, its attention). */
export type SessionPlace = PlaceItem & { readonly kind: "session"; readonly row: SelectionRow<WorkspaceId> };

/** What the palette offers of the places: the sessions, the spaces, the projects; each by id too. */
export type Places = {
	readonly sessions: readonly SessionPlace[];
	readonly spaces: readonly PlaceItem[];
	readonly projects: readonly PlaceItem[];
	readonly byKey: ReadonlyMap<WorkspaceId, PlaceItem | SessionPlace>;
};

const rowsOf = <Of>(list: PagedHold<Of>): readonly Of[] => (list.kind === "ready" ? list.rows : []);

/** The places at `model`'s root. */
export function usePlaces(model: RailModel): Places {
	const lists = useSessionLists(model.root);
	const level = model.source.useLevel(model.root, model.rootPath);
	const { unfiled, returned, revived, pinned, working, snoozed, settled } = lists;
	const children = level.kind === "ready" ? level.value.children : undefined;
	return useMemo(() => {
		const sessions = new Map<WorkspaceId, SessionPlace>();
		for (const list of [unfiled, returned, revived, pinned, working, snoozed, settled])
			for (const row of rowsOf(list))
				if (row.kind === SessionWorkspace.name && !sessions.has(row.row))
					sessions.set(row.row, { kind: "session", key: row.row, title: row.name, touchedAt: row.touchedAt, row });
		const spaces: PlaceItem[] = [];
		const projects: PlaceItem[] = [];
		for (const child of children ?? []) {
			if (child.kind === SessionWorkspace.name) continue;
			const item = { key: child.workspace, title: child.name };
			if (child.kind === Project.name) projects.push({ kind: "project", ...item });
			else spaces.push({ kind: "space", ...item });
		}
		const byKey = new Map<WorkspaceId, PlaceItem | SessionPlace>([
			...sessions,
			...[...spaces, ...projects].map((each) => [each.key, each] as const),
		]);
		return { sessions: [...sessions.values()], spaces, projects, byKey };
	}, [unfiled, returned, revived, pinned, working, snoozed, settled, children]);
}
