// The Files view's folders as it lists them (`useFolderViews`): one files plugin's `FolderListing` held per folder
// shown, as Pi's Files pane holds them (its `useListings`, private), every entry listed (`hidden`: Amp shows `.git` and
// `.DS_Store`, dimming what git ignores). The server reads a folder once while it is held and again after an upload
// landed in it or at `refresh`. A failed read is never an empty folder. The screen is the view's own for its life (a
// history entry's would change at every step in the session's area and hold every folder anew).

import { BACKGROUND_CONTEXT, type Context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { type FolderEntry, FolderListing, type ReadFailure } from "@earendil-works/pi-roam/v1/files";
import { type Hold, type PlainAccess, useHeldEach, useMessageText, useScreenId } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useMemo, useState } from "react";

/** What a listing reads: its entries and how its read stands. */
const READ = ["entries", "status"] as const;

/** What a listing's controls call: `more` and `refresh`. */
export type ListingCalls = PlainAccess<typeof FolderListing>;

/**
 * What a folder's listing shows now: loading; why not (`calls` for its Retry, none where reading again can't help); or
 * its rows, with More while the list goes on.
 */
export type FolderView =
	| { readonly kind: "loading" }
	| { readonly kind: "failed"; readonly text: string; readonly calls: ListingCalls | undefined }
	| {
			readonly kind: "listed";
			readonly rows: readonly FolderEntry[];
			readonly more: boolean;
			readonly calls: ListingCalls;
	  };

/** A Files view's own screen, made once as it mounts (see the file's head). */
export function useViewScreen(part: string): string {
	const entry = useScreenId();
	const [screen] = useState(() => `${part}:${entry}`);
	return screen;
}

/**
 * Folders `paths` of machine `machine` from `workspace` as screen `screen` lists them: one map while all are the same.
 */
export function useFolderViews(
	workspace: WorkspaceId,
	machine: MachineId,
	paths: readonly string[],
	screen: string,
): ReadonlyMap<string, FolderView> {
	const params = useMemo(
		() => paths.map((path) => ({ workspace, machine, path, folders: false, hidden: true, screen })),
		[workspace, machine, paths, screen],
	);
	const listings = useHeldEach(FolderListing, params, READ);
	const failureText = useFailureText();
	return useMemo(
		() => new Map(paths.map((path, at) => [path, viewOf(listings[at] ?? LOADING, failureText)])),
		[paths, listings, failureText],
	);
}

/** A followed read's failure (`ReadFailure`) in the reader's words, Pi's where it has them. */
export function useFailureText(): (failure: ReadFailure) => string {
	const text = useMessageText();
	return useCallback(
		(failure: ReadFailure) => (failure.message === undefined ? failure.details : text(failure.message)),
		[text],
	);
}

const LOADING = { kind: "loading" } as const;

/** What `listing` shows (see `FolderView`). */
function viewOf(listing: Hold<typeof FolderListing, typeof READ>, failureText: (f: ReadFailure) => string): FolderView {
	switch (listing.kind) {
		case "loading":
			return LOADING;
		case "unavailable":
			return { kind: "failed", text: listing.why ?? "", calls: undefined };
		case "failed":
			return { kind: "failed", text: listing.error, calls: undefined };
		case "ready": {
			const { entries, status } = listing.held.data;
			const calls = listing.held.plain;
			if (status.kind === "failed") return { kind: "failed", text: failureText(status), calls };
			// Rows in: shown; none yet, read: an empty folder; none yet, reading: loading.
			if (entries.rows.length === 0 && status.kind === "reading") return LOADING;
			return { kind: "listed", rows: entries.rows, more: entries.moreAfter, calls };
		}
	}
}

/** Anything read again by its `refresh` (a listing's calls, a repository status). */
type Refreshes = { refresh(args: Record<string, never>, context: Context): Promise<unknown> };

/**
 * Asks `target` (a folder's listing as shown, or its calls) to read again, in the page's context: nothing for a listing
 * still loading or kept out; a refusal is left for its next read to tell.
 */
export function readAgain(target: FolderView | Refreshes | undefined): void {
	const calls =
		target === undefined || !("kind" in target) ? target : target.kind === "loading" ? undefined : target.calls;
	void calls?.refresh({}, BACKGROUND_CONTEXT).catch(() => {});
}
