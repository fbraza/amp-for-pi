// The thread's tab as Amp draws it, first in the strip: the icon of the machine the session works on, pulsing while the
// session works (its row's lead in the Threads list, `RowLead`), the session's name (its title fading out at the tab's
// end) and a ⋯ of the session's actions. The session is the one the address shows (`useRoute`: a session's page), read
// for its name; its row in the Threads list's own selections (`useSessionRow`: the same holds, nothing fetched again)
// tells whether it works and how it is filed. Elsewhere the tab keeps the pane's own title and icon. The ⋯ lists the
// session's commands the session view handles where the tab is (`useCommandsAtPress`): Rename, Move, Change location;
// then the sidebar row menu's own filing actions that apply (`threads/actions.ts`, its words: Wake or Unsettle,
// Snooze…, Settle, Pin or Unpin); apart, Archive and Delete… (`entries.ts`). Each runs as Cmd+K runs a pick
// (`runCommand`: a page answered opens in Cmd+K, a failure shows there), so the session's actions stay Pi's own.
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Menu, useLinks, useMessages, useMessageText, useRegistry, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { CommandMenu, Commands, type HandledCommand, runCommand, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, useMemo } from "react";
import { useSharedRoot } from "../rail/shared-rail.ts";
import { handledRun, useCommandsAtPress } from "../shared/commands-at.ts";
import { EllipsisIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/tabs.module.css";
import { actionsFor } from "../threads/actions.ts";
import { useLocation } from "../threads/location.ts";
import { RowLead, useMachineNames } from "../threads/machines.tsx";
import { railRowOf } from "../threads/rail-rows.ts";
import { useSessionRow } from "../threads/session-lists.ts";
import { THREAD_COMMANDS, THREAD_END_COMMANDS, THREAD_FILING } from "./entries.ts";

/** What the session's tab reads of its workspace. */
const INFO = ["info"] as const;

/** The session the address shows, with its name; none while it loads or where the address shows no session. */
export type ShownSession = { readonly session: WorkspaceId; readonly name: string };

/** The session the page shows (see the file's head). */
export function useShownSession(): ShownSession | undefined {
	const route = useRoute();
	const target = route.kind === "target" || route.kind === "at" ? route.target : undefined;
	const id = target?.kind === "workspace" ? target.workspace : undefined;
	const held = useWorkspace(id, INFO);
	if (id === undefined || held.kind !== "ready") return undefined;
	const { info } = held.held.data;
	return info.present && info.kind === SessionWorkspace.name ? { session: id, name: info.name } : undefined;
}

/** The session's row in the Threads list's selections at the rail's root (none without a rail, or not listed). */
function useThreadRow(session: WorkspaceId) {
	return useSessionRow(useSharedRoot() ?? session, session);
}

/** The thread tab's lead: the session's machine's icon once known, pulsing while the session works. */
export function ThreadLead({ session }: { readonly session: WorkspaceId }) {
	const machines = useMachineNames(useSharedRoot() ?? session);
	const machine = useLocation(session)?.machine;
	const working = useThreadRow(session)?.attention === "working";
	if (machine === undefined) return null;
	return <RowLead decorative machine={machine} machines={machines} working={working} />;
}

/** The thread tab's ⋯: the session's actions (see the file's head). */
export function ThreadMenu({ session }: { readonly session: WorkspaceId | undefined }) {
	const { t } = useMessages(messages);
	const { trigger, handled, take } = useCommandsAtPress<HTMLButtonElement>();
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<button
						aria-label={t("threadActions")}
						className={styles.more}
						data-amp-thread-menu=""
						onKeyDown={take}
						onPointerDown={take}
						ref={trigger}
						type="button"
					/>
				}
			>
				<EllipsisIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="start" sideOffset={4}>
					<Menu.Popup className={styles.menu} data-amp-thread-menu-popup="">
						<ThreadItems handled={handled} session={session} />
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/** The ⋯'s items from the commands `handled` where it was pressed: built only while it is open. */
function ThreadItems({
	handled,
	session,
}: {
	readonly handled: readonly HandledCommand[];
	readonly session: WorkspaceId | undefined;
}) {
	const declared = useRegistry(Commands);
	const menu = useRegistry(CommandMenu);
	const text = useMessageText();
	const itemsOf = (ids: readonly string[]): ReactNode[] =>
		ids.flatMap((id) => {
			const run = handledRun(handled, id, menu);
			const command = declared?.get(id)?.value;
			if (run === undefined || command === undefined) return [];
			const Icon = command.icon;
			return [
				<Menu.Item
					data-amp-thread-item={id}
					icon={Icon === undefined ? undefined : <Icon />}
					key={id}
					onClick={run}
				>
					{text(command.title)}
				</Menu.Item>,
			];
		});
	const items = [
		...itemsOf(THREAD_COMMANDS),
		...(session === undefined ? [] : [<FilingItems key="filing" session={session} />]),
	];
	const end = itemsOf(THREAD_END_COMMANDS);
	return (
		<>
			{items}
			{items.length > 0 && end.length > 0 ? <Menu.Separator /> : null}
			{end}
		</>
	);
}

/** The sidebar row menu's filing actions that apply to `session`'s row, in the ⋯'s order (`THREAD_FILING`). */
function FilingItems({ session }: { readonly session: WorkspaceId }) {
	const listed = useThreadRow(session);
	const menu = useRegistry(CommandMenu);
	const links = useLinks();
	const text = useMessageText();
	const row = useMemo(() => (listed === undefined ? undefined : railRowOf(listed)), [listed]);
	if (row === undefined) return null;
	return actionsFor(row, THREAD_FILING).map((action) => {
		const Icon = action.icon;
		const title = text(action.title);
		return (
			<Menu.Item
				data-amp-thread-item={action.id}
				icon={Icon === undefined ? undefined : <Icon />}
				key={action.id}
				// Named by its words: no command declares it, and a failure's notice says them.
				onClick={() => runCommand(title, () => action.run(row, BACKGROUND_CONTEXT, links), menu)}
			>
				{title}
			</Menu.Item>
		);
	});
}
