// The switches in Cmd+K: one command per part of the look, under the title of its row in Your settings, opening a menu
// page of Off and On, the current one checked; a pick writes the switch. Page-level: they run from every app, for a
// signed-in person (the switches are their preferences).

import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import {
	AutoAwesomeIcon,
	CheckIcon,
	type Command,
	command,
	DrawIcon,
	ShapesIcon,
	useAction,
	useCommand,
	useMe,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { messages } from "../messages.ts";
import { ampLookPlugin } from "../plugin.ts";
import { type Look, SWITCH_VALUES } from "./looks.ts";
import { SWITCHES, THEME } from "./preferences.ts";
import { THEME_IDS, THEMES } from "./themes.ts";

/** Each part's command; its title is its row's. */
export const LOOK_COMMANDS: Readonly<Record<Look, Command>> = {
	skin: {
		id: ampLookPlugin.id("switch-colors"),
		title: messages.message("colors"),
		icon: DrawIcon,
		searchTerms: [messages.message("ampLook")],
	},
	shapes: {
		id: ampLookPlugin.id("switch-shapes"),
		title: messages.message("shapes"),
		icon: ShapesIcon,
		searchTerms: [messages.message("ampLook")],
	},
	icons: {
		id: ampLookPlugin.id("switch-icons"),
		title: messages.message("icons"),
		icon: AutoAwesomeIcon,
		searchTerms: [messages.message("ampLook")],
	},
};

/** The color theme's command; its title is its row's. */
export const THEME_COMMAND: Command = {
	id: ampLookPlugin.id("switch-theme"),
	title: messages.message("theme"),
	icon: DrawIcon,
	searchTerms: [messages.message("ampLook")],
};

/** Declares the commands from the web facet. */
export function lookCommands(self: FacetSelf): void {
	for (const each of [...Object.values(LOOK_COMMANDS), THEME_COMMAND]) command(self, each);
}

/** The page hold: the commands' handlers, for the page's life. */
export function LookCommandsHold(): null {
	const person = useMe()?.kind === "person";
	useCommand(LOOK_COMMANDS.skin, person ? () => ({ page: <SwitchPage look="skin" /> }) : undefined);
	useCommand(LOOK_COMMANDS.shapes, person ? () => ({ page: <SwitchPage look="shapes" /> }) : undefined);
	useCommand(LOOK_COMMANDS.icons, person ? () => ({ page: <SwitchPage look="icons" /> }) : undefined);
	useCommand(THEME_COMMAND, person ? () => ({ page: <ThemePage /> }) : undefined);
	return null;
}

/** Off and On for `look`'s switch, the current one checked. */
function SwitchPage({ look }: { readonly look: Look }) {
	const [value, set] = usePreference(SWITCHES[look]);
	const { t } = useMessages(messages);
	const action = useAction();
	const query = useCommandMenuQuery();
	return (
		<CommandGroup title={LOOK_COMMANDS[look].title}>
			{SWITCH_VALUES.filter((option) => rankLabel(query, t(option)) > 0).map((option) => (
				<CommandItem
					icon={option === value ? CheckIcon : undefined}
					key={option}
					onPick={() => action.run((ctx) => set(option, ctx))}
					title={t(option)}
				/>
			))}
		</CommandGroup>
	);
}

/** The themes by name, the current one checked. */
function ThemePage() {
	const [value, set] = usePreference(THEME);
	const action = useAction();
	const query = useCommandMenuQuery();
	return (
		<CommandGroup title={THEME_COMMAND.title}>
			{THEME_IDS.filter((option) => rankLabel(query, THEMES[option].name) > 0).map((option) => (
				<CommandItem
					icon={option === value ? CheckIcon : undefined}
					key={option}
					onPick={() => action.run((ctx) => set(option, ctx))}
					title={THEMES[option].name}
				/>
			))}
		</CommandGroup>
	);
}
