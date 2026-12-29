// The workspaces the palette offers, read where the sidebar reads them, so nothing is fetched twice: the sessions (Amp's
// threads) from the Threads list's own selections at the rail's root (`threads/session-lists.ts`), every filing but the
// archived, each once; the workspaces right below the root from the rail's own level (`RailModel.source.useLevel`, the
// project tree's): every one neither a session nor a project (the coding app's `Project` kind) is one of Amp's spaces.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useMemo } from "react";
import { useListedSessions } from "../threads/session-lists.ts";
import type { WorkspaceItem } from "./results.ts";

/** A session the palette offers: its item, and its row (its parent, its attention). */
export type SessionItem = WorkspaceItem & { readonly kind: "session"; readonly row: SelectionRow<WorkspaceId> };

/** What the palette offers of the workspaces: the sessions and the spaces; each by id too. */
export type OfferedWorkspaces = {
	readonly sessions: readonly SessionItem[];
	readonly spaces: readonly WorkspaceItem[];
	readonly byKey: ReadonlyMap<WorkspaceId, WorkspaceItem | SessionItem>;
};

/** The workspaces at `model`'s root. */
export function useOfferedWorkspaces(model: RailModel): OfferedWorkspaces {
	const listed = useListedSessions(model.root);
	const level = model.source.useLevel(model.root, model.rootPath);
	const children = level.kind === "ready" ? level.value.children : undefined;
	return useMemo(() => {
		const sessions = new Map<WorkspaceId, SessionItem>(
			listed.map((row) => [
				row.row,
				{ kind: "session", key: row.row, title: row.name, touchedAt: row.touchedAt, row },
			]),
		);
		const spaces: WorkspaceItem[] = [];
		for (const child of children ?? []) {
			if (child.kind === SessionWorkspace.name || child.kind === Project.name) continue;
			spaces.push({ kind: "space", key: child.workspace, title: child.name });
		}
		const byKey = new Map<WorkspaceId, WorkspaceItem | SessionItem>([
			...sessions,
			...spaces.map((each) => [each.key, each] as const),
		]);
		return { sessions: [...sessions.values()], spaces, byKey };
	}, [listed, children]);
}
