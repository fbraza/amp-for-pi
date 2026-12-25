// Amp's strip of tabs (its `data-pane-tab-strip`): every view of the session in one row, the thread's tab first, then
// the "+". It is drawn where Pi's pane grid draws a group's band and with the band's and the tabs' attributes
// (`data-pane-tabs`, `data-top-band`, `data-focused`; `data-pane-tab`, `data-active`, `data-pane-pending`,
// `data-pane-close`, `data-pane-unseen`, `data-pane-group-end`), so the frame's rules (`styles/layout.css`: the tab in
// use joined to the card, the fold's placement), the Amp look's and the fold's motion find it as they found Pi's.
// Elanor's tabs give it the tab list's keys. A tab is its icon and its title (fading out at its end where cut, Amp's
// `data-overflowing` mask), its dot while new to the person, and its × where it closes: on the tab in use, and under
// the pointer; a middle click closes it too. A pending tab's title is in italics until a double-click keeps it. The
// thread's tab (the one that never closes) has the session's name and machine and a ⋯ (`thread-tab.tsx`).
import { Tabs } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { PaneTabActions } from "@earendil-works/pi-roam/v1/web/layout";
import { type ComponentType, type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { XIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import shared from "../styles/shared.module.css";
import styles from "../styles/tabs.module.css";
import tool from "../styles/tool.module.css";
import type { StripTab } from "./strip.ts";
import { type ShownSession, ThreadLead, ThreadMenu, useThreadName } from "./thread-tab.tsx";

/** What a tab's presses do, as Pi's layout models a band's: show, close, keep (the strip drags nothing). */
export type StripActions = Omit<PaneTabActions, "drag">;

/** The strip (see the file's head): `band` its element, `top` whether it may go up into the window's top row. */
export function TabStrip({
	band,
	card,
	top,
	tabs,
	actions,
	session,
	end,
}: {
	readonly band: RefObject<HTMLDivElement | null>;
	/** The card under the strip, where the thread tab's ⋯ reads the commands it offers. */
	readonly card: RefObject<HTMLElement | null>;
	readonly top: boolean;
	readonly tabs: readonly StripTab[];
	readonly actions: StripActions;
	/** The session the page shows: its name and machine on the thread's tab. */
	readonly session: ShownSession | undefined;
	/** After the tabs: the "+". */
	readonly end: ReactNode;
}) {
	const { t } = useMessages(messages);
	const active = tabs.find((tab) => tab.active)?.pane ?? null;
	return (
		<div className={styles.band} data-focused="" data-pane-tabs="" data-top-band={top ? "" : undefined} ref={band}>
			<Tabs.Root className={styles.tabs} value={active}>
				<Tabs.List aria-label={t("tabs")} className={styles.list}>
					{tabs.map((tab, index) => (
						<StripTabView
							actions={actions}
							card={card}
							first={index === 0}
							key={tab.pane}
							session={tab.closable ? undefined : session}
							tab={tab}
						/>
					))}
				</Tabs.List>
			</Tabs.Root>
			{end === null || end === undefined ? null : (
				<span className={styles.end} data-pane-group-end="">
					{end}
				</span>
			)}
		</div>
	);
}

/** One tab: the thread's where it never closes (`session` its session, once known), a view's else. */
function StripTabView({
	tab,
	first,
	session,
	card,
	actions,
}: {
	readonly tab: StripTab;
	readonly first: boolean;
	readonly session: ShownSession | undefined;
	readonly card: RefObject<HTMLElement | null>;
	readonly actions: StripActions;
}) {
	const { t } = useMessages(messages);
	const { pane } = tab;
	const thread = !tab.closable;
	return (
		<span
			className={styles.tab}
			data-active={tab.active ? "" : undefined}
			data-amp-tab={thread ? "thread" : "view"}
			data-first={first ? "" : undefined}
			data-pane-pending={tab.pending ? "" : undefined}
			data-pane-tab={pane}
		>
			{/* A press, not the list's value change: a press on the tab in use still makes it the focus. */}
			<Tabs.Tab
				className={styles.tabButton}
				onAuxClick={(event) => {
					if (event.button === MIDDLE && tab.closable) actions.close([pane]);
				}}
				onClick={() => actions.show(pane)}
				onDoubleClick={() => {
					if (tab.pending) actions.keep(pane);
				}}
				onMouseDown={(event) => {
					// A middle press scrolls the page in some browsers: it closes the tab instead.
					if (event.button === MIDDLE && tab.closable) event.preventDefault();
				}}
				value={pane}
			>
				{thread && session !== undefined ? (
					<>
						<span aria-hidden="true" className={styles.icon}>
							<ThreadLead session={session.session} />
						</span>
						<ThreadTitle shown={session} />
					</>
				) : (
					<>
						<TabIcon icon={tab.icon} />
						<FadingTitle text={tab.title} />
					</>
				)}
				{tab.unseen ? <span className={shared.srOnly}>{`, ${t("unseenTab")}`}</span> : null}
			</Tabs.Tab>
			{thread ? <ThreadMenu card={card} session={session?.session} /> : null}
			{tab.closable || tab.unseen ? (
				<span className={styles.trail}>
					{tab.unseen ? <span aria-hidden="true" className={styles.unseen} data-pane-unseen={pane} /> : null}
					{tab.closable ? (
						<button
							aria-label={t("closeTabNamed", tab.title)}
							className={`${tool.tool} ${styles.close}`}
							data-pane-close={pane}
							onClick={() => actions.close([pane])}
							type="button"
						>
							<XIcon />
						</button>
					) : null}
				</span>
			) : null}
			{/* The tab in use's feet: its corners turn out into the card's top edge (`layout.css`). */}
			{tab.active ? <span aria-hidden="true" className={styles.feet} data-amp-tab-feet="" /> : null}
		</span>
	);
}

/** A tab's icon, if its pane has one; decorative: the title names the tab. */
function TabIcon({ icon: Icon }: { readonly icon: ComponentType | undefined }) {
	if (Icon === undefined) return null;
	return (
		<span aria-hidden="true" className={styles.icon}>
			<Icon />
		</span>
	);
}

/** The thread tab's title: the session's name once known (`useThreadName`). */
function ThreadTitle({ shown }: { readonly shown: ShownSession }) {
	return <FadingTitle text={useThreadName(shown)} />;
}

/** A title that fades out at its end where it is cut (`data-overflowing`), as Amp's tabs' titles. */
function FadingTitle({ text }: { readonly text: string }) {
	const title = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const element = title.current;
		if (element === null) return;
		// Read again for a new title (one cut at the tab's widest changes no size); an empty one never overflows.
		const mark = () =>
			element.toggleAttribute("data-overflowing", text !== "" && element.scrollWidth > element.clientWidth);
		const observer = new ResizeObserver(mark);
		observer.observe(element);
		mark();
		return () => observer.disconnect();
	}, [text]);
	return (
		<span className={styles.title} data-pane-title="" ref={title}>
			{text}
		</span>
	);
}

/** The middle mouse button. */
const MIDDLE = 1;
