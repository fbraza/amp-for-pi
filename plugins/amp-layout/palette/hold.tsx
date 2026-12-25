// The palette's page hold, for the page's life in the page-level command scope: it handles the palette's commands (⌘K:
// opens it, and closes it pressed again while open, `opener.ts` says why it wins over Pi's menu's; Search Threads…:
// opens it on the message search, ⇧⌘K on a Mac), answers the
// sidebar's search button (the facet's channel), keeps where the focus was as it opened and draws it, one sheet
// (`useSheet`: Back closes it). It can open on a desktop with this plugin's rail on the page (its model shared,
// `useSharedRail`): elsewhere its command has no handler and ⌘K is Pi's menu's, and the button's ask opens Pi's menu.
// A pick closes the sheet and, once that close landed, gives the focus back to where it was and runs the pick
// (`runCommand`, Pi's one invocation boundary), as Pi's menu does, so what it opens stays the page's; a handler's
// `{ page }` answer opens Pi's command menu on that page, titled by the row picked (`useOpenCommandMenu`), a failure
// goes to Pi's command menu to show (`CommandMenu`). The panel stays drawn through its close's motion.
import {
	type CommandResult,
	useCommand,
	useNarrowViewport,
	useRegistry,
	useSheet,
} from "@earendil-works/pi-roam/v1/web";
import { OpenMenu, useOpenCommandMenu } from "@earendil-works/pi-roam/v1/web/commands";
import { CommandMenu, commandsAt, runCommand } from "@earendil-works/pi-roam/v1/web/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSharedRail } from "../rail/shared-rail.ts";
import { OpenPalette, type PaletteChannel, type PaletteStart, SearchThreads } from "./opener.ts";
import { Palette, type Pick } from "./palette.tsx";

/** The sheet's name, the hold's own. */
const SHEET = "palette";

/** An opening of the palette (see `PaletteHold`). */
type Opened = { readonly focused: Element | null; readonly start: PaletteStart; readonly at: number };

/** A pick waiting for the sheet to close: its name, its title (a page it answers is titled so), its run. */
type Picked = { readonly name: string; readonly title: string; readonly run: () => unknown };

export function PaletteHold({ channel }: { readonly channel: PaletteChannel }) {
	const sheet = useSheet();
	const narrow = useNarrowViewport();
	const model = useSharedRail();
	const can = !narrow && model !== undefined;
	// The open palette: where the focus was as it opened, what it starts on, and which opening it is (each a fresh
	// palette: one opened again during the last one's close starts anew); kept through the close's motion
	// (`undefined`: not drawn).
	const [opened, setOpened] = useState<Opened | undefined>(undefined);
	const [picked, setPicked] = useState<Picked | undefined>(undefined);
	const openings = useRef(0);
	// The last opening the sheet showed: one it never showed (refused, or ended at once) is dropped as it ends; one it
	// showed goes once its close's motion ended (`gone`).
	const shownAt = useRef<number | undefined>(undefined);
	const open = useCallback(
		(focused: Element | null, start: PaletteStart = "root") => {
			openings.current += 1;
			const at = openings.current;
			setOpened({ focused, start, at });
			if (sheet.isOpen(SHEET)) return;
			sheet.open(SHEET, {
				ended: () => setOpened((now) => (now?.at === at && shownAt.current !== at ? undefined : now)),
			});
		},
		[sheet],
	);
	useCommand(SearchThreads, can ? () => open(focusedNow(), "hits") : undefined);
	useCommand(
		OpenPalette,
		can
			? () => {
					// `isOpen` asks the page's sheets at the press: pressed again while open, it closes.
					if (sheet.isOpen(SHEET)) sheet.close();
					else open(focusedNow());
				}
			: undefined,
	);
	useEffect(
		() =>
			channel.listen((focused) => {
				if (can) open(focused);
				else openPiMenu(focused);
			}),
		[channel, can, open],
	);
	const shown = sheet.isOpen(SHEET);
	useEffect(() => {
		if (shown && opened !== undefined) shownAt.current = opened.at;
	}, [shown, opened]);
	const menu = useRegistry(CommandMenu);
	const openMenuOn = useOpenCommandMenu();
	// The pick runs once the sheet closed (its entry gone), the focus back where it was.
	useEffect(() => {
		if (picked === undefined || shown) return;
		setPicked(undefined);
		const focused = opened?.focused;
		if (focused instanceof HTMLElement && focused.isConnected) focused.focus();
		runCommand(picked.name, () => picked.run() as CommandResult, {
			open: (page) => openMenuOn?.({ title: picked.title, page }),
			failed: (command, error) => menu?.failed(command, error),
		});
	}, [picked, shown, opened, menu, openMenuOn]);
	const pick = useCallback<Pick>(
		(name, run, title = "") => {
			setPicked({ name, title, run });
			sheet.close();
		},
		[sheet],
	);
	if (opened === undefined || model === undefined) return null;
	const { at } = opened;
	return (
		<Palette
			close={() => sheet.close()}
			focused={opened.focused}
			gone={() => setOpened((now) => (now?.at === at ? undefined : now))}
			key={at}
			model={model}
			open={shown}
			pick={pick}
			start={opened.start}
		/>
	);
}

/** Pi's own menu, where the palette can't open (a phone): its command's handler where the focus was. */
function openPiMenu(focused: Element | null): void {
	const menu = commandsAt(focused).find((handled) => handled.command === OpenMenu.id);
	if (menu !== undefined) runCommand(OpenMenu.id, () => menu.handler.run(undefined), undefined);
}

/** The element focused now; `null` for none (the page's body). */
function focusedNow(): Element | null {
	const focused = document.activeElement;
	return focused === null || focused === document.body ? null : focused;
}
