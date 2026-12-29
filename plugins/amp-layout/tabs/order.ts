// The strip's order, kept per session on this device: the order the session's views opened in (`Strip.order`, the
// tree's panes as the strip last drew them), so a reload or a return to the session draws its tabs as they were. A
// stored page slot by session, written after the strip draws (the strip's layout effect), never during a render; the
// session tab alone keeps nothing: its record is removed (`slotOf`'s `remove`), so a session left with no views leaves
// nothing in storage.
import { arr, nullable, str } from "@earendil-works/pi-roam/v1";
import { slotOf, useHost, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import type { PaneId } from "@earendil-works/pi-roam/v1/web/layout";
import { useCallback } from "react";
import { ampLayoutWeb } from "../shared/web-plugin.ts";

/** A session's tab order, by session id; `null`: none kept (the tree's order). */
const TabOrder = ampLayoutWeb.pageSlot<readonly string[] | null>("tab-order", {
	initial: null,
	stored: { version: 1, schema: nullable(arr(str())) },
});

/** No order kept. */
const NONE: readonly PaneId[] = [];

/**
 * The order kept for `session` (none: the page's one part, as outside a session), and its keeping of the order the strip
 * drew (written only where it changed; the session tab alone removes the record). Call the keeping from a layout effect.
 */
export function useTabOrder(
	session: string | undefined,
): readonly [known: readonly PaneId[], keep: (order: readonly PaneId[]) => void] {
	const part = session ?? "";
	const host = useHost();
	const [kept, set] = usePageSlot(TabOrder, part);
	// The slot holds plain text: pane ids written here, read back as such (one no longer in the tree is dropped).
	const known = kept === null ? NONE : (kept as readonly PaneId[]);
	const keep = useCallback(
		(order: readonly PaneId[]) => {
			if (order.length < 2) {
				if (kept !== null) slotOf(host, TabOrder, part).remove();
			} else if (order.join("\n") !== known.join("\n")) set(order);
		},
		[kept, known, set, host, part],
	);
	return [known, keep];
}
