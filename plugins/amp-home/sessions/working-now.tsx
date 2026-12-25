// Working now: the sessions at work that ask nothing, each a link opening it: a pixel icon blinking in the Pi's colours,
// its name over "Project · what it does now" ("Running bash"), and a timer counting up every second from its run's
// start. What it does and since when come from the session's agent thing (its main conversation's `run.work`), as Pi's
// own subagent list reads a run: one hold per row, shared by the page's other readers of the same session. Hidden while
// nothing works.
import { sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useState } from "react";
import { messages } from "../shared/messages.ts";
import { DEFAULT } from "../shared/opens.ts";
import { Section } from "../shared/section.tsx";
import styles from "../styles/home.module.css";
import type { Row } from "./sections.ts";
import { elapsed, type Step, stepWords } from "./words.ts";

export function WorkingNow({
	working,
	projectOf,
}: {
	readonly working: readonly Row[];
	readonly projectOf: (parent: WorkspaceId) => string;
}) {
	const { t } = useMessages(messages);
	const now = useSeconds(working.length > 0);
	if (working.length === 0) return null;
	return (
		<Section label={t("workingNow")} part="working">
			{working.map((row) => (
				<WorkingRow key={row.row} now={now} project={projectOf(row.parent)} row={row} />
			))}
		</Section>
	);
}

/** What a row reads of the agent thing: the conversations' runs, and which one is main. */
const RUNS = ["conversations", "main"] as const;

/** A working session's row (see the file's head). */
function WorkingRow({ row, project, now }: { readonly row: Row; readonly project: string; readonly now: number }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const work = useMainWork(row.row);
	const step =
		work === undefined
			? undefined
			: stepWords(work.step, {
					thinking: t("thinking"),
					compacting: t("compacting"),
					working: t("working"),
					running: (tools) => t("running", tools),
				});
	const time = work === undefined ? undefined : elapsed(work.startedAt, now);
	return (
		<li className={styles.row}>
			<a
				className={`${styles.rowLink} ${styles.twoLines}`}
				data-amp-home-working={row.row}
				href={links.href({ kind: "workspace", workspace: row.row }, DEFAULT)}
			>
				<WorkingIcon />
				<span className={styles.lines}>
					<span className={styles.name}>{row.name}</span>
					<span className={styles.detail}>{step === undefined ? project : `${project} · ${step}`}</span>
				</span>
				{time === undefined ? null : (
					<span className={styles.timer} data-amp-home-timer="">
						{time.unit === "seconds"
							? t("timer", time.minutes, time.seconds)
							: t("timerHours", time.hours, time.minutes)}
					</span>
				)}
			</a>
		</li>
	);
}

/** Session `session`'s main conversation's run while it works: since when, and its step; none while not known. */
function useMainWork(session: WorkspaceId): { readonly startedAt: number; readonly step: Step } | undefined {
	const agent = useSessionAgent(sessionOf(session), RUNS);
	if (agent.kind !== "ready") return undefined;
	const { conversations, main } = agent.held.data;
	const run = conversations.rows.find((each) => each.conversation === main)?.run;
	return run?.kind === "busy" && run.work !== undefined ? run.work : undefined;
}

/** The time, read again every second while `ticking`. */
function useSeconds(ticking: boolean): number {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		if (!ticking) return;
		setNow(Date.now());
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [ticking]);
	return now;
}

/**
 * The pixel icon of a session at work: nine cells in the Pi mark's colours, blinking in turn round the square (the
 * stylesheet's delays), still with less motion asked.
 */
export function WorkingIcon() {
	return (
		<span aria-hidden="true" className={styles.workingIcon} data-amp-home-working-icon="">
			{CELLS.map((tone, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: the cells never move
				<span data-tone={tone} key={at} />
			))}
		</span>
	);
}

/** The cells' tones, row by row: the Pi mark's colours. */
const CELLS = ["coral", "coral", "yellow", "blue", "blank", "coral", "blue", "blue", "yellow"] as const;
