// Where the page's links go. A session's link leaves the home app for the session's own app, as its path's Opens with
// says (the coding app): a move from an app stays in it for a place that opens with no app of its own (apps.md, "Where
// a move goes"), and the home app draws no session.
import type { Destination } from "@earendil-works/pi-roam/v1/web";

/** A session's way: the app its path opens with. */
export const DEFAULT: Destination = { kind: "default" };
