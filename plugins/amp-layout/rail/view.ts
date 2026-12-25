// What the sidebar lists, the rail's Threads or Projects: the sessions by what they need from you, or the project tree
// and what other plugins add to the rail. Chosen in the rail (`rail-foot.tsx`), drawn by the sidebar (`rail.tsx`).
import { oneOf } from "@earendil-works/pi-roam/v1";
import { threadsWeb } from "../shared/web-plugin.ts";

export const VIEWS = ["threads", "tree"] as const;

export type View = (typeof VIEWS)[number];

/** The view the person chose on this device. */
export const Shown = threadsWeb.pageSlot<View>("view", {
	initial: "threads",
	stored: { version: 1, schema: oneOf(...VIEWS) },
});
