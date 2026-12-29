// What Amp's "+" menu offers of a session's side entries, as data: which of Pi's entries it leaves out because ours
// stands in their place (Pi's Files pane: Amp's Files view, `AmpFilesPane`; a side entry can't be replaced, the first
// registration of a part wins), the entries it lists first and in Amp's order (Files, Changes, Terminal), the command
// whose keys each row shows and which opens it (`tabs/commands.ts`), and the icon Amp draws for it, on its row and on
// its tab. Every other entry follows in plugin order. One small module, so the order and the replacements are adjusted
// here alone. And the session tab's ⋯: the session's commands it lists, by id, as the session view handles them (Pi's
// sessions and coding plugins'; one not handled there, as one the reader may not do, is left out), the everyday ones
// first, then the sidebar row menu's own actions (`sessions/actions.ts`: Copy ID, filing) and, apart, those that take
// the session away.

import { FilesPane } from "@earendil-works/pi-roam/v1/web/files";
import { TerminalsPane } from "@earendil-works/pi-roam/v1/web/terminals";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChangesPaneToken } from "@earendil-works/pi-roam/v1/web/vcs";
import type { ComponentType } from "react";
import { AmpFilesPane } from "../contract.web.ts";
import { ampLayoutPlugin } from "../plugin.ts";
import {
	ArchiveIcon,
	ChangesIcon,
	ClockLineIcon,
	CopyIcon,
	FilesTabIcon,
	FolderInputIcon,
	InboxLineIcon,
	MapPinIcon,
	PencilIcon,
	PinIcon,
	PinOffIcon,
	SquareTerminalIcon,
	TrashIcon,
} from "../shared/icons.tsx";

/** A side entry of `SessionParts`. */
export type SideEntry = Extract<SessionPart, { readonly slot: "side" }>;

/** Pi's side entries the menu leaves out: ours stands in their place. */
export const HIDDEN_PARTS: ReadonlySet<string> = new Set([FilesPane.part]);

/** Which of Amp's tabs an entry is: its "+" row's command and behaviour follow. */
export type AmpTab = "files" | "changes" | "terminal";

/** One of the entries the menu lists first: its part, which of Amp's tabs it is, and Amp's icon for it. */
export type FirstEntry = { readonly part: string; readonly tab: AmpTab; readonly icon: ComponentType };

/** The entries listed first, in Amp's order (its `Dk`: Files, Changes, Terminal). */
export const FIRST_ENTRIES: readonly FirstEntry[] = [
	{ part: AmpFilesPane.part, tab: "files", icon: FilesTabIcon },
	{ part: ChangesPaneToken.part, tab: "changes", icon: ChangesIcon },
	{ part: TerminalsPane.part, tab: "terminal", icon: SquareTerminalIcon },
];

/** Amp's names of its tabs (a message each), on their "+" rows and on their tabs in place of Pi's entries' own. */
export const TAB_NAMES = { files: "files", changes: "changesTab", terminal: "terminalTab" } as const satisfies Record<
	AmpTab,
	string
>;

/** The terminals' side entry: once open, its row reads New terminal and makes another. */
export const TERMINALS_PART = TerminalsPane.part;

/** Pi's New terminal command, which the Terminal row runs once a terminal is open (handled by the session view). */
export const NEW_TERMINAL = "pi.terminals.new";

/** The entry of `tab`, as the menu lists it. */
export function entryOf(tab: AmpTab): FirstEntry | undefined {
	return FIRST_ENTRIES.find((entry) => entry.tab === tab);
}

/**
 * The session tab's ⋯ items: the session's commands, everyday ones (Rename, Move, Change location). Pi's own Pin is left
 * out: Amp's Pinned group is this plugin's (`sessions/filing.ts`), whose Pin follows (`SESSION_TAB_FILING`).
 */
export const SESSION_TAB_COMMANDS: readonly string[] = [
	"pi.sessions.rename",
	"pi.sessions.move",
	"pi.sessions.change-location",
];

/**
 * The session tab's ⋯ items after the session's commands: the sidebar row menu's actions (`sessions/actions.ts`) by id,
 * those that apply to the session: Copy ID, then the filing, the way back first (Wake), then Snooze…, Pin or Unpin.
 */
export const SESSION_TAB_FILING: readonly string[] = ["copy-id", "wake", "snooze", "pin", "unpin"].map((short) =>
	ampLayoutPlugin.id(short),
);

/**
 * The ⋯ items' icons, Lucide's as Amp draws its menus' (Pi's commands carry Material icons): by item id; an item
 * missing here keeps its own.
 */
export const SESSION_TAB_ICONS: ReadonlyMap<string, ComponentType> = new Map<string, ComponentType>([
	["pi.sessions.rename", PencilIcon],
	["pi.sessions.move", FolderInputIcon],
	["pi.sessions.change-location", MapPinIcon],
	["pi.sessions.archive", ArchiveIcon],
	["pi.sessions.delete", TrashIcon],
	[ampLayoutPlugin.id("copy-id"), CopyIcon],
	[ampLayoutPlugin.id("wake"), InboxLineIcon],
	[ampLayoutPlugin.id("snooze"), ClockLineIcon],
	[ampLayoutPlugin.id("pin"), PinIcon],
	[ampLayoutPlugin.id("unpin"), PinOffIcon],
]);

/** The session tab's ⋯ items that take the session away, apart and last (Archive, Delete…), as Pi's row menu has them. */
export const SESSION_TAB_END_COMMANDS: readonly string[] = ["pi.sessions.archive", "pi.sessions.delete"];
