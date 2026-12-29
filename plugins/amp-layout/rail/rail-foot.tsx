// The coding app's rail foot replaced by Amp's icon strip (`AmpRailFoot`), at the sidebar's start: Sessions, Activity
// (the person's usage, `activity/`) and Projects at the top, More (which things the sidebar lists) under them; at the
// bottom the Pi's status and the owner's Plugins status (in a sidebar, where the window has no bar: `rail-status.tsx`),
// Settings and the Pi mark (Home: what the Pi opens on). Sessions and Projects choose what the sidebar lists
// (`view.ts`); one of them is current while the main area shows a session, Activity while its page shows (a modal route
// over the page, `activity/route.ts`), Settings while it shows Pi's Settings. Pi's Inbox has no tile: Cmd+K's Open
// Inbox still opens it, and Sessions or Projects go back from it as from Settings. The icon strip also draws the
// sidebar's toggle, Elanor's trigger, which the layout sets at the top beside the strip (`layout.css`) in both states,
// as Amp's stays put, and has the sidebar fold and open in Amp's motion (`fold-motion.ts`).
import { Sidebar } from "@earendil-works/elanor-react";
import {
	CheckIcon,
	homePath,
	Menu,
	PiMark,
	useLinkHref,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { useTitleRowRegion } from "@earendil-works/pi-roam/v1/web/chrome";
import type { RailFootModel } from "@earendil-works/pi-roam/v1/web/coding";
import { closeModalRoute, openModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ComponentType, useRef, useState } from "react";
import { ActivityRoute, useActivityShown } from "../activity/route.ts";
import {
	ActivityIcon,
	EllipsisIcon,
	PanelLeftIcon,
	ProjectsIcon,
	SessionsIcon,
	SettingsIcon,
} from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import styles from "../styles/rail-foot.module.css";
import { useFoldMotion } from "./fold-motion.ts";
import { PluginsTile, StatusTile } from "./rail-status.tsx";
import { useStripMark } from "./shared-rail.ts";
import { Shown, type View } from "./view.ts";

type Things = RailFootModel["things"]["shown"];

/** The things the sidebar may list, in the order More offers them. */
const THINGS: readonly { readonly shown: Things; readonly label: "thingsNone" | "thingsContent" | "thingsAll" }[] = [
	{ shown: "none", label: "thingsNone" },
	{ shown: "content", label: "thingsContent" },
	{ shown: "all", label: "thingsAll" },
];

export function AmpRailFoot({ model }: { readonly model: RailFootModel }) {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const [view, setView] = usePageSlot(Shown);
	const toggle = useRef<HTMLButtonElement>(null);
	const strip = useRef<HTMLElement>(null);
	// Folded, the toggle stands over the main area, in the window's top row in a browser: its room there is a region of
	// the row, so the tabs that go up into the row keep out of it (the pane grid clears its top bands of the row's
	// regions); under a host's controls it takes the whole row, so the tabs stay on the toggle's row (`layout.css`).
	const [room, setRoom] = useState<HTMLSpanElement | null>(null);
	const { frame, settings, inbox, things } = model;
	const drawer = frame.kind === "drawer";
	const collapsed = frame.kind === "sidebar" && frame.collapsed;
	// The Activity page over the main area: it is the current tile, whatever shows under it.
	const activity = useActivityShown();
	// The main area shows Activity, the Inbox or Settings. In a phone's drawer the list shows above the icon strip
	// whatever the main area shows, and Activity's, the Inbox's and Settings' toggles close the drawer first: there a
	// pick only changes the list.
	const away = !drawer && (activity || inbox?.pressed === true || settings?.pressed === true);
	const side = drawer ? "top" : "inline-end";
	useTitleRowRegion(collapsed ? room : null);
	// In a sidebar the window's bar is none (`title-bar.tsx`): the icon strip shows its Plugins status, the Pi's and the
	// account.
	const sidebar = frame.kind === "sidebar";
	useStripMark(sidebar);
	useFoldMotion(strip, sidebar);
	// Sessions or Projects: what the sidebar lists, back from Activity, the Inbox or Settings, the sidebar open to show
	// it.
	const show = (next: View) => {
		setView(next);
		if (drawer) return;
		if (activity) closeModalRoute();
		else if (inbox?.pressed === true) inbox.toggle();
		else if (settings?.pressed === true) settings.toggle();
		if (collapsed) toggle.current?.click();
	};
	// Activity opens its page over the main area, or closes it while it shows (a phone's drawer closing first).
	const showActivity = () => {
		if (frame.kind === "drawer") frame.close();
		if (activity) closeModalRoute();
		else openModalRoute(ActivityRoute);
	};
	// Settings over which Activity shows: closing Activity shows them again.
	const showSettings = (toggleSettings: () => void) => {
		if (activity && settings?.pressed === true) closeModalRoute();
		else toggleSettings();
	};
	return (
		<nav aria-label={t("navigation")} className={styles.strip} data-amp-icon-strip={frame.kind} ref={strip}>
			<ul className={styles.tiles}>
				<Tile
					current={!away && view === "sessions"}
					icon={SessionsIcon}
					label={t("sessions")}
					onClick={() => show("sessions")}
					side={side}
				/>
				<Tile
					current={activity}
					data={{ "data-amp-activity-entry": "" }}
					icon={ActivityIcon}
					label={t("activity")}
					onClick={showActivity}
					side={side}
				/>
				<Tile
					current={!away && view === "tree"}
					icon={ProjectsIcon}
					label={t("tree")}
					onClick={() => show("tree")}
					side={side}
				/>
			</ul>
			<div className={styles.more}>
				<Menu.Root>
					<Menu.Trigger
						render={
							<button
								aria-label={t("moreNav")}
								className={styles.tile}
								data-amp-icon-strip-more=""
								type="button"
							/>
						}
					>
						<EllipsisIcon />
					</Menu.Trigger>
					<Menu.Portal>
						<Menu.Positioner align="start" side={side} sideOffset={6}>
							<Menu.Popup>
								<Menu.Group>
									<Menu.GroupLabel>{t("inSidebar")}</Menu.GroupLabel>
									{THINGS.map(({ shown, label }) => (
										<Menu.Item
											aria-current={shown === things.shown ? "true" : undefined}
											closeOnClick
											icon={shown === things.shown ? <CheckIcon /> : <span />}
											key={shown}
											onClick={() => things.show(shown)}
										>
											{t(label)}
										</Menu.Item>
									))}
								</Menu.Group>
							</Menu.Popup>
						</Menu.Positioner>
					</Menu.Portal>
				</Menu.Root>
			</div>
			<div className={styles.space} />
			<ul className={styles.tiles} data-amp-icon-strip-foot="">
				{sidebar ? <StatusTile side={side} /> : null}
				{sidebar ? <PluginsTile side={side} /> : null}
				{settings === undefined ? null : (
					<Tile
						current={settings.pressed && !activity}
						data={{ "data-coding-pi-settings": settings.pressed ? "on" : "off" }}
						icon={SettingsIcon}
						label={t("settings")}
						onClick={() => showSettings(settings.toggle)}
						side={side}
					/>
				)}
				<li>
					<Tip
						label={t("home")}
						side={side}
						trigger={
							// biome-ignore lint/a11y/useAnchorContent: the trigger renders the mark inside it; the label names it.
							<a
								aria-label={t("home")}
								className={styles.mark}
								data-coding-pi-mark=""
								href={href(homePath([]))}
							/>
						}
					>
						<PiMark size={16} />
					</Tip>
				</li>
			</ul>
			{collapsed ? <span aria-hidden="true" data-amp-toggle-room="" ref={setRoom} /> : null}
			{frame.kind === "sidebar" ? (
				<Sidebar.Trigger
					aria-expanded={!collapsed}
					aria-label={t(collapsed ? "showSidebar" : "hideSidebar")}
					// biome-ignore lint/a11y/useValidAriaValues: a disclosure announces aria-expanded, not Elanor's state
					aria-pressed={undefined}
					className={styles.toggle}
					data-amp-toggle=""
					data-coding-rail-collapse=""
					ref={toggle}
				>
					<PanelLeftIcon />
				</Sidebar.Trigger>
			) : null}
		</nav>
	);
}

/** One of the icon strip's tiles: a 44 px square, its icon 20 px, filled while current or under the pointer. */
function Tile({
	label,
	tip = label,
	icon: Icon,
	current,
	onClick,
	side,
	data,
}: {
	readonly label: string;
	readonly tip?: string;
	readonly icon: ComponentType;
	readonly current: boolean;
	readonly onClick: () => void;
	readonly side: "inline-end" | "top";
	readonly data?: Readonly<Record<`data-${string}`, string>>;
}) {
	return (
		<li>
			<Tip
				label={tip}
				side={side}
				trigger={
					<button
						aria-current={current ? "page" : undefined}
						aria-label={label}
						className={styles.tile}
						data-active={current ? "" : undefined}
						onClick={onClick}
						type="button"
						{...data}
					/>
				}
			>
				<span className={styles.glyph}>
					<Icon />
				</span>
			</Tip>
		</li>
	);
}
