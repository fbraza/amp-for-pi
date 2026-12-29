// Where each command stands in the palette, as Amp groups its own: Views (what opens a pane or a tab of its own),
// Global (what acts on the whole Pi: making, switching, the look), Session (Amp's Thread: what acts on the session
// in view and its agent), Session panes (the panes, the tabs and the sidebar around it), Navigation (moving between
// workspaces, tabs and conversations), Plugins (managing plugins, and every command of a plugin not Pi's own). Pi's
// commands are named `pi.<plugin>.<short>` (target §2); a command is placed by its full id first, then by its
// plugin's prefix, and any other `pi.` command falls in Global. The order of `SECTIONS` is the palette's order of
// the groups, Amp's. Pure.

/** A group of commands, in the palette's order. */
export const SECTIONS = ["views", "global", "session", "panes", "navigation", "plugins"] as const;

export type Section = (typeof SECTIONS)[number];

/** Single commands placed apart from their plugin's group. */
const BY_ID: ReadonlyMap<string, Section> = new Map([
	// The palette's own Search messages… (`opener.ts`), in Global as Amp's.
	["fbraza.amplayout.search-threads", "global"],
	["pi.terminals.paste", "session"],
	["pi.subagents.switch", "navigation"],
	["pi.sessions.switch", "global"],
	["pi.coding.open-inbox", "navigation"],
	["pi.coding.open-row-menu", "navigation"],
	["pi.coding.new-session", "global"],
	["pi.coding.new-project", "global"],
	["pi.coding.new-thing", "global"],
	["pi.coding.pin-session", "session"],
	["pi.coding.unpin-session", "session"],
	["pi.coding.show-sidebar", "panes"],
	["pi.coding.hide-sidebar", "panes"],
	["pi.coding.hide-things", "panes"],
	["pi.coding.show-content", "panes"],
	["pi.coding.show-all-things", "panes"],
	["pi.coding.close-side-panel", "panes"],
	["pi.layout.previous-tab", "navigation"],
	["pi.layout.next-tab", "navigation"],
	["pi.layout.tab", "navigation"],
	["pi.chrome.plugins", "plugins"],
	["pi.chrome.apply-plugins", "plugins"],
	["pi.chrome.restart-server", "plugins"],
	["pi.chrome.switch-app", "navigation"],
	["pi.onboarding.next-step", "navigation"],
	["pi.onboarding.previous-step", "navigation"],
]);

/** Pi's plugins whose commands all stand in one group (unless `BY_ID` workspaces one apart). */
const BY_PLUGIN: ReadonlyMap<string, Section> = new Map([
	["pi.files", "views"],
	["pi.terminals", "views"],
	["pi.vcs", "views"],
	["pi.canvas", "panes"],
	["pi.layout", "panes"],
	["pi.sessions", "session"],
	["pi.transcript", "session"],
	["pi.providers", "session"],
	["pi.things", "session"],
	["pi.subagents", "session"],
]);

/** The group of the command `id`: by its id, then its plugin's prefix; Pi's others Global, any plugin's Plugins. */
export function sectionOf(id: string): Section {
	const own = BY_ID.get(id);
	if (own !== undefined) return own;
	const plugin = id.split(".").slice(0, 2).join(".");
	const placed = BY_PLUGIN.get(plugin);
	if (placed !== undefined) return placed;
	return id.startsWith("pi.") ? "global" : "plugins";
}
