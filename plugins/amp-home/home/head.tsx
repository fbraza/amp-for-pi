// The page's head: "Good morning, <first name>" over one sentence of what waits for the person and what works (the same
// counts as Needs you and Working now), and New session at its end.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { firstName, partOfDay, summaryOf } from "../sessions/words.ts";
import { messages } from "../shared/messages.ts";
import styles from "../styles/home.module.css";
import { NewSession } from "./new-session.tsx";

export function Head({
	pi,
	waiting,
	working,
}: {
	readonly pi: WorkspaceId | undefined;
	readonly waiting: number;
	readonly working: number;
}) {
	const { t } = useMessages(messages);
	const me = useMe();
	const name = me?.kind === "person" ? firstName(me.name) : "";
	return (
		<header className={styles.head} data-amp-home-head="">
			<div className={styles.greeting}>
				<h1 className={styles.hello}>{t("greeting", partOfDay(new Date().getHours()), name)}</h1>
				<p className={styles.summary} data-amp-home-summary="">
					{summaryOf(waiting, working, {
						waitNone: t("waitNone"),
						waitCount: (count) => t("waitCount", count),
						workCount: (count) => t("workCount", count),
					})}
				</p>
			</div>
			{pi === undefined ? null : <NewSession pi={pi} />}
		</header>
	);
}
