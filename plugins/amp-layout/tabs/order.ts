// The strip's order, kept per session on this device: the order the session's views opened in (`Strip.order`, the
// tree's panes as the strip last drew them), so a reload or a return to the session draws its tabs as they were. A
// stored page slot by session, written after the strip draws (the strip's layout effect), never during a render; the
// thread alone keeps nothing (its record is dropped).
import { arr, nullable, str } from "@earendil-works/pi-roam/v1";
import { usePageSlot } from "@earendil-works/pi-roam/v1/web";
import type { PaneId } from "@earendil-works/pi-roam/v1/web/layout";
import { useCallback } from "react";
import { threadsWeb } from "../shared/web-plugin.ts";

/** A session's tab order, by session id; `null`: none kept (the tree's order). */
const TabOrder = threadsWeb.pageSlot<readonly string[] | null>("tab-order", {
	initial: null,
	stored: { version: 1, schema: nullable(arr(str())) },
});

/** No order kept. */
const NONE: readonly PaneId[] = [];

/**
 * The order kept for `session` (none: the page's one part, as outside a session), and its keeping of the order the strip
 * drew (written only where it changed; the thread alone drops the record). Call the keeping from a layout effect.
 */
export function useTabOrder(
	session: string | undefined,
): readonly [known: readonly PaneId[], keep: (order: readonly PaneId[]) => void] {
	const [kept, set] = usePageSlot(TabOrder, session ?? "");
	// The slot holds plain text: pane ids written here, read back as such (one no longer in the tree is dropped).
	const known = kept === null ? NONE : (kept as readonly PaneId[]);
	const keep = useCallback(
		(order: readonly PaneId[]) => {
			const next = order.length > 1 ? order : null;
			if ((next ?? NONE).join("\n") !== known.join("\n")) set(next);
		},
		[known, set],
	);
	return [known, keep];
}
