// A session's row for the layout's page tests, as the Threads list's selections give it.

import type { EpochMs, SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";

/**
 * A session's row as the Threads list's selections give it: at rest, unfiled, five minutes old, unless `fields` say.
 */
export function sessionRow(fields: Partial<SelectionRow<WorkspaceId>> = {}): SelectionRow<WorkspaceId> {
	return {
		row: "01s" as WorkspaceId,
		kind: SessionWorkspace.name as SelectionRow["kind"],
		name: "Fix the build",
		parent: "p1" as WorkspaceId,
		touchedAt: (Date.now() - 5 * 60_000) as EpochMs,
		attention: "none",
		summary: null,
		marks: {},
		g: "",
		m1: false,
		n1: 0,
		s1: "",
		m2: false,
		n2: 0,
		s2: "",
		t: "",
		...fields,
	};
}
