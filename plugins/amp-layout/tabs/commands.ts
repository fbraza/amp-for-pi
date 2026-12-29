// Amp's commands for its tabs, with Amp's keys (`commandID`s `cr`, `Zu`, …, titled Open Files, Open Changes, Open
// Terminal): ⌃⇧F shows the Files view, ⌃⇧G Changes, ⌃⇧T a terminal (the Terminal tab where none is open, else a new
// one, as Amp's). Handled by the tab strip (`amp-tabs.tsx`) in the session view's scope, so they act on the session
// shown; the "+" menu's rows show their keys in effect (`shared/keycap.tsx`), the person's own first. ⌃ is the Control
// key on a Mac too, as Amp's. Off a Mac, Pi's New terminal already has Ctrl+Shift+T (`mod+shift+t`): Open Terminal
// takes it on a Mac alone, so one key never runs two commands.
// Pi's layout commands the strip handles in place of the grid's (it draws no grid, so the grid's handlers are not
// mounted): Close pane, Previous tab, Next tab and Go to tab…, by Pi's ids, declared by Pi's layout plugin.
import { type FacetSelf, int, opt, type Schema } from "@earendil-works/pi-roam/v1";
import { type Command, command } from "@earendil-works/pi-roam/v1/web";
import { ampLayoutPlugin } from "../plugin.ts";
import { ChangesIcon, FilesTabIcon, SquareTerminalIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import type { AmpTab } from "./entries.ts";

/** Open Files: Amp's Files view in the session shown. */
export const OpenFiles: Command = {
	id: ampLayoutPlugin.id("open-files"),
	title: messages.message("openFiles"),
	icon: FilesTabIcon,
	keys: ["ctrl+shift+f"],
};

/** Open Changes: the session's changes. */
export const OpenChanges: Command = {
	id: ampLayoutPlugin.id("open-changes"),
	title: messages.message("openChanges"),
	icon: ChangesIcon,
	keys: ["ctrl+shift+g"],
};

/** Open Terminal: the Terminal tab, or a new terminal once one is open. */
export const OpenTerminal: Command = {
	id: ampLayoutPlugin.id("open-terminal"),
	title: messages.message("openTerminal"),
	icon: SquareTerminalIcon,
	keys: [{ key: "ctrl+shift+t", platform: "mac" }],
};

/** Each of Amp's tabs' command. */
export const TAB_COMMANDS: Readonly<Record<AmpTab, Command>> = {
	files: OpenFiles,
	changes: OpenChanges,
	terminal: OpenTerminal,
};

/** Pi's layout's Close pane (`pi.layout.close`), declared by the layout plugin. */
export const ClosePane: Command = { id: "pi.layout.close", title: messages.message("closeTab") };

/** Pi's layout's Previous tab (`pi.layout.previous-tab`). */
export const PreviousTab: Command = { id: "pi.layout.previous-tab", title: messages.message("previousTab") };

/** Pi's layout's Next tab (`pi.layout.next-tab`). */
export const NextTab: Command = { id: "pi.layout.next-tab", title: messages.message("nextTab") };

/**
 * Pi's layout's Go to tab… (`pi.layout.tab`): the nth tab, its number a key's args (`mod+;` then 1 to 9); from the
 * menu, none (a page of the tabs). The args may be left out: an `opt` schema takes `undefined`, which its type doesn't
 * say, as Pi's own declaration has it.
 */
export const GoToTab: Command<number | undefined> = {
	id: "pi.layout.tab",
	title: messages.message("goToTab"),
	args: opt(int({ min: 1, max: 9 })) as unknown as Schema<number | undefined>,
};

/** Declares Amp's tab commands from the web facet (Pi's layout declares its own). */
export function tabCommands(self: FacetSelf): void {
	for (const each of Object.values(TAB_COMMANDS)) command(self, each);
}
