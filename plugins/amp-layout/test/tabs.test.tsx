// Amp's tabs on page stand-ins (`tabs/amp-tabs.tsx`, in place of Pi's pane grid): one strip, the thread's tab first,
// one view shown in the card, those kept mounted staying there hidden; a tab's press, its ×, a middle click and a
// pending tab's double-click handed to the host; the "+" menu's rows over the session's tabs: Amp's entries first with
// their keys, a muted "Open" on one open, New Terminal once a terminal is open. Strings and attributes only.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { namedContext, useCommand } from "@earendil-works/pi-roam/v1/web";
import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import {
	type Pane,
	type PaneEdit,
	type PaneFocus,
	type PaneId,
	type PaneNode,
	paneTree,
} from "@earendil-works/pi-roam/v1/web/layout";
import { TerminalsPane } from "@earendil-works/pi-roam/v1/web/terminals";
import { fireEvent, waitFor } from "@testing-library/dom";
import type { ReactNode } from "react";
import { AmpFilesPane } from "../contract.web.ts";
import { messages } from "../shared/messages.ts";
import { AmpTabs } from "../tabs/amp-tabs.tsx";
import web from "../web.tsx";

let page: PageStandIns;

beforeEach(async () => {
	localStorage.clear();
	page = await pageStandIns(
		{
			builtIns: ["coding", "preferences", "things", "transcript", "layout", "commands", "environments", "terminals"],
			facets: [{ name: "fbraza.amplayout", facet: web }],
		},
		context,
	);
});
afterEach(() => page.close(context));

const id = (name: string) => name as PaneId;
const CHAT = id("transcript");
const FILES = id(`side:${AmpFilesPane.part}`);
const TERMINAL = id(`side:${TerminalsPane.part}`);
const README = id("side:pi.files.file/README.md");

/** The coding app's session tabs' context, by its name (its provider is the area's). */
const SessionTabsContext = namedContext<SessionTabs | undefined>("pi.coding.session-tabs", undefined);

/** What the host was handed. */
type Calls = { focus: string[]; close: string[]; edits: string[] };

const pane = (name: PaneId, title: string, more: Partial<Pane> = {}): Pane => ({
	pane: name,
	title,
	closable: name !== CHAT,
	content: <p data-testid={`content-${title}`}>{title}</p>,
	...more,
});

const PANES = [
	pane(CHAT, "Chat"),
	pane(FILES, "Files", { keepMounted: true }),
	pane(TERMINAL, "Terminals", { keepMounted: true }),
	pane(README, "README.md"),
];

/** A tree as the coding app places them: README pending beside the chat, the terminal below. */
const TREE = {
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

/**
 * The session's tabs as the area gives them: `open` the parts not offered any more (open), `opened` what `open` got.
 */
function tabsOf(open: readonly string[], opened: string[]): SessionTabs {
	const entries = [AmpFilesPane.part, TerminalsPane.part]
		.filter((part) => !open.includes(part))
		.map((part) => ({ part, title: part, icon: () => null }));
	return {
		views: [],
		shown: CHAT,
		show: () => undefined,
		close: () => undefined,
		keep: () => undefined,
		entries,
		things: { kind: "ready", rows: [] },
		open: (pick) => {
			opened.push(pick.kind === "part" ? pick.part : pick.thing);
		},
		make: undefined,
		area: { current: null },
	};
}

/** Pi's New terminal, handled where the strip is, as the session view handles it. */
function NewTerminalHandler({ made, children }: { readonly made: string[]; readonly children: ReactNode }) {
	useCommand({ id: "pi.terminals.new", title: messages.message("newTerminal") }, () => {
		made.push("terminal");
	});
	return <>{children}</>;
}

function strip(focused: PaneId, calls: Calls, tabs?: SessionTabs, tree: PaneNode = TREE) {
	const layout = (
		<AmpTabs
			focused={focused}
			onChange={(edit: PaneEdit) => calls.edits.push(`${edit.kind}:${"pane" in edit ? edit.pane : ""}`)}
			onClose={(panes) => calls.close.push(panes.join(","))}
			onFocus={(focus: PaneId, how: PaneFocus) => calls.focus.push(`${focus}:${how.by}`)}
			panes={PANES}
			tree={tree}
		/>
	);
	return tabs === undefined ? (
		layout
	) : (
		<SessionTabsContext.Provider value={tabs}>{layout}</SessionTabsContext.Provider>
	);
}

const tabTitles = () => [...document.querySelectorAll("[data-pane-tab] [data-pane-title]")].map((t) => t.textContent);
const tab = (pane: PaneId) => document.querySelector(`[data-pane-tab="${CSS.escape(pane)}"]`);

it("draws every view in one strip, the thread's first, and shows one in the card, those kept mounted hidden", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(README, calls));
	await waitFor(() => assert.equal(tabTitles().join("|"), "Chat|Files|README.md|Terminals"));
	assert.equal(document.querySelectorAll("[data-pane-tabs]").length, 1, "one strip");
	assert.equal(tab(README)?.hasAttribute("data-active"), true, "README in use");
	assert.equal(tab(README)?.hasAttribute("data-pane-pending"), true, "README pending");
	assert.equal(tab(CHAT)?.getAttribute("data-amp-tab"), "thread", "the thread's tab");
	assert.equal(document.querySelector("[data-pane-body]")?.getAttribute("data-pane"), README);
	assert.equal(page.screen.queryByTestId("content-README.md") !== null, true, "the view shown");
	assert.equal(page.screen.queryByTestId("content-Chat") === null, true, "the chat, not kept mounted, not drawn");
	const kept = [...document.querySelectorAll("[data-pane-kept]")].map((each) => each.getAttribute("data-pane-kept"));
	assert.equal(kept.join(","), `${FILES},${TERMINAL}`, "Files and Terminals kept mounted, hidden");
	assert.equal(
		document.querySelector(`[data-pane-kept="${CSS.escape(FILES)}"] [data-testid="content-Files"]`) !== null,
		true,
	);
	assert.deepEqual(page.errors, []);
});

it("hands the host a tab's press, its ×, a middle click and a pending tab's double-click", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(README, calls));
	await waitFor(() => assert.equal(tab(FILES) !== null, true));
	const button = (pane: PaneId) => tab(pane)?.querySelector('[role="tab"]');
	fireEvent.click(button(FILES) as Element);
	assert.equal(calls.focus.join(","), `${FILES}:tab`);
	fireEvent.click(tab(README)?.querySelector("[data-pane-close]") as Element);
	assert.equal(calls.close.join(","), README);
	fireEvent(button(TERMINAL) as Element, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
	assert.equal(calls.close.join("|"), `${README}|${TERMINAL}`);
	assert.equal(tab(CHAT)?.querySelector("[data-pane-close]") === null, true, "the thread's tab never closes");
	fireEvent.doubleClick(button(README) as Element);
	fireEvent.doubleClick(button(FILES) as Element);
	assert.equal(calls.edits.join(","), `keep:${README}`, "only the pending tab is kept");
	assert.deepEqual(page.errors, []);
});

it("shows the view the host focuses next, the one left kept mounted", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(FILES, calls));
	await waitFor(() => assert.equal(page.screen.queryByTestId("content-Files") !== null, true));
	page.render(strip(TERMINAL, calls));
	await waitFor(() => assert.equal(tab(TERMINAL)?.hasAttribute("data-active"), true));
	assert.equal(document.querySelector("[data-pane-body]")?.getAttribute("data-pane"), TERMINAL);
	assert.equal(
		document.querySelector(`[data-pane-kept="${CSS.escape(FILES)}"] [data-testid="content-Files"]`) !== null,
		true,
		"Files still in the card, hidden",
	);
	assert.deepEqual(page.errors, []);
});

it("offers Amp's entries in the + menu, their keys in caps, Open on one open, and opens a pick", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	const opened: string[] = [];
	page.render(strip(CHAT, calls, tabsOf([AmpFilesPane.part], opened), paneTree([CHAT, FILES])));
	const add = await waitFor(() => {
		const found = document.querySelector("[data-amp-add-tab]");
		assert.ok(found !== null, "the +");
		return found;
	});
	assert.equal(add.getAttribute("aria-label"), "Open Tab");
	fireEvent.click(add);
	const item = (part: string) => document.querySelector(`[data-amp-add-item="${CSS.escape(part)}"]`);
	await waitFor(() => assert.equal(item(AmpFilesPane.part) !== null, true, "the Files row"));
	assert.equal(item("pi.files.pane") === null, true, "Pi's Files left out for Amp's");
	const files = item(AmpFilesPane.part);
	assert.equal(files?.textContent?.startsWith("Files"), true);
	assert.equal(files?.querySelector("[data-amp-add-open]")?.textContent, "Open");
	assert.equal(
		files?.querySelector("[data-amp-command-keys]")?.getAttribute("data-amp-command-keys"),
		"fbraza.amplayout.open-files",
	);
	assert.equal((files?.querySelector("[data-amp-keycap]")?.textContent ?? "").endsWith("F"), true, "its key's cap");
	const terminal = item(TerminalsPane.part);
	assert.equal(terminal?.textContent?.startsWith("Terminal"), true, "Amp's name");
	assert.equal(terminal?.querySelector("[data-amp-add-open]") === null, true, "not open");
	fireEvent.click(terminal as Element);
	await waitFor(() => assert.equal(opened.join(","), TerminalsPane.part));
	assert.deepEqual(page.errors, []);
});

it("reads New Terminal once a terminal is open, no caps, and makes another", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	const opened: string[] = [];
	const made: string[] = [];
	page.render(
		<NewTerminalHandler made={made}>
			{strip(TERMINAL, calls, tabsOf([TerminalsPane.part], opened), paneTree([CHAT, TERMINAL]))}
		</NewTerminalHandler>,
	);
	const add = await waitFor(() => {
		const found = document.querySelector("[data-amp-add-tab]");
		assert.ok(found !== null);
		return found;
	});
	fireEvent.pointerDown(add);
	fireEvent.click(add);
	const terminal = await waitFor(() => {
		const found = document.querySelector(`[data-amp-add-item="${CSS.escape(TerminalsPane.part)}"]`);
		assert.ok(found !== null);
		return found;
	});
	assert.equal(terminal.textContent, "New Terminal");
	assert.equal(terminal.querySelector("[data-amp-command-keys]") === null, true, "no caps");
	fireEvent.click(terminal);
	await waitFor(() => assert.equal(made.join(","), "terminal"));
	assert.equal(opened.length, 0, "nothing opened");
	assert.deepEqual(page.errors, []);
});
