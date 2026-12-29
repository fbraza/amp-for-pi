// How the palette is opened: its commands (⌘K, as Amp's; Search messages…, ⇧⌘K on a Mac), handled at the page level by
// the palette's hold (`hold.tsx`), and its opener for the sidebar's search button (`PaletteOpener`, the facet's one
// channel to the hold, as Pi's own `CommandMenuOpener`). Both hand the hold where the focus was, which decides the
// commands it lists (`commandsAt`).
//
// ⌘K: Pi's command menu (`pi.commands.open`) has `mod+k` too. Pi's dispatcher (`key-dispatch.ts`) walks from the
// focus's scope outwards and, at each scope, runs the first bound command it has a handler for, the bound keys in the
// index's order: the person's, the Pi's file's, the device policy's, then the plugins' defaults, those in plugin order
// (by plugin name: `fbraza.amplayout` before `pi.commands`). Both handlers stand in the page-level scope, so this
// command wins there with no key change asked of the person; the hold mounts its handler only while the palette can
// open (a desktop with this plugin's icon strip on the page), so elsewhere ⌘K is Pi's menu's again. A key the person
// gives Pi's menu (Keyboard shortcuts) comes first in the index and takes ⌘K back.
import { type Command, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { ampLayoutPlugin } from "../plugin.ts";
import { MessagesIcon, SearchIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";

/** Opens the palette, and closes it pressed again while it is open. */
export const OpenPalette: Command = {
	id: ampLayoutPlugin.id("palette"),
	title: messages.message("paletteLabel"),
	icon: SearchIcon,
	keys: ["mod+k"],
};

/**
 * "Search messages…": the palette straight on the message search for what its field holds (empty, the search waiting
 * for words), Amp's ⇧⌘K. On a Mac only: elsewhere Ctrl+Shift+K is Pi's menu's (`pi.commands.open`), which reaches it
 * from a terminal. Handled at the page level by the hold, and inside the open palette by the palette itself.
 */
export const SearchMessages: Command = {
	// Its first name: people's own keys and switches are kept by it.
	id: ampLayoutPlugin.id("search-threads"),
	title: messages.message("searchMessages"),
	icon: MessagesIcon,
	keys: [{ key: "mod+shift+k", platform: "mac" }],
};

/** What the palette starts on: its root, or the message search. */
export type PaletteStart = "root" | "hits";

/** Opens the palette with the focus at `focused` (`null`: nothing focused, the main view's commands). */
export type OpenPaletteAt = (focused: Element | null) => void;

/** The palette's opener: the facet's own contribution, the first. */
export const PaletteOpener = ampLayoutPlugin.registry<OpenPaletteAt, OpenPaletteAt | undefined>("palette-opener", {
	version: 1,
});

/** Opens the palette; `undefined` while it can't (the plugin's page facet not loaded). */
export function usePaletteOpener(): OpenPaletteAt | undefined {
	return useRegistry(PaletteOpener);
}

/** The facet's one way to the palette's hold: `ask` opens it once the hold listens. */
export type PaletteChannel = {
	readonly ask: OpenPaletteAt;
	readonly listen: (listener: OpenPaletteAt) => () => void;
};

/** A channel with no listener yet. */
export function paletteChannel(): PaletteChannel {
	let listening: OpenPaletteAt | undefined;
	return {
		ask: (focused) => listening?.(focused),
		listen: (listener) => {
			listening = listener;
			return () => {
				if (listening === listener) listening = undefined;
			};
		},
	};
}
