// Amp's one strip of tabs over a pane layout's tree, as plain data: every pane the host lists, in one row, those that
// never close first (a session's transcript, Amp's thread tab), then the others in the tree's order (`panesOf`: the
// order they opened in, group after group); the one shown, full width (the host's focused pane, else the first); which
// stay mounted (the shown one, then each other the host keeps mounted, `Pane.keepMounted`), and which tab is pending
// (`PaneGroup.pending`). And the "+" menu's rows: the session's side entries offered from a menu (`opens: "menu"`),
// Amp's first (`entries.ts`), Pi's that ours replace left out, each marked open where the area has it already (the
// session's tabs offer only those not open, `SessionTabs.entries`).

import { groupsOf, type Pane, type PaneId, type PaneNode, panesOf } from "@earendil-works/pi-roam/v1/web/layout";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import type { ComponentType } from "react";
import { type AmpTab, FIRST_ENTRIES, HIDDEN_PARTS } from "./entries.ts";

/** One tab of the strip: its pane as the host gives it, whether it is pending and whether it is the one shown. */
export type StripTab = {
	readonly pane: PaneId;
	readonly title: string;
	readonly icon: ComponentType | undefined;
	readonly unseen: boolean;
	readonly closable: boolean;
	readonly pending: boolean;
	readonly active: boolean;
};

/** The strip: its tabs in order, the pane shown (none: no pane listed) and the panes mounted, the shown one first. */
export type Strip = {
	readonly tabs: readonly StripTab[];
	readonly shown: PaneId | undefined;
	readonly mounted: readonly PaneId[];
};

/** The strip of `tree`'s panes the host lists in `panes`, `focused` shown where it is one of them. */
export function stripOf(tree: PaneNode, panes: readonly Pane[], focused: PaneId | undefined): Strip {
	const byId = new Map(panes.map((pane) => [pane.pane, pane]));
	const listed = panesOf(tree).flatMap((id) => {
		const pane = byId.get(id);
		return pane === undefined ? [] : [pane];
	});
	const ordered = [...listed.filter((pane) => !pane.closable), ...listed.filter((pane) => pane.closable)];
	const shown =
		focused !== undefined && byId.has(focused) && ordered.some((pane) => pane.pane === focused)
			? focused
			: ordered[0]?.pane;
	const pending = new Set(groupsOf(tree).flatMap((group) => (group.pending === null ? [] : [group.pending])));
	const tabs = ordered.map(
		(pane): StripTab => ({
			pane: pane.pane,
			title: pane.title,
			icon: pane.icon,
			unseen: pane.unseen === true,
			closable: pane.closable,
			pending: pending.has(pane.pane),
			active: pane.pane === shown,
		}),
	);
	const mounted =
		shown === undefined
			? []
			: [
					shown,
					...ordered.filter((pane) => pane.pane !== shown && pane.keepMounted === true).map((pane) => pane.pane),
				];
	return { tabs, shown, mounted };
}

/** The tab `step` places from the shown one (-1 the previous, 1 the next), round the strip; none with fewer than two. */
export function stepTab(strip: Strip, step: -1 | 1): PaneId | undefined {
	const { tabs, shown } = strip;
	if (tabs.length < 2) return undefined;
	const at = tabs.findIndex((tab) => tab.pane === shown);
	return tabs[(at + step + tabs.length) % tabs.length]?.pane;
}

/** A row of the "+" menu: its side entry's part, title (the reader's words) and icon, whether it is open, Amp's tab. */
export type MenuRow = {
	readonly part: string;
	readonly title: string;
	readonly icon: ComponentType;
	readonly open: boolean;
	readonly tab: AmpTab | undefined;
};

/** A side entry of `SessionParts`. */
type SideEntry = Extract<SessionPart, { readonly slot: "side" }>;

/**
 * The menu's rows from the registry's `parts`, `offered` naming the parts the area offers now (those not open, and
 * those with a tab per piece), written by `text`: Amp's entries first in its order, then the others in plugin order.
 */
export function menuRowsOf(
	parts: readonly SessionPart[],
	offered: ReadonlySet<string>,
	text: (entry: SideEntry) => string,
): readonly MenuRow[] {
	const side = parts.filter(
		(part): part is SideEntry => part.slot === "side" && part.opens === "menu" && !HIDDEN_PARTS.has(part.part),
	);
	const first = FIRST_ENTRIES.flatMap((first) => {
		const entry = side.find((each) => each.part === first.part);
		return entry === undefined ? [] : [{ entry, tab: first.tab, icon: first.icon }];
	});
	const rest = side
		.filter((entry) => !FIRST_ENTRIES.some((first) => first.part === entry.part))
		.map((entry) => ({ entry, tab: undefined, icon: entry.icon }));
	return [...first, ...rest].map(({ entry, tab, icon }) => ({
		part: entry.part,
		title: text(entry),
		icon,
		open: !offered.has(entry.part),
		tab,
	}));
}

/** Amp's icon for a tab whose pane shows `icon`, its side entry's (none: the pane's own). */
export function ampIconOf(parts: readonly SessionPart[], icon: ComponentType | undefined): ComponentType | undefined {
	if (icon === undefined) return undefined;
	const entry = parts.find((part) => part.slot === "side" && part.icon === icon);
	return FIRST_ENTRIES.find((first) => first.part === entry?.part)?.icon ?? icon;
}
