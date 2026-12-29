// What the plugin adds to a session's row menu, in the groups and in the project tree; the session tab's ⋯ lists the
// same (`actionsFor`). Copy ID writes the session's id (its workspace's) to the clipboard: the menu closes once it is
// written, a refused write shows in the menu as any failed item does. Pin and Unpin are ours on every row: Amp's
// sidebar never draws the coding app's Pinned, so its row menus offer no Pin of their own (`rail/project-tree.tsx`).
import type { Context } from "@earendil-works/pi-roam/v1";
import { InboxIcon, KeepIcon, KeepOffIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { ampLayoutPlugin } from "../plugin.ts";
import { ClockIcon, CopyIdIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { askAfterMenu } from "./asking.ts";
import { giveBack, pin } from "./filing.ts";
import { type Group, groupOf, type SessionFacts } from "./grouping.ts";
import { heldMarks } from "./marks-held.ts";
import { sessionFacts } from "./rail-rows.ts";

type SessionRow = RailRow & { readonly kind: "workspace" };

/** A session's group as its row alone tells it: the person's open requests aren't known here. */
const standing = (facts: SessionFacts): Group => groupOf(facts, undefined, Date.now());

/** An item on sessions' rows where `offered`. */
function sessionAction(
	short: string,
	item: Pick<RailAction, "title" | "order" | "icon">,
	offered: (facts: SessionFacts, row: SessionRow) => boolean,
	run: (row: SessionRow, facts: SessionFacts, ctx: Context) => Promise<void> | void,
): RailAction {
	return {
		...item,
		id: ampLayoutPlugin.id(short),
		appliesTo: (row) => {
			const facts = sessionFacts(row);
			return row.kind === "workspace" && facts !== undefined && offered(facts, row);
		},
		run: async (row, ctx) => {
			const facts = sessionFacts(row);
			if (row.kind === "workspace" && facts !== undefined) await run(row, facts, ctx);
		},
	};
}

const pinItem = (pinned: boolean) =>
	sessionAction(
		pinned ? "pin" : "unpin",
		{ title: messages.message(pinned ? "pin" : "unpin"), order: 2, icon: pinned ? KeepIcon : KeepOffIcon },
		(facts) => {
			const group = standing(facts);
			return group !== "snoozed" && (group === "pinned") !== pinned;
		},
		(row, _facts, ctx) => pin(heldMarks(), row.workspace, pinned, ctx),
	);

/** The way back from a snooze before its time. */
const wakeItem = sessionAction(
	"wake",
	{ title: messages.message("wake"), order: 70, icon: InboxIcon },
	(facts) => standing(facts) === "snoozed",
	(row, _facts, ctx) => giveBack(heldMarks(), row.workspace, Date.now(), ctx),
);

/** Copy ID, right after Pi's Share… (60): on every session's row. */
const copyIdItem = sessionAction(
	"copy-id",
	{ title: messages.message("copyId"), order: 61, icon: CopyIdIcon },
	() => true,
	(row) => navigator.clipboard.writeText(row.workspace),
);

/** Snooze lives in the row's menu alone (and the session tab's ⋯); Archive is the one way to put a session away. */
export const ACTIONS: readonly RailAction[] = [
	pinItem(true),
	pinItem(false),
	copyIdItem,
	wakeItem,
	sessionAction(
		"snooze",
		{ title: messages.message("snooze"), order: 71, icon: ClockIcon },
		() => true,
		(row, facts) => askAfterMenu({ session: row.workspace, name: row.name, failed: facts.attention === "failed" }),
	),
];

/** The actions of `ids`, in that order, that apply to `row` (the session tab's ⋯ lists them so). */
export function actionsFor(row: RailRow, ids: readonly string[]): readonly RailAction[] {
	return ids.flatMap((id) => {
		const action = ACTIONS.find((each) => each.id === id);
		return action !== undefined && action.appliesTo?.(row) !== false ? [action] : [];
	});
}
