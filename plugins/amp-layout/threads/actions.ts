// What the plugin adds to a session's row menu, in the groups and in the project tree; the thread tab's ⋯ lists the
// same (`actionsFor`).
import type { Context } from "@earendil-works/pi-roam/v1";
import { InboxIcon, KeepIcon, KeepOffIcon, TaskAltIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { threadsPlugin } from "../plugin.ts";
import { ClockIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { askAfterMenu } from "./asking.ts";
import { giveBack, pin, settle } from "./filing.ts";
import { type Group, groupOf, type SessionFacts } from "./grouping.ts";
import { heldMarks } from "./marks-held.ts";
import { drawnInThreads, sessionFacts } from "./rail-rows.ts";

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
		id: threadsPlugin.id(short),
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
		(facts, row) => {
			const group = standing(facts);
			return drawnInThreads(row) && group !== "snoozed" && group !== "settled" && (group === "pinned") !== pinned;
		},
		(row, _facts, ctx) => pin(heldMarks(), row.workspace, pinned, ctx),
	);

const backItem = (from: "snoozed" | "settled") =>
	sessionAction(
		from === "snoozed" ? "wake" : "unsettle",
		{ title: messages.message(from === "snoozed" ? "wake" : "unsettle"), order: 70, icon: InboxIcon },
		(facts) => standing(facts) === from,
		(row, _facts, ctx) => giveBack(heldMarks(), row.workspace, Date.now(), ctx),
	);

export const ACTIONS: readonly RailAction[] = [
	pinItem(true),
	pinItem(false),
	backItem("snoozed"),
	backItem("settled"),
	sessionAction(
		"snooze",
		{ title: messages.message("snooze"), order: 71, icon: ClockIcon },
		() => true,
		(row, facts) => askAfterMenu({ session: row.workspace, name: row.name, failed: facts.attention === "failed" }),
	),
	sessionAction(
		"settle",
		{ title: messages.message("settle"), order: 72, icon: TaskAltIcon },
		// A run's answer would bring it straight back.
		(facts) => standing(facts) !== "settled" && facts.attention !== "working",
		(row, facts, ctx) => settle(heldMarks(), row.workspace, facts, ctx),
	),
];

/** The actions of `ids`, in that order, that apply to `row` (the thread tab's ⋯ lists them so). */
export function actionsFor(row: RailRow, ids: readonly string[]): readonly RailAction[] {
	return ids.flatMap((id) => {
		const action = ACTIONS.find((each) => each.id === id);
		return action !== undefined && action.appliesTo?.(row) !== false ? [action] : [];
	});
}
