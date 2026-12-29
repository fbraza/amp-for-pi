// What the sidebar lists, the icon strip's Sessions or Projects: the sessions by what they need from you, or the
// project tree and what other plugins add to the sidebar. Chosen in the icon strip (`rail-foot.tsx`), drawn by the
// sidebar (`rail.tsx`). Kept on this device: `"threads"`, the sessions' first name, stored before, reads as
// `"sessions"` (`viewOf`).
import { ampLayoutWeb } from "../shared/web-plugin.ts";

const VIEWS = ["sessions", "tree"] as const;

export type View = (typeof VIEWS)[number];

/** A stored view: one of `VIEWS`, `"threads"` (stored before the rename) as `"sessions"`, anything else none. */
export function viewOf(value: unknown): View | undefined {
	if (value === "threads") return "sessions";
	return VIEWS.find((view) => view === value);
}

/** The view the person chose on this device. */
export const Shown = ampLayoutWeb.pageSlot<View>("view", {
	initial: "sessions",
	stored: { version: 1, parse: viewOf },
});
