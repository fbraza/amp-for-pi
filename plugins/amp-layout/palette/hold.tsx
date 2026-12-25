// The palette's page hold, for the page's life in the page-level command scope: it handles the palette's command (⌘K:
// opens it, and closes it pressed again while open; `opener.ts` says why it wins over Pi's menu's), answers the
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
import { useCallback, useEffect, useState } from "react";
import { useSharedRail } from "../rail/title-bar.tsx";
import { OpenPalette, type PaletteChannel } from "./opener.ts";
import { Palette, type Pick } from "./palette.tsx";

/** The sheet's name, the hold's own. */
const SHEET = "palette";

/** A pick waiting for the sheet to close: its name, its title (a page it answers is titled so), its run. */
type Picked = { readonly name: string; readonly title: string; readonly run: () => unknown };

export function PaletteHold({ channel }: { readonly channel: PaletteChannel }) {
	const sheet = useSheet();
	const narrow = useNarrowViewport();
	const model = useSharedRail();
	const can = !narrow && model !== undefined;
	// Where the focus was as it opened; kept through the close's motion (`undefined`: not drawn).
	const [opened, setOpened] = useState<{ readonly focused: Element | null } | undefined>(undefined);
	const [picked, setPicked] = useState<Picked | undefined>(undefined);
	const open = useCallback(
		(focused: Element | null) => {
			setOpened({ focused });
			if (!sheet.isOpen(SHEET)) sheet.open(SHEET);
		},
		[sheet],
	);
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
	return (
		<Palette
			close={() => sheet.close()}
			focused={opened.focused}
			gone={() => setOpened(undefined)}
			model={model}
			open={shown}
			pick={pick}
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
