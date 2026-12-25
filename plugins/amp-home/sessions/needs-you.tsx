// Needs you: the page's one card. The sessions asking the person something and those whose run failed, the newest
// first, each a link opening it: its name, its project, why (Waiting, Failed) and how long ago. Empty, the Pi mark over
// "All caught up".
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { PiMark, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useId } from "react";
import { messages } from "../shared/messages.ts";
import { DEFAULT } from "../shared/opens.ts";
import styles from "../styles/home.module.css";
import type { Needing } from "./sections.ts";

export function NeedsYou({
	needing,
	projectOf,
}: {
	readonly needing: readonly Needing[];
	readonly projectOf: (parent: WorkspaceId) => string;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const id = useId();
	if (needing.length === 0)
		return (
			<section aria-labelledby={id} className={`${styles.card} ${styles.caughtUp}`} data-amp-home-section="needs">
				<PiMark size={72} />
				<h2 className={styles.caughtUpTitle} id={id}>
					{t("caughtUp")}
				</h2>
				<p className={styles.caughtUpLine}>{t("caughtUpLine")}</p>
			</section>
		);
	return (
		<section aria-labelledby={id} className={styles.card} data-amp-home-section="needs">
			<h2 className={styles.cardLabel} id={id}>
				{t("needsYou")}
			</h2>
			<ul className={styles.rows}>
				{needing.map(({ row, reason, at }) => (
					<li className={styles.row} key={row.row}>
						<a
							className={styles.rowLink}
							data-amp-home-needs={reason}
							href={links.href({ kind: "workspace", workspace: row.row }, DEFAULT)}
						>
							<span className={styles.oneLine}>
								<span className={styles.name}>{row.name}</span>
								<span className={styles.project}>{projectOf(row.parent)}</span>
							</span>
							<span className={styles.reason} data-reason={reason}>
								{t(reason)}
							</span>
							<TimeAgo at={at} className={styles.age} />
						</a>
					</li>
				))}
			</ul>
		</section>
	);
}
