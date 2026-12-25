// Plan limits: the Claude subscription's five-hour and weekly limits, each a row with a ring of its used share, "5-hour
// · resets in 2h 14m" and the share at its end. The numbers are Model usage's (`plugins/model-usage/USAGE-CONTRACT.md`:
// `ProviderUsage`, the Anthropic source's reading), through its page hook, imported by relative path as the layout's
// picker does. Holding is reading: the page holds the account's usage only while it is on screen (shown, and its tab
// visible), and keeps the last reading meanwhile. No reading (Model usage off, no source for the account, an API key
// account, no Anthropic account at all): no section.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useEffect, useMemo, useState } from "react";
import { untilWords } from "../../amp-layout/picker/usage.ts";
import { useProviderUsage } from "../../model-usage/contract.web.ts";
import { messages } from "../shared/messages.ts";
import { Section } from "../shared/section.tsx";
import styles from "../styles/home.module.css";
import { claudeAccount, type Limit, limitsOf } from "./limits.ts";

/** Plan limits for the Claude account new sessions at `pi` are offered; none without one. */
export function PlanLimits({ pi }: { readonly pi: WorkspaceId }) {
	const offered = useSessionModels(pi, "new");
	const account = claudeAccount(offered.kind === "ready" ? offered.rows : undefined);
	return account === undefined ? null : <AccountLimits provider={account.provider} />;
}

/** Account `provider`'s limits, held while the page shows (see the file's head). */
export function AccountLimits({ provider }: { readonly provider: ProviderId }) {
	const { t } = useMessages(messages);
	const visible = useVisible();
	const usage = useProviderUsage(visible ? provider : undefined);
	const read = useMemo(() => (usage === undefined ? undefined : limitsOf(usage)), [usage]);
	const limits = useLastLimits(read);
	const now = Date.now();
	if (limits.length === 0) return null;
	return (
		<Section label={t("planLimits")} part="limits">
			{limits.map((limit) => {
				const window = t(limit.period === "week" ? "weekly" : "fiveHours");
				const left = limit.resetsAt === null ? undefined : untilWords(limit.resetsAt, now);
				const share = Math.round(limit.used * 100);
				return (
					<li className={styles.row} data-amp-home-limit={limit.period} key={limit.period}>
						<div className={`${styles.rowBody} ${styles.twoLines}`}>
							<Ring used={limit.used} />
							<span className={styles.lines}>
								<span className={styles.name}>{t("claude")}</span>
								<span className={styles.detail}>
									{left === undefined ? window : t("resetsIn", window, left)}
								</span>
							</span>
							<span className={styles.value}>{t("percent", share)}</span>
						</div>
					</li>
				);
			})}
		</Section>
	);
}

/** The limits of the last reading, kept while none is held (the page hidden, a hold starting again). */
function useLastLimits(read: readonly Limit[] | undefined): readonly Limit[] {
	const [last, setLast] = useState<readonly Limit[]>([]);
	useEffect(() => {
		if (read !== undefined) setLast(read);
	}, [read]);
	return read ?? last;
}

/** Whether the page's tab is visible, followed. */
function useVisible(): boolean {
	const [visible, setVisible] = useState(() => document.visibilityState === "visible");
	useEffect(() => {
		const changed = () => setVisible(document.visibilityState === "visible");
		document.addEventListener("visibilitychange", changed);
		return () => document.removeEventListener("visibilitychange", changed);
	}, []);
	return visible;
}

/** A ring of `used` (0 to 1): the share drawn clockwise from the top over a faint track. */
function Ring({ used }: { readonly used: number }) {
	const length = 2 * Math.PI * RADIUS;
	return (
		<svg aria-hidden="true" className={styles.ring} viewBox="0 0 24 24">
			<circle className={styles.ringTrack} cx="12" cy="12" r={RADIUS} />
			<circle
				className={styles.ringUsed}
				cx="12"
				cy="12"
				r={RADIUS}
				strokeDasharray={`${Math.max(0, Math.min(1, used)) * length} ${length}`}
				transform="rotate(-90 12 12)"
			/>
		</svg>
	);
}

const RADIUS = 10;
