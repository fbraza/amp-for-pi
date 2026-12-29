// Amp's one strip over a pane tree (`tabs/strip.ts`): the order (the session's tab first, then the order the views
// opened in), the one shown, the views kept mounted, the pending one; the "+" menu's rows (Amp's entries first, Pi's
// Files left out for Amp's, open ones marked, Amp's names), and the session tab's ⋯'s row actions (the sidebar row
// menu's, those that apply, in the ⋯'s order), Copy ID's write to the clipboard.
// Plain functions, in a page all the same (the import of `/v1/testing/component`): the strip's module imports the icons
// (`.tsx`), which only the page tests' bundle loads.
import assert from "node:assert/strict";
import { it } from "node:test";
import "@earendil-works/pi-roam/v1/testing/component";
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { paneTree } from "@earendil-works/pi-roam/v1/web/layout";
import type { SessionPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { CHAT, FILES, pane, panesOf, README, TERMINAL, TREE } from "../../../test-kit/panes.ts";
import { sessionRow } from "../../../test-kit/session-row.ts";
import { Filed, Pinned, SnoozedUntil } from "../contract.ts";
import { AmpFilesPane } from "../contract.web.ts";
import { ampLayoutPlugin } from "../plugin.ts";
import { actionsFor } from "../sessions/actions.ts";
import { railRowOf } from "../sessions/rail-rows.ts";
import { FilesTabIcon, SquareTerminalIcon } from "../shared/icons.tsx";
import { HIDDEN_PARTS, SESSION_TAB_FILING, TERMINALS_PART } from "../tabs/entries.ts";
import { menuRowsOf, stripOf } from "../tabs/strip.ts";
import type { TabNames } from "../tabs/tab-names.ts";

const tree = TREE;
const panes = panesOf();

it("orders the strip, shows one pane and mounts the kept ones, over what the host lists", () => {
	const ids = (strip: ReturnType<typeof stripOf>) => strip.tabs.map((tab) => tab.pane);
	// At first: the one that never closes, then the tree's order; the focused pane shown, the tree's pending one marked.
	const strip = stripOf(tree, [...panes].reverse(), README);
	assert.deepEqual(ids(strip), [CHAT, FILES, README, TERMINAL]);
	assert.equal(strip.shown, README);
	assert.deepEqual(
		strip.tabs.map((tab) => [tab.active, tab.pending]),
		[
			[false, false],
			[false, false],
			[true, true],
			[false, false],
		],
	);
	// The order known: each tab keeps its place, a new one last, a closed one gone.
	assert.deepEqual(ids(stripOf(tree, panes, FILES, [CHAT, TERMINAL, FILES])), [CHAT, TERMINAL, FILES, README]);
	assert.deepEqual(ids(stripOf(paneTree([CHAT, FILES]), panes, FILES, [CHAT, TERMINAL, FILES, README])), [
		CHAT,
		FILES,
	]);
	// Mounted: the one shown and those the host keeps mounted, in the strip's order.
	assert.deepEqual(strip.mounted, [FILES, README, TERMINAL]);
	const none = stripOf(tree, panes, undefined);
	assert.equal(none.shown, CHAT, "nothing focused: the first");
	assert.deepEqual(none.mounted, [CHAT, FILES, TERMINAL]);
	// A switch between two kept views moves neither: the same order whichever shows.
	assert.deepEqual(stripOf(tree, panes, TERMINAL).mounted, stripOf(tree, panes, FILES).mounted);
	// A focused pane the host doesn't list is not shown.
	assert.equal(stripOf(tree, [pane(CHAT)], FILES).shown, CHAT);
	assert.deepEqual(stripOf(paneTree([]), [], undefined), { order: [], tabs: [], shown: undefined, mounted: [] });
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

it("offers in the session tab's ⋯ the row menu's actions that apply, Copy ID first, the way back next, Pin last", () => {
	const words = (fields: Parameters<typeof sessionRow>[0]) =>
		actionsFor(railRowOf(sessionRow(fields)), SESSION_TAB_FILING).map((action) => action.id.split(".").at(-1));
	assert.deepEqual(words({}), ["copy-id", "snooze", "pin"]);
	assert.deepEqual(words({ marks: { [Pinned.name]: true } }), ["copy-id", "snooze", "unpin"]);
	const later = Date.now() + 3_600_000;
	assert.deepEqual(words({ marks: { [Filed.name]: "snoozed", [SnoozedUntil.name]: later } }), [
		"copy-id",
		"wake",
		"snooze",
	]);
	// Settled before Settle went: a session like any other.
	assert.deepEqual(words({ marks: { [Filed.name]: "settled" } }), ["copy-id", "snooze", "pin"]);
});

it("puts the session's id on the clipboard with Copy ID, right after Pi's Share…", async () => {
	// An id of this case's own: the clipboard is the whole test process's.
	const session = `01copy-${Date.now()}` as WorkspaceId;
	const row = railRowOf(sessionRow({ row: session }));
	const [copy] = actionsFor(row, [ampLayoutPlugin.id("copy-id")]);
	assert.ok(copy !== undefined, "offered on a session's row");
	assert.ok(copy.order > 60 && copy.order < 70, "between Share… and Wake now");
	await copy.run(row, BACKGROUND_CONTEXT, undefined as never);
	assert.equal(await navigator.clipboard.readText(), session);
});
