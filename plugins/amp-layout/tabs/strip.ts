// Amp's one strip of tabs over a pane layout's tree, as plain data: every pane the host lists, in one row, those that
// never close first (a session's transcript, Amp's thread tab), then the others in the order they opened: the order the
// strip drew them in before (`known`), each new one after them (in the tree's order, `panesOf`, where several came at
// once: as the strip first draws a session); the one shown, full width (the host's focused pane, else the first); which
// stay mounted (the shown one and each other the host keeps mounted, `Pane.keepMounted`, in the strip's order, so a
// switch never moves a kept view's element: a moved frame would reload), and which tab is pending
// (`PaneGroup.pending`). And the "+" menu's rows: the session's side entries offered from a menu (`opens: "menu"`),
// Amp's first (`entries.ts`), Pi's that ours replace left out, each marked open where the area has it already (the
// session's tabs offer only those not open, `SessionTabs.entries`).

import {
	groupsOf,
	type Pane,
	type PaneId,
	type PaneNode,
	type PaneTabModel,
	panesOf,
} from "@earendil-works/pi-roam/v1/web/layout";
import type { ComponentType } from "react";
import { type AmpTab, FIRST_ENTRIES, HIDDEN_PARTS, type SideEntry } from "./entries.ts";
import type { TabNames } from "./tab-names.ts";

/** One tab of the strip: a band's tab as Pi's layout models it, without the drag's mark (the strip drags nothing). */
export type StripTab = Omit<PaneTabModel, "mark">;

/**
 * The strip: its order, its tabs in order, the pane shown (none: no pane listed) and the panes mounted, in the strip's
 * order.
 */
export type Strip = {
	/** The tree's panes in the strip's order, listed or not yet (`known` for the next drawing). */
	readonly order: readonly PaneId[];
	readonly tabs: readonly StripTab[];
	readonly shown: PaneId | undefined;
	readonly mounted: readonly PaneId[];
};

/**
 * The strip of `tree`'s panes the host lists in `panes`, in the order `known` (the strip's last, `Strip.order`)
 * with new ones after, `focused` shown where it is one of them.
 */
export function stripOf(
	tree: PaneNode,
	panes: readonly Pane[],
	focused: PaneId | undefined,
	known: readonly PaneId[] = [],
): Strip {
	const byId = new Map(panes.map((pane) => [pane.pane, pane]));
	const inTree = panesOf(tree);
	const present = new Set(inTree);
	const order = [...known.filter((id) => present.has(id)), ...inTree.filter((id) => !known.includes(id))];
	const listed = order.flatMap((id) => {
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
	const mounted = ordered.filter((pane) => pane.pane === shown || pane.keepMounted === true).map((pane) => pane.pane);
	return { order, tabs, shown, mounted };
}

/**
 * The tab `step` places from the shown one (-1 the previous, 1 the next), round the strip; none with fewer than two.
 */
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

/**
 * The menu's rows from the registry's entries (`TabNames.parts`), `offered` naming the parts the area offers now (those
 * not open, and those with a tab per piece): Amp's entries first in its order, named as Amp names them, then the others
 * in plugin order, named by their entries.
 */
export function menuRowsOf(offered: ReadonlySet<string>, { parts, entry: text, amp }: TabNames): readonly MenuRow[] {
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
		title: tab === undefined ? text(entry) : amp(tab),
		icon,
		open: !offered.has(entry.part),
		tab,
	}));
}

/**
 * A tab as Amp draws it where its pane is one of Amp's three entries (Files, Changes, Terminal): Amp's icon, and Amp's
 * name where the tab has its entry's own title (a terminal's own name is kept). Any other tab as it is. The entry is
 * found by its icon, the very component the pane carries (`Pane.icon`): a pane names no part (its id's form is the
 * coding app's own), so that identity is the one link from a tab to its entry; an entry of another plugin drawing the
 * same icon component would be taken for it.
 */
export function ampTabOf(tab: StripTab, { parts, entry: text, amp }: TabNames): StripTab {
	if (tab.icon === undefined) return tab;
	const entry = parts.find((part): part is SideEntry => part.slot === "side" && part.icon === tab.icon);
	const first = FIRST_ENTRIES.find((each) => each.part === entry?.part);
	if (entry === undefined || first === undefined) return tab;
	return { ...tab, icon: first.icon, title: tab.title === text(entry) ? amp(first.tab) : tab.title };
}
