// A place's name, one spelling wherever the layout names where sessions work (a group's header and its new thread, the
// palette's session rows, the thread card's project): a project by its own folder's last part, else its name
// (`useProjectName`); a folder by its last part (the path for a root); a machine by its name ("Another machine" while
// unknown); No Project.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { folderLabel } from "../shared/folder-name.ts";
import { messages } from "../shared/messages.ts";
import { type Machines, useMachineName } from "./machines.tsx";
import type { Place } from "./places.ts";
import { useProjectName } from "./project-name.ts";

/** `place`'s name (see the file's head); a project's is empty while unknown. */
export function usePlaceName(place: Place, model: RailModel, machines: Machines): string {
	const { t } = useMessages(messages);
	// Each hook asked whatever the place, as hooks are: a project's name of the root, a machine's of none, unread.
	const project = useProjectName(place.kind === "project" ? place.project : model.root, model);
	const machine = useMachineName(place.kind === "machine" ? place.machine : "", machines);
	switch (place.kind) {
		case "project":
			return project;
		case "folder":
			return folderLabel(place.folder);
		case "machine":
			return machine;
		case "none":
			return t("noProject");
	}
}

/** `place`'s name as text. */
export function PlaceName({
	place,
	model,
	machines,
}: {
	readonly place: Place;
	readonly model: RailModel;
	readonly machines: Machines;
}) {
	return <>{usePlaceName(place, model, machines)}</>;
}
