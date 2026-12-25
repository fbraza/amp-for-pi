// Amp's one strip over a pane tree (`tabs/strip.ts`): the order (the thread's tab first, then the order the views
// opened in), the one shown, the views kept mounted, the pending one, the step to the next tab; the "+" menu's rows
// (Amp's entries first, Pi's Files left out for Amp's, open ones marked, Amp's names), Amp's look of its tabs, and the
// thread tab's ⋯'s filing actions (the sidebar row menu's, those that apply, in the ⋯'s order).
// Plain functions, in a page all the same (the import of `/v1/testing/component`): the strip's module imports the icons
// (`.tsx`), which only the page tests' bundle loads.
import assert from "node:assert/strict";
import { it } from "node:test";
import "@earendil-works/pi-roam/v1/testing/component";
import { paneTree } from "@earendil-works/pi-roam/v1/web/layout";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { CHAT, FILES, pane, panesOf, README, TERMINAL, TREE } from "../../../test-kit/panes.ts";
import { sessionRow } from "../../../test-kit/session-row.ts";
import { Filed, Pinned, SnoozedUntil } from "../contract.ts";
import { AmpFilesPane } from "../contract.web.ts";
import { FilesTabIcon, SquareTerminalIcon } from "../shared/icons.tsx";
import { HIDDEN_PARTS, TERMINALS_PART, THREAD_FILING } from "../tabs/entries.ts";
import { ampTabOf, menuRowsOf, stepTab, stripOf } from "../tabs/strip.ts";
import type { TabNames } from "../tabs/tab-names.ts";
import { actionsFor } from "../threads/actions.ts";
import { railRowOf } from "../threads/rail-rows.ts";

const tree = TREE;
const panes = panesOf();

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

it("shows the focused pane, else the first; mounts it and those the host keeps mounted, in the strip's order", () => {
	const strip = stripOf(tree, panes, README);
	assert.deepEqual(strip.mounted, [FILES, README, TERMINAL]);
	const none = stripOf(tree, panes, undefined);
	assert.equal(none.shown, CHAT);
	assert.deepEqual(none.mounted, [CHAT, FILES, TERMINAL]);
	// A switch between two kept views moves neither: the same order whichever shows.
	assert.deepEqual(stripOf(tree, panes, TERMINAL).mounted, stripOf(tree, panes, FILES).mounted);
	// A focused pane the host doesn't list is not shown.
	assert.equal(stripOf(tree, [pane(CHAT)], FILES).shown, CHAT);
	assert.deepEqual(stripOf(paneTree([]), [], undefined), { order: [], tabs: [], shown: undefined, mounted: [] });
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

/** The tabs' names as `useTabNames` gives them, here the entries' titles as they are and Amp's tagged. */
const names: TabNames = { parts, entry: (entry) => String(entry.title), amp: (tab) => `amp:${tab}` };

it("lists Amp's entries first in its order, the others after, Pi's Files and entries opened otherwise left out", () => {
	const offered = new Set(["pi.debug.session-info", "pi.vcs.changes", TERMINALS_PART]);
	const rows = menuRowsOf(offered, names);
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
	const strip = stripOf(
		paneTree([CHAT, TERMINAL]),
		[pane(CHAT), pane(TERMINAL, TERMINAL, { icon: SquareTerminalIcon })],
		CHAT,
	);
	const terminal = strip.tabs[1];
	assert.ok(terminal !== undefined);
	assert.equal(ampTabOf({ ...terminal, title: "Terminals" }, names).title, "amp:terminal");
	assert.equal(ampTabOf({ ...terminal, title: "build" }, names).title, "build");
	const chat = strip.tabs[0];
	assert.ok(chat !== undefined);
	assert.equal(ampTabOf(chat, names), chat);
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
