// The tabs' names in the reader's words, from the session's side entries read once (`SessionParts`): an entry's own
// title, and Amp's name of one of its tabs (`TAB_NAMES`). The strip names its tabs with them (`ampTabOf`) and the "+"
// menu its rows (`menuRowsOf`), so both say the same.
import { useMessages, useMessageText, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { type SessionPart, SessionParts } from "@earendil-works/pi-roam/v1/web/transcript";
import { useMemo } from "react";
import { messages } from "../shared/messages.ts";
import { type AmpTab, type SideEntry, TAB_NAMES } from "./entries.ts";

/** The registry's entries (`parts`), an entry's title (`entry`) and Amp's name of a tab of its own (`amp`). */
export type TabNames = {
	readonly parts: readonly SessionPart[];
	readonly entry: (entry: SideEntry) => string;
	readonly amp: (tab: AmpTab) => string;
};

/** The tabs' names (see the file's head): one object while the registry and the reader's language stay. */
export function useTabNames(): TabNames {
	const { t } = useMessages(messages);
	const text = useMessageText();
	const parts = useRegistry(SessionParts);
	return useMemo(
		() => ({ parts: parts ?? [], entry: (entry) => text(entry.title), amp: (tab) => t(TAB_NAMES[tab]) }),
		[parts, text, t],
	);
}
