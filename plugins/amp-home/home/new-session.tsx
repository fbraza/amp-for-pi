// New session: opens the coding app's start screen ("What do you want to do?"), where the person picks the project,
// the model and writes the first message, as Pi's own New session does. It opens at the project of the person's last
// session (the layout's `useLastProject`), so that one is chosen, else at the Pi; the screen's chooser changes it.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { PlusIcon } from "../../amp-layout/shared/icons.tsx";
import { useLastProject } from "../../amp-layout/threads/last-project.ts";
import { messages } from "../shared/messages.ts";
import styles from "../styles/home.module.css";

export function NewSession({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const place = useLastProject(pi) ?? pi;
	return (
		<div className={styles.newSession}>
			<button
				className={styles.newButton}
				data-amp-home-new=""
				onClick={() =>
					links.open({ kind: "workspace", workspace: pi }, { kind: "app", app: CodingApp, piece: ["~new", place] })
				}
				type="button"
			>
				<PlusIcon />
				{t("newSession")}
			</button>
		</div>
	);
}
