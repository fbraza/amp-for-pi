// Your Pi: links into the Pi's settings, each a row with its name and, in grey at its end, what it is set to now. Models
// (how many model providers new sessions are offered) and Settings open Global's Settings in the coding app, where the
// model providers are listed; New sessions (the model new sessions start with and its thinking level) opens Global's
// Session defaults there; Show me around opens the onboarding tour, offered as its plugin offers it (to owners, while
// it is on: its `ShowAround` token has a component). Start Pi here closes it, for owners (`start-here.tsx`).
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { OnboardingApp } from "@earendil-works/pi-roam/v1/onboarding";
import { homePath, useComponent, useLinkHref, useLinks, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { ShowAround } from "@earendil-works/pi-roam/v1/web/onboarding";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { messages } from "../shared/messages.ts";
import { Section } from "../shared/section.tsx";
import styles from "../styles/home.module.css";
import { choiceWords } from "./choice.ts";
import { StartHere } from "./start-here.tsx";

/** A Settings face in the coding app (its `~settings` piece). */
const SETTINGS = { kind: "app", app: CodingApp, piece: ["~settings"] } as const;

export function YourPi({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const href = useLinkHref();
	const me = useMe();
	const offered = useSessionModels(pi, "new");
	const nearest = useNearestDefaults(pi);
	const tour = useComponent(ShowAround) !== undefined && me?.kind === "person" && me.owner;
	const rows = offered.kind === "ready" ? offered.rows : undefined;
	const defaults = nearest.kind === "ready" ? nearest : undefined;
	const chosen = defaults === undefined ? null : (defaults.defaults?.model ?? firstOffered(rows));
	const settings = links.href({ kind: "workspace", workspace: pi }, SETTINGS);
	return (
		<Section label={t("yourPi")} part="pi">
			<Item href={settings} name="models" value={rows === undefined ? undefined : t("providers", rows.length)}>
				{t("models")}
			</Item>
			<Item
				href={
					defaults?.thing === undefined
						? settings
						: links.href({ kind: "thing", workspace: defaults.home ?? pi, thing: defaults.thing }, SETTINGS)
				}
				name="defaults"
				value={chosen === null ? undefined : choiceWords(rows, chosen)}
			>
				{t("newSessions")}
			</Item>
			<Item href={settings} name="settings">
				{t("settings")}
			</Item>
			{tour ? (
				<Item href={href(homePath(["coding"], OnboardingApp))} name="tour">
					{t("showAround")}
				</Item>
			) : null}
			<StartHere />
		</Section>
	);
}

/** A row: its name, and what it is set to in grey at its end, cut short with an ellipsis. */
function Item({
	name,
	href,
	value,
	children,
}: {
	/** The row's name for tests and pictures (`data-amp-home-link`). */
	readonly name: string;
	readonly href: string;
	readonly value?: string | undefined;
	readonly children: string;
}) {
	return (
		<li className={styles.row}>
			<a className={styles.rowLink} data-amp-home-link={name} href={href}>
				<span className={styles.itemName}>{children}</span>
				{value === undefined ? null : (
					<span className={styles.itemValue} title={value}>
						{value}
					</span>
				)}
			</a>
		</li>
	);
}
