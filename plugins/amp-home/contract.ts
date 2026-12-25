// What the plugin names: its app, and the two lists of sessions it reads beside the Amp layout's working ones
// (`WorkingSessions`, imported from `plugins/amp-layout/contract.ts`). Data only: every facet imports it.
import { attention, type SelectionDefinition } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { homePlugin } from "./plugin.ts";

/** The home page, a global app (`home/home-app.tsx`): what `/` opens once its owner turns Start Pi here on. */
export const AmpHomeApp = homePlugin.app("app");

const SESSIONS = { kinds: [SessionWorkspace], depth: "below" } as const satisfies Partial<SelectionDefinition>;
const NEWEST = [{ by: "touchedAt", dir: "desc" }] as const;

/** Every session the reader sees that isn't at work or failed, the latest touched first: Earlier's. */
export const RestingSessions = homePlugin.selection("resting", {
	...SESSIONS,
	where: attention("none", "needs-you"),
	sort: [...NEWEST],
});

/** The sessions whose run failed, the latest first: some of Needs you's. */
export const FailedSessions = homePlugin.selection("failed", {
	...SESSIONS,
	where: attention("failed"),
	sort: [...NEWEST],
});

export const SELECTIONS = [RestingSessions, FailedSessions] as const;
