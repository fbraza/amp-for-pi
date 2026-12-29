// A group's icon on its header, by its key (`SessionGroupKey`): a project's group the project's `box` (`ProjectIcon`,
// never a folder's, so a project and a folder never look alike); a folder's group the folder, Lucide's `folder-git`
// where that folder is a git repository (`../shared/repository.ts`, asked from the sidebar's root, where its sessions
// are: `folderOfGroup`); a remote machine its machine's icon; No project the folder dashed.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ReactNode } from "react";
import type { FolderAt } from "../shared/at.ts";
import { FolderIcon, GitFolderIcon, NoProjectIcon, ProjectIcon } from "../shared/icons.tsx";
import { useIsRepository } from "../shared/repository.ts";
import styles from "../styles/session-list.module.css";
import { folderOfGroup, type GroupMark, type SessionGroupKey } from "./group-keys.ts";
import { MachineIcon, type Machines } from "./machines.tsx";

export function GroupIcon({
	groupKey,
	root,
	machines,
}: {
	readonly groupKey: SessionGroupKey;
	readonly root: WorkspaceId;
	readonly machines: Machines;
}) {
	switch (groupKey.kind) {
		case "project":
			return (
				<Mark mark="project">
					<ProjectIcon />
				</Mark>
			);
		case "folder":
			return <FolderMark at={folderOfGroup(groupKey, root)} />;
		case "machine":
			return (
				<Mark mark="machine">
					<MachineIcon decorative machine={groupKey.machine} machines={machines} />
				</Mark>
			);
		case "none":
			return (
				<Mark mark="none">
					<NoProjectIcon />
				</Mark>
			);
	}
}

/** A folder's icon, `folder-git` once its folder is known to be a repository. */
function FolderMark({ at }: { readonly at: FolderAt | undefined }) {
	const mark = useIsRepository(at) ? "repository" : "folder";
	return <Mark mark={mark}>{mark === "repository" ? <GitFolderIcon /> : <FolderIcon />}</Mark>;
}

/** The icon's box, named by what it draws (`data-amp-group-icon`). */
function Mark({ mark, children }: { readonly mark: GroupMark; readonly children: ReactNode }) {
	return (
		<span aria-hidden="true" className={styles.groupIcon} data-amp-group-icon={mark}>
			{children}
		</span>
	);
}
