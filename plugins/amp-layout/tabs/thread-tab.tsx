// The thread's tab as Amp draws it, first in the strip: the icon of the machine the session works on (as its row in the
// Threads list, `MachineIcon`), the session's name (its title fading out at the tab's end) and a ⋯ of the session's
// actions. The session is the one the address shows (`useRoute`: a session's page), read for its name; elsewhere the
// tab keeps the pane's own title and icon. The ⋯ lists the session's commands the session view handles where the tab
// is (`commandsAt` from its trigger, read as it is pressed, before the menu's own scope opens over the page): Rename,
// Move, Change location, then apart Archive and Delete… (`entries.ts`), each run as Cmd+K runs it (`runCommand`: a
// command answering a page opens it in Cmd+K), so the session's actions stay Pi's own.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Menu, useMessages, useMessageText, useRegistry, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { CommandMenu, Commands, type HandledCommand, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import type { ReactNode } from "react";
import { useSharedRoot } from "../rail/shared-rail.ts";
import { handledRun, useCommandsAtPress } from "../shared/commands-at.ts";
import { EllipsisIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/tabs.module.css";
import { useLocation } from "../threads/location.ts";
import { MachineIcon, useMachineNames } from "../threads/machines.tsx";
import { THREAD_COMMANDS, THREAD_END_COMMANDS } from "./entries.ts";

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

/** The thread tab's lead: the session's machine's icon, once known. */
export function ThreadLead({ session }: { readonly session: WorkspaceId }) {
	const root = useSharedRoot();
	const machines = useMachineNames(root ?? session);
	const machine = useLocation(session)?.machine;
	if (machine === undefined) return null;
	return <MachineIcon decorative machine={machine} machines={machines} />;
}

/** The thread tab's ⋯: the session's actions (see the file's head). */
export function ThreadMenu() {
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
						<ThreadItems handled={handled} />
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/** The ⋯'s items from the commands `handled` where it was pressed: built only while it is open. */
function ThreadItems({ handled }: { readonly handled: readonly HandledCommand[] }) {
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
	const items = itemsOf(THREAD_COMMANDS);
	const end = itemsOf(THREAD_END_COMMANDS);
	return (
		<>
			{items}
			{items.length > 0 && end.length > 0 ? <Menu.Separator /> : null}
			{end}
		</>
	);
}
