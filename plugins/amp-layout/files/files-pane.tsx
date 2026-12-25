// Amp's Files as a side entry of a session's area (`AmpFilesPane`, registered in `web.tsx`): the tree of the folder
// the view's conversation works in (`useConversationLocation`: its own location, else the session's), on its machine,
// as the person reaches it from the session (`files-view.tsx`). A conversation working nowhere has no tree, said so.
// Kept mounted while another tab shows (`keepMounted`): drawing it again would list every open folder anew.

import { Text } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { messages } from "../shared/messages.ts";
import styles from "../styles/files.module.css";
import { FilesView } from "./files-view.tsx";

/** The side entry's component (see the file's head). */
export function AmpFilesPaneView({ session, conversation }: SidePartProps<undefined>) {
	const { t } = useMessages(messages);
	const where = useConversationLocation(session, conversation);
	if (where.kind === "loading") return null;
	if (where.kind !== "ready")
		return (
			<Text className={styles.note} data-amp-files-note="" role="alert">
				{where.kind === "failed" ? where.error : (where.why ?? t("noFolder"))}
			</Text>
		);
	const location = where.chosen;
	if (location === null)
		return (
			<Text className={styles.note} data-amp-files-note="">
				{t("noFolder")}
			</Text>
		);
	return (
		<FilesView
			folder={location.folder}
			key={`${location.machine} ${location.folder}`}
			machine={location.machine}
			workspace={session}
		/>
	);
}
