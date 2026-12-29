// The session's tab as Amp draws it, first in the strip: the icon of the machine the session works on, pulsing while
// the session works (its row's lead in the session list, `RowLead`), the session's name (its title fading out at the
// tab's end) and a ⋯ of the session's actions. The session is the one the address shows (`useRoute`); its name comes
// from its row in the session list's own selections as soon as they hold it (`useSessionRow`: the same holds, nothing
// fetched again), else from the session itself once read, the tab's title empty meanwhile rather than Pi's "Chat"; an
// address showing no session (its kind read otherwise) keeps the pane's own title and icon. The row also tells whether
// the session works and how it is filed: a session the loaded lists don't hold (opened from a link, or past their first
// page) has no pulse and no filing actions until they do. Pi reads a session's attention and marks only through a
// Selection (by kind, depth and conditions, never by id), so there is no row to read for one session alone.
//
// The ⋯ (`CommandsMenu`, reading at the card: the view shown's scope and the session view's above it, so the
// transcript's own commands are found while it shows) lists the session's commands: Rename, Move, Change location (the
// composer's, so only while the session's tab shows); then the sidebar row menu's actions that apply
// (`sessions/actions.ts`, its words: Copy ID, Wake, Snooze…, Pin or Unpin); apart, Archive and Delete…
// (`entries.ts`), each with Amp's Lucide icon. Each runs as Cmd+K runs a pick (`runCommand`: a page answered opens in
// Cmd+K, a failure shows there), so the session's actions stay Pi's own.
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Menu, useLinks, useMessages, useMessageText, useRegistry, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { CommandMenu, Commands, type HandledCommand, runCommand, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ComponentType, type RefObject, useLayoutEffect, useMemo } from "react";
import { useSharedRoot } from "../rail/shared-rail.ts";
import { actionsFor } from "../sessions/actions.ts";
import { useLocation } from "../sessions/location.ts";
import { RowLead, useMachineNames } from "../sessions/machines.tsx";
import { railRowOf } from "../sessions/rail-rows.ts";
import { useSessionRow } from "../sessions/session-lists.ts";
import { CommandsMenu } from "../shared/commands-menu.tsx";
import { handledRun } from "../shared/handled-run.ts";
import { EllipsisIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/tabs.module.css";
import tool from "../styles/tool.module.css";
import { SESSION_TAB_COMMANDS, SESSION_TAB_END_COMMANDS, SESSION_TAB_FILING, SESSION_TAB_ICONS } from "./entries.ts";

/** What the session's tab reads of its workspace. */
const INFO = ["info"] as const;

/** The session the address shows, with its name once known (`undefined` meanwhile). */
export type ShownSession = { readonly session: WorkspaceId; readonly name: string | undefined };

/** The workspace the address shows, where it shows one. */
export function useShownWorkspace(): WorkspaceId | undefined {
	const route = useRoute();
	const target = route.kind === "target" || route.kind === "at" ? route.target : undefined;
	return target?.kind === "workspace" ? target.workspace : undefined;
}

/** The session the page shows (see the file's head); none where the address shows no session. */
export function useShownSession(): ShownSession | undefined {
	const id = useShownWorkspace();
	const held = useWorkspace(id, INFO);
	if (id === undefined) return undefined;
	if (held.kind !== "ready") return held.kind === "loading" ? { session: id, name: undefined } : undefined;
	const { info } = held.held.data;
	return info.present && info.kind === SessionWorkspace.name ? { session: id, name: info.name } : undefined;
}

/** The session's row in the session list's selections at the sidebar's root (none without a sidebar, or not listed). */
function useTabSessionRow(session: WorkspaceId) {
	return useSessionRow(useSharedRoot() ?? session, session);
}

/**
 * The session tab's name, told to `onName`: the session's own once read, else its row's while the lists hold it; empty
 * meanwhile. The strip titles the session's tab with it, so its tab and Go to tab… say the same.
 */
export function SessionTabName({
	shown,
	onName,
}: {
	readonly shown: ShownSession;
	readonly onName: (name: string) => void;
}) {
	const listed = useTabSessionRow(shown.session);
	const name = shown.name ?? listed?.name ?? "";
	useLayoutEffect(() => onName(name), [name, onName]);
	return null;
}

/** The session tab's lead: the session's machine's icon once known, pulsing while the session works. */
export function SessionTabLead({ session }: { readonly session: WorkspaceId }) {
	const machines = useMachineNames(useSharedRoot() ?? session);
	const machine = useLocation(session)?.machine;
	const working = useTabSessionRow(session)?.attention === "working";
	if (machine === undefined) return null;
	return <RowLead decorative machine={machine} machines={machines} working={working} />;
}

/** The session tab's ⋯: the session's actions (see the file's head), read at `card`. */
export function SessionTabMenu({
	session,
	card,
}: {
	readonly session: WorkspaceId | undefined;
	readonly card: RefObject<HTMLElement | null>;
}) {
	const { t } = useMessages(messages);
	return (
		<CommandsMenu
			at={card}
			className={`${tool.tool} ${styles.more}`}
			data={{ "data-amp-session-menu": "" }}
			icon={<EllipsisIcon />}
			label={t("sessionActions")}
			popupClassName={styles.menu}
			popupData={{ "data-amp-session-menu-popup": "" }}
		>
			{(handled) => <SessionTabItems handled={handled} session={session} />}
		</CommandsMenu>
	);
}

/** The ⋯'s items from the commands `handled` where it opened: built only while it is open. */
function SessionTabItems({
	handled,
	session,
}: {
	readonly handled: readonly HandledCommand[];
	readonly session: WorkspaceId | undefined;
}) {
	const declared = useRegistry(Commands);
	const menu = useRegistry(CommandMenu);
	const text = useMessageText();
	const itemsOf = (ids: readonly string[]) =>
		ids.flatMap((id) => {
			const run = handledRun(handled, id, menu);
			const command = declared?.get(id)?.value;
			if (run === undefined || command === undefined) return [];
			return [<SessionTabItem icon={command.icon} id={id} key={id} run={run} title={text(command.title)} />];
		});
	const items = [
		...itemsOf(SESSION_TAB_COMMANDS),
		...(session === undefined ? [] : [<FilingItems key="filing" session={session} />]),
	];
	const end = itemsOf(SESSION_TAB_END_COMMANDS);
	return (
		<>
			{items}
			{items.length > 0 && end.length > 0 ? <Menu.Separator /> : null}
			{end}
		</>
	);
}

/** The sidebar row menu's actions that apply to `session`'s row, in the ⋯'s order (`SESSION_TAB_FILING`). */
function FilingItems({ session }: { readonly session: WorkspaceId }) {
	const listed = useTabSessionRow(session);
	const menu = useRegistry(CommandMenu);
	const links = useLinks();
	const text = useMessageText();
	const row = useMemo(() => (listed === undefined ? undefined : railRowOf(listed)), [listed]);
	if (row === undefined) return null;
	return actionsFor(row, SESSION_TAB_FILING).map((action) => {
		const title = text(action.title);
		return (
			<SessionTabItem
				icon={action.icon}
				id={action.id}
				key={action.id}
				// Named by its words: no command declares it, and a failure's notice says them.
				run={() => runCommand(title, () => action.run(row, BACKGROUND_CONTEXT, links), menu)}
				title={title}
			/>
		);
	});
}

/** One item of the ⋯: Amp's icon for it where `entries.ts` has one, else its own; its words; its run. */
function SessionTabItem({
	id,
	icon,
	title,
	run,
}: {
	readonly id: string;
	readonly icon: ComponentType | undefined;
	readonly title: string;
	readonly run: () => void;
}) {
	const Icon = SESSION_TAB_ICONS.get(id) ?? icon;
	return (
		<Menu.Item data-amp-session-item={id} icon={Icon === undefined ? undefined : <Icon />} onClick={run}>
			{title}
		</Menu.Item>
	);
}
