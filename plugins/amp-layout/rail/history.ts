// Back and Forward through the pages this tab showed, as the browser's history has them (the Navigation API, which Pi
// Roam's page needs). A sheet (the command menu, the add sheet, a snooze…) is an entry of its own that closes by going
// back, so the entry ahead of a closed sheet is that sheet's, stale: going forward there only comes back. Forward is
// open only while an entry ahead is no sheet's.

/**
 * What a stack of sheets marks its entry with in `history.state` (Pi Roam's `SHEET_STATE`, which it doesn't export).
 */
export const SHEET_STATE = "roamSheet";

/** Whether `state`, an entry's `history.state`, is a sheet's. */
export function isSheetState(state: unknown): boolean {
	return typeof state === "object" && state !== null && SHEET_STATE in state;
}

/** An entry of the tab's history, by its key. */
export type Entry = { readonly key: string };

/** Whether an entry after `index` in `entries` is a page's, not one of the `sheets`' (by key). */
export function forwardOpen(entries: readonly Entry[], index: number, sheets: ReadonlySet<string>): boolean {
	return index >= 0 && entries.slice(index + 1).some(({ key }) => !sheets.has(key));
}
