// "Amp layout: Window measures" in Cmd+K: what the window's host tells the page about its own controls (the titlebar
// area, `--titlebar-area-*`, the host bridge's), the window's size and the frame's form, listed in the menu; a pick
// copies them all. The layout of the window's top (`layout.css`) follows these values: a person sends them when it
// looks wrong in their app (windowed, full screen).
import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { type Command, command, InfoIcon, useAction, useCommand } from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem } from "@earendil-works/pi-roam/v1/web/commands";
import { threadsPlugin } from "../plugin.ts";
import { messages } from "../shared/messages.ts";

export const MEASURES_COMMAND: Command = {
	id: threadsPlugin.id("window-measures"),
	title: messages.message("measures"),
	icon: InfoIcon,
	searchTerms: [messages.message("measuresTerms")],
};

/** Declares the command from the web facet. */
export function measuresCommand(self: FacetSelf): void {
	command(self, MEASURES_COMMAND);
}

/** The page hold: the command's handler, for the page's life. */
export function MeasuresHold(): null {
	useCommand(MEASURES_COMMAND, () => ({ page: <MeasuresPage /> }));
	return null;
}

/** The measures now, as lines `name: value`. */
function measures(): readonly string[] {
	const root = getComputedStyle(document.documentElement);
	const read = (name: string) => root.getPropertyValue(name).trim() || "none";
	const frame = document.querySelector("[data-frame]");
	return [
		`titlebar x: ${read("--titlebar-area-x")}`,
		`titlebar y: ${read("--titlebar-area-y")}`,
		`titlebar width: ${read("--titlebar-area-width")}`,
		`titlebar height: ${read("--titlebar-area-height")}`,
		`safe top: ${read("--safe-area-inset-top")}`,
		`window: ${window.innerWidth} × ${window.innerHeight}`,
		`screen: ${window.screen.width} × ${window.screen.height}`,
		`frame: ${frame?.getAttribute("data-frame") ?? "none"} ${frame?.getAttribute("data-bar") ?? "desktop"}`,
		`bar drawn: ${document.querySelector("[data-title-bar]") === null ? "no" : "yes"}`,
	];
}

function MeasuresPage() {
	const lines = measures();
	const action = useAction();
	const copy = () => action.run(() => navigator.clipboard.writeText(lines.join("\n")));
	return (
		<CommandGroup title={messages.message("measures")}>
			{lines.map((line) => (
				<CommandItem key={line} onPick={copy} title={line} />
			))}
		</CommandGroup>
	);
}
