// A session's project as the rows say it: the name of the place it was made in, "No project" right at the Pi. The
// places' names come from one `useTargetNames` for every row shown (live, held in chunks), not a hold per row.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMessages, useTargetNames } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useMemo } from "react";
import { messages } from "../shared/messages.ts";

/**
 * The project of a session made in `parent`, for each of `parents`: "No project" for the Pi `pi`, the place's name
 * otherwise (`""` while it loads, and for a place the reader may not hold).
 */
export function useProjectOf(pi: WorkspaceId | undefined, parents: readonly WorkspaceId[]) {
	const { t } = useMessages(messages);
	const places = useMemo(
		() => [...new Set(parents.filter((parent) => pi !== undefined && parent !== pi))],
		[parents, pi],
	);
	const names = useTargetNames({ workspaces: places });
	return useCallback(
		(parent: WorkspaceId): string =>
			pi === undefined ? "" : parent === pi ? t("noProject") : (names.workspaces.get(parent)?.name ?? ""),
		[names, pi, t],
	);
}
