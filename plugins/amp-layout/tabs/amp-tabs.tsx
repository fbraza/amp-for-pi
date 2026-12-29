// Amp's tabs in a session, in place of Pi's pane grid (`PaneLayout`, the layout plugin's token, replaced; only a
// session's area draws it, on a desktop): every view opens as a tab in one strip over the card (`tab-strip.tsx`), the
// session's first, then the others in the order they opened (`strip.ts`), and the view shown takes the card's whole
// width: no panes side by side. The host's tree, focus and moves stay the host's: a tab's press is its `onFocus` (a
// history step), × and a middle click its `onClose` (the host picks the next view), a pending tab kept its `onChange`
// (`keep`); the arrangement the grid would draw is kept as it is, and comes back when the layout is turned off.
//
// The strip and the card are drawn as Pi's grid draws one group, with its attributes (`data-pane-layout`,
// `data-title-row` on the root, `data-pane-group`, `data-pane-tabs`, `data-pane-header`, `data-pane-body`), so the
// frame's rules and the fold's motion (`styles/layout.css`, `rail/fold-motion.ts`) keep finding them; where the app
// asks to draw in the window's top row (`extendIntoTitleBar`), the strip goes up as Pi's top bands do (`top-band.ts`).
// Each view's content has a command scope of its own (`useKeyedCommandScopes`), on the view's own element, the shown
// one's also on the card and its header (a key pressed there, or with the card focused, starts in it, as in Pi's grid),
// the shown one the default, and says whether it shows (`PaneShown`); a view the host keeps mounted (`keepMounted`:
// Files, Changes, Terminals) stays in the card, hidden, while another shows, never moved (`Strip.mounted`), so its
// state lives on. The order the tabs opened in is kept per session (`order.ts`). The DOM's focus follows into the card
// when the shown view changes from inside it (or from nothing). The grid's commands it handles in the grid's place
// (`commands.ts`): Close pane, Previous and Next tab, Go to tab… (`go-to-tab.tsx`), and Select all in a view's
// selectable region; and Amp's Open Files, Open Changes and Open Terminal with their keys, over the session's tabs
// (`useSessionTabs`, the area's model): the "+" at the strip's end is Amp's menu over the same model (`add-menu.tsx`);
// outside a session's area, the host's own `groupEnd`.
import { useCommand, useNarrowViewport, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { useTitleRow } from "@earendil-works/pi-roam/v1/web/chrome";
import { type SessionTabs, useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import {
	CommandMenu,
	CommandScopeProvider,
	commandsAt,
	type ElementCommandScope,
	runCommand,
	useDefaultCommandScope,
	useKeyedCommandScopes,
} from "@earendil-works/pi-roam/v1/web/kit";
import { type PaneGroupId, type PaneId, type PaneLayoutProps, PaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, type RefObject, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import styles from "../styles/tabs.module.css";
import { AddTab } from "./add-menu.tsx";
import { ClosePane, NextTab, OpenChanges, OpenFiles, OpenTerminal, PreviousTab } from "./commands.ts";
import { type AmpTab, entryOf, NEW_TERMINAL, TERMINALS_PART } from "./entries.ts";
import { useGoToTab } from "./go-to-tab.tsx";
import { useTabOrder } from "./order.ts";
import { SelectAll } from "./select-all.tsx";
import { SessionTabName, useShownSession, useShownWorkspace } from "./session-tab.tsx";
import { ampTabOf, type StripTab, stepTab, stripOf } from "./strip.ts";
import { useTabNames } from "./tab-names.ts";
import { type StripActions, TabStrip } from "./tab-strip.tsx";
import { useTopBand } from "./top-band.ts";

/** The group id the strip's card carries (`data-pane-group`): one group, whatever the host's tree holds. */
const GROUP = "amp-tabs" as PaneGroupId;

/** Amp's tabs over the host's panes (see the file's head). */
export function AmpTabs(props: PaneLayoutProps) {
	const { panes, tree, focused, onFocus, onClose, onChange } = props;
	const id = useId();
	const narrow = useNarrowViewport();
	const layout = useRef<HTMLDivElement>(null);
	const root = useRef<HTMLDivElement>(null);
	const band = useRef<HTMLDivElement>(null);
	const minimum = useRef<HTMLDivElement>(null);
	const body = useRef<HTMLDivElement>(null);
	const header = useRef<HTMLDivElement>(null);
	const row = useTitleRow();
	const top = props.extendIntoTitleBar === true && !narrow && row !== null;
	useTopBand(root, band, minimum, top ? row : null);
	const names = useTabNames();
	const session = useShownSession();
	// The session tab's title where the page shows a session (`SessionTabName`, below), else the pane's own.
	const [sessionName, setSessionName] = useState("");
	// The order the strip drew its tabs in, kept per session: a tab keeps its place, a new one comes last.
	const [known, keepOrder] = useTabOrder(useShownWorkspace());
	const strip = useMemo(() => {
		const drawn = stripOf(tree, panes, focused, known);
		// Amp's icons and names for its own tabs (Files, Changes, Terminal), as its "+" menu has them; the session's name.
		const named = (tab: StripTab) => (tab.closable || session === undefined ? tab : { ...tab, title: sessionName });
		return { ...drawn, tabs: drawn.tabs.map((tab) => named(ampTabOf(tab, names))) };
	}, [tree, panes, focused, names, known, session, sessionName]);
	useLayoutEffect(() => keepOrder(strip.order), [strip.order, keepOrder]);
	const { shown, mounted } = strip;
	const byId = useMemo(() => new Map(panes.map((pane) => [pane.pane, pane])), [panes]);
	const shownPane = shown === undefined ? undefined : byId.get(shown);
	const scopeOf = useKeyedCommandScopes("pane", mounted);
	useDefaultCommandScope(shown === undefined ? undefined : scopeOf(shown));
	useFocusFollows(layout, body, shown);
	const hasHeader = shownPane?.header !== undefined;
	// The card and the header are the shown view's scope, as its own element is.
	useLayoutEffect(() => (shown === undefined ? undefined : scopeOf(shown).ref(body.current)), [shown, scopeOf]);
	useLayoutEffect(
		() => (shown === undefined || !hasHeader ? undefined : scopeOf(shown).ref(header.current)),
		[shown, hasHeader, scopeOf],
	);
	const actions = useMemo(
		(): StripActions => ({
			show: (pane) => onFocus(pane, { by: "tab" }),
			close: (closing) => onClose(closing),
			keep: (pane) => onChange({ kind: "keep", pane }),
		}),
		[onFocus, onClose, onChange],
	);
	const previous = stepTab(strip, -1);
	const next = stepTab(strip, 1);
	useCommand(ClosePane, shown !== undefined && shownPane?.closable === true ? () => onClose([shown]) : undefined);
	useCommand(PreviousTab, previous === undefined ? undefined : () => onFocus(previous, { by: "tab" }));
	useCommand(NextTab, next === undefined ? undefined : () => onFocus(next, { by: "tab" }));
	useGoToTab(strip.tabs, actions.show);
	const tabs = useSessionTabs();
	useTabCommands(tabs, layout, names.parts);
	return (
		<div className={styles.layout} data-amp-tabs="" data-form="split" data-pane-layout={id} ref={layout}>
			{session === undefined ? null : <SessionTabName onName={setSessionName} shown={session} />}
			<div className={styles.root} ref={root}>
				<div className={styles.group} data-pane-group={GROUP}>
					<TabStrip
						actions={actions}
						band={band}
						card={body}
						end={tabs === undefined ? props.groupEnd?.(GROUP) : <AddTab tabs={tabs} />}
						session={session}
						tabs={strip.tabs}
						top={top}
					/>
					{shown === undefined || shownPane?.header === undefined ? null : (
						<div className={styles.header} data-pane-header={shown} key={shown} ref={header}>
							<CommandScopeProvider scope={scopeOf(shown)}>{shownPane.header}</CommandScopeProvider>
						</div>
					)}
					<div
						className={styles.body}
						data-pane={shown}
						data-pane-body=""
						onPointerDown={(event) => {
							// A press in the view shown while the host focuses none of the strip's: the focus moves in place.
							if (event.button === 0 && shown !== undefined && focused !== shown)
								onFocus(shown, { by: "press" });
						}}
						ref={body}
						tabIndex={-1}
					>
						{mounted.map((pane) => (
							<View
								content={byId.get(pane)?.content}
								key={pane}
								pane={pane}
								scope={scopeOf(pane)}
								showing={pane === shown}
							/>
						))}
					</div>
				</div>
				{top ? <div aria-hidden="true" className={styles.bandMinimum} ref={minimum} /> : null}
			</div>
		</div>
	);
}

/**
 * One view's own element in the card: drawn while shown, kept hidden (`data-pane-kept`) while another shows; its
 * content in its own command scope, told whether it shows.
 */
function View({
	pane,
	showing,
	scope,
	content,
}: {
	readonly pane: PaneId;
	readonly showing: boolean;
	readonly scope: ElementCommandScope;
	readonly content: ReactNode;
}) {
	const element = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => scope.ref(element.current), [scope]);
	return (
		<div
			className={showing ? styles.content : styles.kept}
			data-pane-element=""
			data-pane-kept={showing ? undefined : pane}
			ref={element}
		>
			<CommandScopeProvider scope={scope}>
				<PaneShown value={showing}>{content}</PaneShown>
				<SelectAll view={element} />
			</CommandScopeProvider>
		</div>
	);
}

/**
 * Amp's Open Files, Open Changes and Open Terminal over the session's tabs (none outside a session's area): each opens
 * its side entry where it is registered (shown where it is open already), Terminal a new terminal once one is open
 * (Pi's New terminal, handled by the session view around `at`; where there is none, the open one shown).
 */
function useTabCommands(
	tabs: SessionTabs | undefined,
	at: RefObject<HTMLElement | null>,
	parts: readonly SessionPart[],
): void {
	const commandMenu = useRegistry(CommandMenu);
	const opener = (tab: AmpTab) => {
		const part = entryOf(tab)?.part;
		const registered = part !== undefined && parts.some((each) => each.slot === "side" && each.part === part);
		if (tabs === undefined || part === undefined || !registered) return undefined;
		return () => tabs.open({ kind: "part", part });
	};
	useCommand(OpenFiles, opener("files"));
	useCommand(OpenChanges, opener("changes"));
	const openTerminal = opener("terminal");
	const terminalOpen = tabs !== undefined && !tabs.entries.some((entry) => entry.part === TERMINALS_PART);
	useCommand(
		OpenTerminal,
		openTerminal === undefined
			? undefined
			: () => {
					const handled = terminalOpen
						? commandsAt(at.current).find((each) => each.command === NEW_TERMINAL)
						: undefined;
					if (handled === undefined) return openTerminal();
					runCommand(NEW_TERMINAL, () => handled.handler.run(undefined), commandMenu);
				},
	);
}

/**
 * Moves the DOM's focus into the card (`body`) once another view shows, where the focus was on nothing or inside the
 * card (the view left, now hidden or gone): a tab's press keeps it on the tab.
 */
function useFocusFollows(
	layout: RefObject<HTMLElement | null>,
	body: RefObject<HTMLElement | null>,
	shown: PaneId | undefined,
): void {
	const followed = useRef(shown);
	useLayoutEffect(() => {
		const card = body.current;
		if (shown === followed.current || card === null || layout.current === null) return;
		followed.current = shown;
		const at = document.activeElement;
		const nothing = at === null || at === document.body;
		if (nothing || (card.contains(at) && !isShownIn(card, at))) card.focus({ preventScroll: true });
	});
}

/** Whether `element`, in `card`, is inside the view shown (not in one kept hidden). */
function isShownIn(card: HTMLElement, element: Element): boolean {
	const kept = element.closest("[data-pane-kept]");
	return kept === null || !card.contains(kept);
}
