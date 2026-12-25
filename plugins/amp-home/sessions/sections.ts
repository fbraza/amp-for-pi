// The home page's sections from the lists of sessions (`lists.ts`), pure (`test/sections.test.ts`): Needs you (asking
// the person something, or failed: a session asking something is waiting, also while its run is under way, as the
// sidebar files it), Working now, and Earlier (the latest others).
import type { EpochMs, SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Waiting } from "../../amp-layout/threads/grouping.ts";

/** A session's row in the lists. */
export type Row = SelectionRow<WorkspaceId>;

/** A session that needs the person: why, and since when (its newest request, or its last touch for a failure). */
export type Needing = { readonly row: Row; readonly reason: "waiting" | "failed"; readonly at: EpochMs };

/** What the page shows, by section; `ready` once the three lists answered. */
export type Sections = {
	readonly needing: readonly Needing[];
	readonly working: readonly Row[];
	readonly earlier: readonly Row[];
	readonly ready: boolean;
};

/** How many sessions Earlier shows. */
export const EARLIER = 6;

/**
 * The sections from the lists' rows and the sessions waiting on the person (each with its newest request's time):
 * Needs you, the newest first; the working ones that ask nothing, as listed; the first `EARLIER` resting ones that need
 * nothing.
 */
export function sectionsOf(
	working: readonly Row[],
	failed: readonly Row[],
	resting: readonly Row[],
	waiting: Waiting,
): Omit<Sections, "ready"> {
	const needing = new Map<WorkspaceId, Needing>();
	for (const row of [...working, ...failed, ...resting]) {
		if (needing.has(row.row)) continue;
		const asked = waiting.get(row.row);
		if (asked !== undefined) needing.set(row.row, { row, reason: "waiting", at: asked as EpochMs });
		else if (row.attention === "failed") needing.set(row.row, { row, reason: "failed", at: row.touchedAt });
	}
	return {
		needing: [...needing.values()].sort((a, b) => b.at - a.at),
		working: working.filter((row) => !needing.has(row.row) && row.attention === "working"),
		earlier: resting
			.filter((row) => !needing.has(row.row) && row.attention !== "working" && row.attention !== "failed")
			.slice(0, EARLIER),
	};
}
