// A project's start folder and its name as the layout shows them: the project's own name (a project is a workspace,
// not its folder), its start folder a secondary fact beside it (`projectFolderAside`).
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import type { Location } from "../shared/at.ts";

/**
 * A project's start folder: the folder of the project's own session defaults; none for a project inheriting another's
 * folder, or with none, or while its defaults load.
 */
export function useProjectFolder(project: WorkspaceId): Location | undefined {
	const defaults = useNearestDefaults(project);
	const own = defaults.kind === "ready" && defaults.home === project ? defaults.defaults?.location : undefined;
	return own?.kind === "folder" ? own.location : undefined;
}

/** A project's name: its own (empty while it loads). */
export function useProjectName(project: WorkspaceId, model: RailModel): string {
	const name = model.source.useName(project);
	return name.kind === "ready" ? name.value : "";
}
