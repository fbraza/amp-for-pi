// A place's icon on its group's header: a project's group the project's `box` (`ProjectIcon`, never a folder's, so a
// project and a folder never look alike); a folder's group the folder, Lucide's `folder-git` where that folder is a git
// repository (`../shared/repository.ts`, asked from the rail's root, where its sessions are: `folderOfPlace`); a remote
// machine its machine's icon; No project the folder dashed.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ReactNode } from "react";
import type { FolderAt } from "../shared/at.ts";
import { FolderIcon, GitFolderIcon, NoProjectIcon, ProjectIcon } from "../shared/icons.tsx";
import { useIsRepository } from "../shared/repository.ts";
import styles from "../styles/threads.module.css";
import { MachineIcon, type Machines } from "./machines.tsx";
import { folderOfPlace, type Place, type PlaceMark } from "./places.ts";

export function PlaceIcon({
	place,
	root,
	machines,
}: {
	readonly place: Place;
	readonly root: WorkspaceId;
	readonly machines: Machines;
}) {
	switch (place.kind) {
		case "project":
			return (
				<Mark mark="project">
					<ProjectIcon />
				</Mark>
			);
		case "folder":
			return <FolderMark at={folderOfPlace(place, root)} />;
		case "machine":
			return (
				<Mark mark="machine">
					<MachineIcon decorative machine={place.machine} machines={machines} />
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

/** The icon's box, named by what it draws (`data-amp-place-icon`). */
function Mark({ mark, children }: { readonly mark: PlaceMark; readonly children: ReactNode }) {
	return (
		<span aria-hidden="true" className={styles.placeIcon} data-amp-place-icon={mark}>
			{children}
		</span>
	);
}
