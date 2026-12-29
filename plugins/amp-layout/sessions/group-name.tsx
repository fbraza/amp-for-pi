// A group's name, one spelling wherever the layout names where sessions work (a group's header and its new session, the
// palette's session rows, the hover card's project): a project by its own name (`useProjectName`), never its folder's;
// a folder by its last part (the path for a root; after the folder it is in where another group on its machine is
// named alike: `namesakes`), then " · " and its machine's name where that isn't this device ("agents · SteamDeck"); a
// machine by its name ("Another machine" while unknown); No project. A group's header draws it with its aside, a
// project's start folder a step fainter and smaller (`GroupTitle`).
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { messages } from "../shared/messages.ts";
import styles from "../styles/session-list.module.css";
import { folderTitle, type SessionGroupKey } from "./group-keys.ts";
import { type Machines, useMachineName } from "./machines.tsx";
import { useProjectName } from "./project-name.ts";

/**
 * `groupKey`'s name (see the file's head); a project's is empty while unknown. `namesake`: a folder another group on its
 * machine is named alike.
 */
export function useGroupName(
	groupKey: SessionGroupKey,
	model: RailModel,
	machines: Machines,
	namesake = false,
): string {
	const { t } = useMessages(messages);
	// Each hook asked whatever the key, as hooks are: a project's name of the root, a machine's of none, unread.
	const project = useProjectName(groupKey.kind === "project" ? groupKey.project : model.root, model);
	const machine = useMachineName(groupKey.kind === "machine" ? groupKey.machine : "", machines);
	switch (groupKey.kind) {
		case "project":
			return project;
		case "folder": {
			const title = folderTitle(groupKey.folder, namesake);
			// Elsewhere than this device, once both are known: the machine's own name, never "Another machine".
			const elsewhere = machines.ready && !machines.here.has(groupKey.machine);
			const name = elsewhere ? machines.names.get(groupKey.machine) : undefined;
			return name === undefined || name === "" ? title : `${title} · ${name}`;
		}
		case "machine":
			return machine;
		case "none":
			return t("noProject");
	}
}

/** `groupKey`'s name as text. */
export function GroupName({
	groupKey,
	model,
	machines,
}: {
	readonly groupKey: SessionGroupKey;
	readonly model: RailModel;
	readonly machines: Machines;
}) {
	return <>{useGroupName(groupKey, model, machines)}</>;
}

/** A group header's words: its name (`id` names the group), then its aside, fainter and smaller, where it has one. */
export function GroupTitle({
	name,
	aside,
	id,
}: {
	readonly name: string;
	readonly aside: string | undefined;
	readonly id?: string;
}) {
	return (
		<>
			<span className={styles.groupName} id={id}>
				{name}
			</span>
			{aside === undefined ? null : (
				<span className={styles.groupAside} data-amp-project-folder="">
					{aside}
				</span>
			)}
		</>
	);
}
