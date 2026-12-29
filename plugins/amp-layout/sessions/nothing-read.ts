// A session the person makes starts with nothing read: its maker's read mark (Pi's `ReadAt`) at its lowest stored
// value, so its first answer counts as unread ("N Need You", the row's Done) when the person isn't looking. Pi stores
// no read mark at a make, and a row with none is never unread (`markOf`; Pi's ERNDL-1441, planned): drop this once Pi
// ships it. The mark only rises, so whatever a view shows later writes over it.
//
// 1, not 0: 0 is the mark's fallback, which deletes it; not the page's clock either, which may run ahead of a remote
// worker's and hide its answers for good.
import { type Context, type EpochMs, MyMarks, type SessionId } from "@earendil-works/pi-roam/v1";
import { ReadAt } from "@earendil-works/pi-roam/v1/sessions";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useCallback } from "react";

/** The lowest read mark stored: nothing read yet. */
export const NOTHING_READ = 1 as EpochMs;

/** The marks' hold reads nothing: its `set` is all this calls. */
const NO_READ = [] as const;

/**
 * Marks a session just made as nothing read, through the reader's `MyMarks` (a no-op while it loads). Never fails the
 * make: a refusal (a view read further meanwhile) or a lost link leaves the session as Pi would.
 */
export function useNothingRead(): (session: SessionId, ctx: Context) => Promise<void> {
	const hold = useHeld(MyMarks, {}, NO_READ);
	const marks = hold.kind === "ready" ? hold.held.plain : undefined;
	return useCallback(
		async (session, ctx) => {
			if (marks === undefined) return;
			await marks
				.set({ workspace: session, row: session, mark: ReadAt.name, value: NOTHING_READ }, ctx)
				.catch(() => undefined);
		},
		[marks],
	);
}
