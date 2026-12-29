// Where a session's conversation works, as the lists read it: Pi's `useConversationLocation` (a hold shared by every
// reader of the same session: the row, its `Locate`, its palette row, the session tab), told as a location, none
// (`null`), or not known yet (`undefined`: loading, failed, unavailable; the lists then wait or draw no icon).
import { sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import type { Location } from "../shared/at.ts";

/** Where session `session`'s `conversation` works (left out: its main one); see the file's head. */
export function useLocation(session: WorkspaceId, conversation?: ConversationKey): Location | null | undefined {
	const where = useConversationLocation(sessionOf(session), conversation);
	return where.kind === "ready" ? where.chosen : undefined;
}
