// A place's icon on its group's header, as Amp's: a project's or a folder's group the folder, Lucide's `folder-git`
// where that folder is a git repository (`../shared/repository.ts`), a remote machine its machine's icon, No Project
// the folder dashed. A project's folder is its own session defaults' (`useProjectFolder`), asked from the project; a
// folder group's from the rail's root, where its sessions are (`folderOfPlace`).
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ReactNode } from "react";
import type { FolderAt } from "../shared/at.ts";
import { FolderIcon, GitFolderIcon, NoProjectIcon } from "../shared/icons.tsx";
import { useIsRepository } from "../shared/repository.ts";
import styles from "../styles/threads.module.css";
import { folderOfPlace, type Place, type PlaceMark, placeMark } from "./places.ts";
import { useProjectFolder } from "./project-name.ts";
import { MachineIcon, type Machines } from "./session-row.tsx";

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
			return <ProjectIcon place={place} root={root} />;
		case "folder":
			return <FolderMark at={folderOfPlace(place, root, undefined)} place={place} />;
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

/** A project's folder, read before it is asked about. */
function ProjectIcon({ place, root }: { readonly place: Place & { kind: "project" }; readonly root: WorkspaceId }) {
	return <FolderMark at={folderOfPlace(place, root, useProjectFolder(place.project))} place={place} />;
}

/** A folder's icon, `folder-git` once its folder is known to be a repository. */
function FolderMark({ place, at }: { readonly place: Place; readonly at: FolderAt | undefined }) {
	const mark = placeMark(place, useIsRepository(at));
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
