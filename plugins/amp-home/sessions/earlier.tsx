// Earlier: the latest sessions that neither work nor need the person, every one the reader sees on the Pi, one line
// each (its name, its project in grey after it, how long ago on the right), each a link opening it. All sessions, at
// the label's end, opens the coding app with the Amp layout's sidebar on its Threads list.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { useLinks, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { Shown } from "../../amp-layout/rail/view.ts";
import { messages } from "../shared/messages.ts";
import { DEFAULT } from "../shared/opens.ts";
import { Section } from "../shared/section.tsx";
import styles from "../styles/home.module.css";
import type { Row } from "./sections.ts";

export function Earlier({
	pi,
	earlier,
	ready,
	projectOf,
}: {
	/** The Pi, where All sessions opens the coding app (none: not known yet, no link). */
	readonly pi: WorkspaceId | undefined;
	readonly earlier: readonly Row[];
	readonly ready: boolean;
	readonly projectOf: (parent: WorkspaceId) => string;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	return (
		<Section end={pi === undefined ? undefined : <AllSessions pi={pi} />} label={t("earlier")} part="earlier">
			{earlier.map((row) => (
				<li className={styles.row} key={row.row}>
					<a
						className={styles.rowLink}
						data-amp-home-earlier={row.row}
						href={links.href({ kind: "workspace", workspace: row.row }, DEFAULT)}
					>
						<span className={styles.oneLine}>
							<span className={styles.name}>{row.name}</span>
							<span className={styles.project}>{projectOf(row.parent)}</span>
						</span>
						<TimeAgo at={row.touchedAt} className={styles.age} />
					</a>
				</li>
			))}
			{ready && earlier.length === 0 ? <li className={styles.empty}>{t("earlierNone")}</li> : null}
		</Section>
	);
}

/** All sessions: the coding app at the Pi, its sidebar listing the Threads (the layout's choice, on this device). */
function AllSessions({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const [, setShown] = usePageSlot(Shown);
	const target = { kind: "workspace", workspace: pi } as const;
	const to = { kind: "app", app: CodingApp } as const;
	return (
		<a
			className={styles.labelLink}
			data-amp-home-all-sessions=""
			href={links.href(target, to)}
			onClick={() => setShown("threads")}
		>
			{t("allSessions")}
		</a>
	);
}
