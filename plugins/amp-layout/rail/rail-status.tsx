// What the window's title bar said, in the icon strip's foot (the bar is none beside Amp's layout: `title-bar.tsx`):
// the owner's Plugins status, an icon grey at rest, orange while plugins changed, have updates or need a restart, red
// while one failed; and the Pi's status, a circle green while the page is connected, which opens a card naming this Pi
// and the person signed in, a link to their settings, as the macOS app's switcher pill and the bar's account did.
import type { ConnectionState, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ControlPlugins, type PluginsStatus } from "@earendil-works/pi-roam/v1/control";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import {
	CheckIcon,
	homePath,
	PageConnection,
	Popover,
	PublishedWithChangesIcon,
	useHeld,
	useLinkHref,
	useMe,
	useMessages,
	usePopup,
	useRegistry,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import {
	messages as chromeMessages,
	MeModalRoute,
	PersonInitial,
	PluginsApp,
} from "@earendil-works/pi-roam/v1/web/chrome";
import { useModalRouteHref } from "@earendil-works/pi-roam/v1/web/kit";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import styles from "../styles/rail-foot.module.css";
import shared from "../styles/shared.module.css";
import { useSharedRoot } from "./shared-rail.ts";

type Side = "inline-end" | "top";

/** What the Plugins status reads: the status the server works out, as Pi's chip reads it. */
const STATUS = ["status"] as const;

/** The owner's Plugins status: a tile linking to the Plugins page, coloured by the status, its words in its tip. */
export function PluginsTile({ side }: { readonly side: Side }) {
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	// Only an owner asks: the object admits nobody else.
	const plugins = useHeld(ControlPlugins, owner ? {} : undefined, STATUS);
	const href = useLinkHref();
	const t = useChromeWords();
	if (!owner) return null;
	const status: PluginsStatus = plugins.kind === "ready" ? plugins.held.data.status : NONE;
	const words = statusWords(status, t);
	const tone =
		status.kind === "none"
			? undefined
			: status.kind === "failed" || status.kind === "policy"
				? "negative"
				: "warning";
	return (
		<li>
			<Tip
				label={words}
				side={side}
				trigger={
					// biome-ignore lint/a11y/useAnchorContent: the trigger renders the icon inside it; the label names it.
					<a
						aria-label={words}
						className={styles.tile}
						data-amp-plugins={status.kind}
						data-tone={tone}
						href={href(homePath([], PluginsApp))}
					/>
				}
			>
				<span className={styles.glyph}>
					<PublishedWithChangesIcon />
				</span>
			</Tip>
			{/* Said as it changes, as Pi's chip says it. */}
			<output aria-live="polite" className={shared.srOnly}>
				{status.kind === "none" ? "" : words}
			</output>
		</li>
	);
}

const NONE: PluginsStatus = { kind: "none" };

/** The chrome's words, as its chip says the status. */
type ChromeWords = ReturnType<typeof useChromeWords>;
const useChromeWords = () => useMessages(chromeMessages).t;

/** The Plugins status in Pi's chip's words; "Plugins" while nothing is pending. */
function statusWords(status: PluginsStatus, t: ChromeWords): string {
	switch (status.kind) {
		case "none":
			return t("plugins");
		case "failed":
			return t("pluginsFailed", status.count);
		case "policy":
			return t("policyProblem");
		case "restart":
			return t("restartNeeded");
		case "changed":
			return t("pluginsChanged", status.count);
		case "updates":
			return t("updatesAvailable", status.count);
	}
}

/**
 * The Pi's status: a circle green while the page is connected, amber while it connects, grey while offline; a press
 * opens its card: this device's name over a line with the status, then the person signed in, a link to their settings.
 */
export function StatusTile({ side }: { readonly side: Side }) {
	const { t } = useMessages(messages);
	const chrome = useMessages(chromeMessages).t;
	const connection: ConnectionState | undefined = useRegistry(PageConnection);
	// Not told yet: as connected, as the bar's status says nothing until a disconnect.
	const state = connection ?? "connected";
	const popup = usePopup();
	const said =
		state === "connected" ? t("connected") : state === "connecting" ? chrome("connecting") : chrome("offline");
	const me = useMe();
	const name = me?.kind === "person" ? me.name : undefined;
	const modalHref = useModalRouteHref();
	const root = useSharedRoot();
	return (
		<li>
			<Popover.Root popup={popup}>
				<Tip
					disabled={popup.open}
					label={said}
					side={side}
					trigger={
						<Popover.Trigger
							render={
								<button
									aria-label={t("piStatus", said)}
									className={styles.tile}
									data-amp-status={state}
									type="button"
								/>
							}
						/>
					}
				>
					<span aria-hidden="true" className={styles.statusDot} />
				</Tip>
				<Popover.Portal>
					<Popover.Positioner align="end" side={side} sideOffset={8}>
						<Popover.Popup aria-label={t("piStatus", said)} className={styles.card} data-amp-status-card="">
							<div className={styles.cardLabel}>
								{root === undefined ? t("thisPi") : <DeviceName fallback={t("thisPi")} root={root} />}
							</div>
							<div className={styles.cardItem}>
								<span className={styles.cardCheck}>
									<CheckIcon />
								</span>
								<span aria-hidden="true" className={styles.cardDot} data-amp-status={state} />
								<span>{said}</span>
							</div>
							{name === undefined ? null : (
								<>
									<hr className={styles.cardSeparator} />
									<a
										aria-label={chrome("account", name)}
										className={`${styles.cardItem} ${styles.cardLink}`}
										data-amp-account=""
										href={modalHref(MeModalRoute)}
										onClick={() => popup.onOpenChange(false)}
									>
										<span className={styles.cardCheck} />
										<PersonInitial name={name} size="small" />
										<span>{name}</span>
									</a>
								</>
							)}
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
			{/* Said as the connection is lost or comes back, as the bar's status said it. */}
			<output aria-live="polite" className={shared.srOnly}>
				{connection === undefined || connection === "connected" ? "" : said}
			</output>
		</li>
	);
}

/** This device's name, as the machines list it from `root`; `fallback` while it isn't known. */
function DeviceName({ root, fallback }: { readonly root: WorkspaceId; readonly fallback: string }) {
	const devices = useThings(root, { kind: ThisDevice });
	return <>{(devices.kind === "ready" ? devices.rows[0]?.name : undefined) ?? fallback}</>;
}
