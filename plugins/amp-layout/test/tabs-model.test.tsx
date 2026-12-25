// Amp's one strip over a pane tree (`tabs/strip.ts`): the order (the thread's tab first, then the order the views
// opened in), the one shown, the views kept mounted, the pending one, the step to the next tab; the "+" menu's rows
// (Amp's entries first, Pi's Files left out for Amp's, open ones marked, Amp's names), Amp's look of its tabs, and the
// thread tab's ⋯'s filing actions (the sidebar row menu's, those that apply, in the ⋯'s order).
// Plain functions, run by the page tests' runner: the strip's module imports the icons (`.tsx`).
import assert from "node:assert/strict";
import { it } from "node:test";
import { type Pane, type PaneId, type PaneNode, paneTree } from "@earendil-works/pi-roam/v1/web/layout";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { sessionRow } from "../../../test-kit/sessions.ts";
import { Filed, Pinned, SnoozedUntil } from "../contract.ts";
import { AmpFilesPane } from "../contract.web.ts";
import { FilesTabIcon, SquareTerminalIcon } from "../shared/icons.tsx";
import { HIDDEN_PARTS, TERMINALS_PART, THREAD_FILING } from "../tabs/entries.ts";
import { ampTabOf, menuRowsOf, stepTab, stripOf } from "../tabs/strip.ts";
import { actionsFor } from "../threads/actions.ts";
import { railRowOf } from "../threads/rail-rows.ts";

const id = (name: string) => name as PaneId;
const CHAT = id("transcript");
const FILES = id("side:fbraza.amplayout.files");
const TERMINAL = id("side:pi.terminals.pane");
const README = id("side:pi.files.file/README.md");

const pane = (name: PaneId, more: Partial<Pane> = {}): Pane => ({
	pane: name,
	title: name,
	closable: name !== CHAT,
	content: null,
	...more,
});

/** A tree as the coding app places these views: the terminal under the chat, the others beside it. */
const tree: PaneNode = {
	kind: "split",
	direction: "column",
	shares: [0.7, 0.3],
	children: [
		{
			kind: "split",
			direction: "row",
			shares: [0.5, 0.5],
			children: [
				{ kind: "group", paneGroup: "g1", tabs: [CHAT], active: CHAT, pending: null },
				{ kind: "group", paneGroup: "g2", tabs: [FILES, README], active: README, pending: README },
			],
		},
		{ kind: "group", paneGroup: "g3", tabs: [TERMINAL], active: TERMINAL, pending: null },
	],
} as unknown as PaneNode;

const panes = [pane(CHAT), pane(FILES, { keepMounted: true }), pane(TERMINAL, { keepMounted: true }), pane(README)];

it("draws every pane in one strip, the one that never closes first, the others in the tree's order at first", () => {
	const strip = stripOf(tree, [...panes].reverse(), README);
	assert.deepEqual(
		strip.tabs.map((tab) => tab.pane),
		[CHAT, FILES, README, TERMINAL],
	);
	assert.equal(strip.shown, README);
	assert.deepEqual(
		strip.tabs.map((tab) => tab.active),
		[false, false, true, false],
	);
	assert.deepEqual(
		strip.tabs.map((tab) => tab.pending),
		[false, false, true, false],
	);
});

it("keeps each tab's place and puts a new one last, a closed one gone", () => {
	const known = [CHAT, TERMINAL, FILES];
	const strip = stripOf(tree, panes, FILES, known);
	assert.deepEqual(
		strip.tabs.map((tab) => tab.pane),
		[CHAT, TERMINAL, FILES, README],
	);
	const closed = stripOf(paneTree([CHAT, FILES]), panes, FILES, [CHAT, TERMINAL, FILES, README]);
	assert.deepEqual(
		closed.tabs.map((tab) => tab.pane),
		[CHAT, FILES],
	);
});

it("shows the focused pane, else the first; mounts it and those the host keeps mounted", () => {
	const strip = stripOf(tree, panes, README);
	assert.deepEqual(strip.mounted, [README, FILES, TERMINAL]);
	const none = stripOf(tree, panes, undefined);
	assert.equal(none.shown, CHAT);
	assert.deepEqual(none.mounted, [CHAT, FILES, TERMINAL]);
	// A focused pane the host doesn't list is not shown.
	assert.equal(stripOf(tree, [pane(CHAT)], FILES).shown, CHAT);
	assert.deepEqual(stripOf(paneTree([]), [], undefined), { tabs: [], shown: undefined, mounted: [] });
});

it("steps to the previous and the next tab round the strip", () => {
	const strip = stripOf(tree, panes, CHAT);
	assert.equal(stepTab(strip, 1), FILES);
	assert.equal(stepTab(strip, -1), TERMINAL);
	assert.equal(stepTab(stripOf(paneTree([CHAT]), [pane(CHAT)], CHAT), 1), undefined);
});

/** The registry's side entries as Pi and this plugin register them, in plugin order. */
const side = (part: string, title: string, more: Record<string, unknown> = {}): SessionPart =>
	({
		slot: "side",
		part,
		title,
		icon: () => null,
		opens: "menu",
		tabs: "one",
		...more,
	}) as unknown as SessionPart;

const PI_FILES = [...HIDDEN_PARTS][0] ?? "";
const parts: readonly SessionPart[] = [
	side("pi.debug.session-info", "Session info"),
	side(PI_FILES, "Files"),
	side("pi.files.file", "File", { opens: "open", tabs: "each" }),
	side(TERMINALS_PART, "Terminals", { icon: SquareTerminalIcon }),
	side("pi.vcs.changes", "Changes"),
	side(AmpFilesPane.part, "Files", { icon: FilesTabIcon }),
];

const named = (part: SessionPart) => (part.slot === "side" ? String(part.title) : "");
const amp = (tab: string) => `amp:${tab}`;

it("lists Amp's entries first in its order, the others after, Pi's Files and entries opened otherwise left out", () => {
	const offered = new Set(["pi.debug.session-info", "pi.vcs.changes", TERMINALS_PART]);
	const rows = menuRowsOf(parts, offered, named, amp);
	assert.deepEqual(
		rows.map((row) => [row.part, row.title, row.open, row.tab]),
		[
			[AmpFilesPane.part, "amp:files", true, "files"],
			["pi.vcs.changes", "amp:changes", false, "changes"],
			[TERMINALS_PART, "amp:terminal", false, "terminal"],
			["pi.debug.session-info", "Session info", false, undefined],
		],
	);
	assert.equal(rows[0]?.icon, FilesTabIcon);
});

it("draws Amp's icon and name on its own tabs, a tab's own name kept", () => {
	const strip = stripOf(paneTree([CHAT, TERMINAL]), [pane(CHAT), pane(TERMINAL, { icon: SquareTerminalIcon })], CHAT);
	const terminal = strip.tabs[1];
	assert.ok(terminal !== undefined);
	assert.equal(ampTabOf({ ...terminal, title: "Terminals" }, parts, named, amp).title, "amp:terminal");
	assert.equal(ampTabOf({ ...terminal, title: "build" }, parts, named, amp).title, "build");
	const chat = strip.tabs[0];
	assert.ok(chat !== undefined);
	assert.equal(ampTabOf(chat, parts, named, amp), chat);
});

it("offers in the thread's ⋯ the row menu's filing actions that apply, the way back first, Pin last", () => {
	const words = (fields: Parameters<typeof sessionRow>[0]) =>
		actionsFor(railRowOf(sessionRow(fields)), THREAD_FILING).map((action) => action.id.split(".").at(-1));
	assert.deepEqual(words({}), ["snooze", "settle", "pin"]);
	assert.deepEqual(words({ attention: "working" }), ["snooze", "pin"], "no Settle while it works");
	assert.deepEqual(words({ marks: { [Pinned.name]: true } }), ["snooze", "settle", "unpin"]);
	const later = Date.now() + 3_600_000;
	assert.deepEqual(words({ marks: { [Filed.name]: "snoozed", [SnoozedUntil.name]: later } }), [
		"wake",
		"snooze",
		"settle",
	]);
	assert.deepEqual(words({ marks: { [Filed.name]: "settled" } }), ["unsettle", "snooze"]);
});
