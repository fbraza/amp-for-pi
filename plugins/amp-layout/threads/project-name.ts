// A project's folder and its name as the list shows it: the folder's last part, as Amp names a directory.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import type { Location } from "../shared/at.ts";
import { folderName } from "../shared/folder-name.ts";

/**
 * A project's folder: the folder of the place's own session defaults (a project's); none for a place inheriting
 * another's folder, or with none, or while its defaults load.
 */
export function useProjectFolder(project: WorkspaceId): Location | undefined {
	const defaults = useNearestDefaults(project);
	const own = defaults.kind === "ready" && defaults.home === project ? defaults.defaults?.location : undefined;
	return own?.kind === "folder" ? own.location : undefined;
}

/** A project's name: its folder's last part (`useProjectFolder`); else its name (a place inheriting keeps its own). */
export function useProjectName(project: WorkspaceId, model: RailModel): string {
	const folder = useProjectFolder(project);
	const name = model.source.useName(project);
	return (folder === undefined ? undefined : folderName(folder.folder)) ?? (name.kind === "ready" ? name.value : "");
}
