// The commands the palette offers: every command handled on the walk from where the focus was as it opened
// (`commandsAt` beneath the palette's own overlay, the nearest handler of each, the nearest scope's first), read again
// whenever the page's scopes change (`useCommandsVersion`), as Pi's command menu reads its root page. Left out: a
// command taking args a pick can't give (a pick runs the handler with none), the palette's own command, and Pi's
// message search (`pi.search.messages`), which the palette's own "Search Messages…" stands in for. Each keeps its title,
// search terms and priority (Pi's), and its group (`sections.ts`). A command taking the query (`forQuery`) is offered
// by its title, as Pi's menu offers it when named, never as a Prompt row carrying the query: a pick runs its handler
// with no args and Pi's menu opens the page it answers with no query (`OpenCommandMenu` takes none), so the query
// would be dropped. Its page opens empty, to be typed into.
import { checkValue } from "@earendil-works/pi-roam/v1";
import { type Command, useMessageText, useRegistry } from "@earendil-works/pi-roam/v1/web";
import {
	Commands,
	commandsAt,
	type HandledCommand,
	type Scope,
	useCommandsVersion,
} from "@earendil-works/pi-roam/v1/web/kit";
import { useMemo } from "react";
import { OpenPalette } from "./opener.ts";
import type { CommandItem } from "./results.ts";
import { sectionOf } from "./sections.ts";

/** Pi's message search, which "Search Messages…" stands in for. */
const MESSAGE_SEARCH = "pi.search.messages";

/** A command offered: the palette's item, its handler where the focus was, and its declaration. */
export type OfferedCommand = {
	readonly item: CommandItem;
	readonly handled: HandledCommand;
	readonly declaration: Command<unknown>;
};

/** The commands offered from `focused`, beneath the palette's `own` scope, by id, in the walk's order. */
export function useOfferedCommands(
	focused: Element | null,
	own: Scope | undefined,
): ReadonlyMap<string, OfferedCommand> {
	const text = useMessageText();
	const declared = useRegistry(Commands);
	const version = useCommandsVersion();
	return useMemo(() => {
		// `version` is what tells the scopes changed: read it so the walk runs again then.
		void version;
		const offered = new Map<string, OfferedCommand>();
		for (const handled of commandsAt(focused, own === undefined ? {} : { beneath: own })) {
			const declaration = declared?.get(handled.command)?.value;
			if (declaration === undefined || !offerable(declaration)) continue;
			const item: CommandItem = {
				kind: "command",
				key: declaration.id,
				title: text(declaration.title),
				terms: (declaration.searchTerms ?? []).map(text),
				section: sectionOf(declaration.id),
				priority: declaration.priority ?? 0,
			};
			offered.set(declaration.id, { item, handled, declaration });
		}
		return offered;
	}, [focused, own, declared, text, version]);
}

/** Whether the palette offers `declaration`: not its own, not Pi's message search, runnable without args. */
function offerable(declaration: Command<unknown>): boolean {
	if (declaration.id === OpenPalette.id || declaration.id === MESSAGE_SEARCH) return false;
	return declaration.args === undefined || checkValue(declaration.args, undefined) === undefined;
}
