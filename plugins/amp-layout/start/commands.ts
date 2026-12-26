// The start screen's commands, with Amp's keys: Choose where to run (⌃M) opens the machine picker, Choose a folder (⌃J)
// the folder picker. Handled by the start screen alone (`start-composer.tsx`), in its scope, so a terminal's or another
// view's ⌃M and ⌃J are untouched. ⌃ is the Control key on a Mac, as Amp's; on a Mac alone, as off one Ctrl+M and Ctrl+J
// are the browsers' own (minimise, downloads).
import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { type Command, command } from "@earendil-works/pi-roam/v1/web";
import { threadsPlugin } from "../plugin.ts";
import { DeviceIcon, FolderIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";

/** Choose where to run: the start screen's machine picker. */
export const ChooseMachine: Command = {
	id: threadsPlugin.id("choose-machine"),
	title: messages.message("chooseMachine"),
	icon: DeviceIcon,
	keys: [{ key: "ctrl+m", platform: "mac" }],
};

/** Choose a folder: the start screen's folder picker. */
export const ChooseFolder: Command = {
	id: threadsPlugin.id("choose-folder"),
	title: messages.message("chooseFolder"),
	icon: FolderIcon,
	keys: [{ key: "ctrl+j", platform: "mac" }],
};

/** Declares the start screen's commands from the web facet. */
export function startCommands(self: FacetSelf): void {
	command(self, ChooseMachine);
	command(self, ChooseFolder);
}
