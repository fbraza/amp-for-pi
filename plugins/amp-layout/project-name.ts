// A project's name as the list shows it: its folder's last part, as Amp names a directory.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { folderName } from "./places.ts";

/**
 * A project's name: its folder's last part where the place has session defaults of its own with a folder (a
 * project's); else its name (a place inheriting another's folder keeps its own).
 */
export function useProjectName(project: WorkspaceId, model: RailModel): string {
	const defaults = useNearestDefaults(project);
	const name = model.source.useName(project);
	const own = defaults.kind === "ready" && defaults.home === project ? defaults.defaults?.location : undefined;
	const folder = own?.kind === "folder" ? folderName(own.location.folder) : undefined;
	return folder ?? (name.kind === "ready" ? name.value : "");
}
