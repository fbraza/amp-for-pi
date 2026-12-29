// Pi's Go to tab… on the strip, as Pi's grid handles it in a group of two tabs or more (its `TabsPage`, private): a
// key's number shows that tab of the strip (`mod+;` then 1 to 9), the session's first; from the menu, a page of the
// strip's tabs matching the query (Pi's `rankLabel`), the one shown checked, a pick showing one.
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { CheckIcon, type CommandResult, useCommand } from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import type { PaneId } from "@earendil-works/pi-roam/v1/web/layout";
import { messages } from "../shared/messages.ts";
import { GoToTab } from "./commands.ts";
import type { StripTab } from "./strip.ts";

/** Handles Go to tab… over the strip's `tabs`, `show` a tab's press (see the file's head). */
export function useGoToTab(tabs: readonly StripTab[], show: (pane: PaneId) => void): void {
	const shown = tabs.find((tab) => tab.active)?.pane;
	useCommand(
		GoToTab,
		tabs.length < 2
			? undefined
			: (args): CommandResult => {
					if (args === undefined) return { page: <TabsPage show={show} shown={shown} tabs={tabs} /> };
					const pane = tabs[args - 1]?.pane;
					if (pane !== undefined && pane !== shown) show(pane);
				},
	);
}

/** Go to tab…'s page: the strip's tabs matching the query, the one shown checked; a pick shows one. */
function TabsPage({
	tabs,
	shown,
	show,
}: {
	readonly tabs: readonly StripTab[];
	readonly shown: PaneId | undefined;
	readonly show: (pane: PaneId) => void;
}) {
	const query = useCommandMenuQuery();
	return (
		<CommandGroup title={messages.message("tabs")}>
			{tabs
				.filter(({ title }) => rankLabel(query, title) > 0)
				.map(({ pane, title }) => (
					<CommandItem
						icon={pane === shown ? CheckIcon : undefined}
						key={pane}
						onPick={() => {
							if (pane !== shown) show(pane);
						}}
						title={title}
					/>
				))}
		</CommandGroup>
	);
}
