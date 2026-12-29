// Amp's tabs on a page (`tabs/amp-tabs.tsx`, in place of Pi's pane grid): a tab's press, its ×, a middle click and a
// pending tab's double-click handed to the host; Pi's Go to tab… on the strip; the order kept per session; each view's
// command scope; a kept view's element never moved; the "+" drawn, a pick from its menu and New terminal once a
// terminal is open; the session tab's ⋯ over the commands where the card is. Strings and attributes only.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { namedContext, useCommand } from "@earendil-works/pi-roam/v1/web";
import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { commandsAt } from "@earendil-works/pi-roam/v1/web/kit";
import {
	type PaneEdit,
	type PaneFocus,
	type PaneId,
	type PaneNode,
	paneTree,
} from "@earendil-works/pi-roam/v1/web/layout";
import { TerminalsPane } from "@earendil-works/pi-roam/v1/web/terminals";
import { fireEvent, waitFor } from "@testing-library/dom";
import type { ReactNode } from "react";
import { CHAT, FILES, panesOf, README, TERMINAL, TREE } from "../../../test-kit/panes.ts";
import { AmpFilesPane } from "../contract.web.ts";
import { messages } from "../shared/messages.ts";
import { AmpTabs } from "../tabs/amp-tabs.tsx";

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
});

/** The coding app's session tabs' context, by its name (its provider is the area's). */
const SessionTabsContext = namedContext<SessionTabs | undefined>("pi.coding.session-tabs", undefined);

/** What the host was handed. */
type Calls = { focus: string[]; close: string[]; edits: string[] };

/** The panes, each drawing its title (the chat also a button), the view's own command handled in each. */
const PANES = panesOf((title) => (
	<Handles ids={[`test.view.${title}`]} made={[]}>
		<p data-testid={`content-${title}`}>{title}</p>
		<button data-testid={`press-${title}`} type="button">
			{title}
		</button>
	</Handles>
));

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

/** Commands `ids` handled where it is drawn (as the session view handles Pi's), each run told to `made`. */
function Handles({
	ids,
	made,
	children,
}: {
	readonly ids: readonly string[];
	readonly made: string[];
	readonly children: ReactNode;
}) {
	return (
		<>
			{ids.map((id) => (
				<Handle id={id} key={id} made={made} />
			))}
			{children}
		</>
	);
}

function Handle({ id, made }: { readonly id: string; readonly made: string[] }) {
	useCommand({ id, title: messages.message("newTerminal") }, () => {
		made.push(id);
	});
	return null;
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
	assert.equal(tab(CHAT)?.querySelector("[data-pane-close]") === null, true, "the session's tab never closes");
	fireEvent.doubleClick(button(README) as Element);
	fireEvent.doubleClick(button(FILES) as Element);
	assert.equal(calls.edits.join(","), `keep:${README}`, "only the pending tab is kept");
	assert.deepEqual(page.errors, []);
});

it("handles Pi's Go to tab… over the strip: a key's number shows that tab, the menu a page of them", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(FILES, calls));
	await waitFor(() => assert.equal(tab(FILES)?.hasAttribute("data-active"), true));
	const goTo = commandsAt(document.querySelector("[data-pane-body]")).find((each) => each.command === "pi.layout.tab");
	assert.ok(goTo !== undefined, "handled where the card is");
	goTo.handler.run(3);
	goTo.handler.run(2);
	assert.equal(calls.focus.join(","), `${README}:tab`, "the third tab; the second, shown, stays");
	const answer = goTo.handler.run(undefined);
	assert.equal(typeof answer === "object" && answer !== null && "page" in answer, true, "a page of the tabs");
	assert.deepEqual(page.errors, []);
});

it("keeps the order the views opened in, also once the strip is drawn again", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(TERMINAL, calls, undefined, paneTree([CHAT, TERMINAL])));
	await waitFor(() => assert.equal(tabTitles().join("|"), "Chat|Terminals"));
	page.render(strip(README, calls));
	await waitFor(() => assert.equal(tabTitles().join("|"), "Chat|Terminals|Files|README.md", "new ones after"));
	page.render(<p>elsewhere</p>);
	await page.screen.findByText("elsewhere");
	page.render(strip(README, calls));
	await waitFor(() => assert.equal(tabTitles().join("|"), "Chat|Terminals|Files|README.md", "kept on the page"));
	const stored = () => Object.entries(localStorage).some(([key, value]) => key.includes("tab-order") && value !== "");
	await waitFor(() => assert.equal(stored(), true, "kept in storage"));
	page.render(strip(CHAT, calls, undefined, paneTree([CHAT])));
	await waitFor(() => assert.equal(tabTitles().join("|"), "Chat"));
	await waitFor(() => assert.equal(stored(), false, "the session tab alone: the record removed"));
	assert.deepEqual(page.errors, []);
});

it("puts each view's command scope on its element and the card: a walk from inside the view finds its commands", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(FILES, calls));
	const press = await waitFor(() => {
		const found = page.screen.queryByTestId("press-Files");
		assert.ok(found !== null);
		return found;
	});
	const ids = (at: Element | null) => commandsAt(at).map((each) => each.command);
	assert.equal(ids(press).includes("test.view.Files"), true, "the view's own command, from inside it");
	assert.equal(ids(press).includes("test.view.Terminals"), false, "not a hidden view's");
	const card = document.querySelector("[data-pane-body]");
	assert.equal(ids(card).includes("test.view.Files"), true, "from the card");
	assert.deepEqual(page.errors, []);
});

it("never moves a kept view's element as the views shown change", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	page.render(strip(FILES, calls));
	await waitFor(() => assert.equal(page.screen.queryByTestId("content-Files") !== null, true));
	const element = (title: string) =>
		document.querySelector(`[data-pane-element]:has([data-testid="content-${title}"])`);
	const files = element("Files");
	const terminal = element("Terminals");
	assert.ok(files !== null && terminal !== null);
	const removed: Node[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records) removed.push(...record.removedNodes);
	});
	observer.observe(files.parentElement as Element, { childList: true });
	for (const focused of [TERMINAL, FILES, TERMINAL, README, FILES]) {
		page.render(strip(focused, calls));
		await waitFor(() => assert.equal(tab(focused)?.hasAttribute("data-active"), true));
	}
	observer.disconnect();
	assert.ok(!removed.includes(files) && !removed.includes(terminal), "no kept view taken out of the card");
	assert.ok(element("Files") === files && element("Terminals") === terminal, "the same elements");
	assert.deepEqual(page.errors, []);
});

it("draws the +, opens a pick of its menu, and reads New terminal once a terminal is open, making another", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	const opened: string[] = [];
	const made: string[] = [];
	page.render(
		<Handles ids={["pi.terminals.new"]} made={made}>
			{strip(TERMINAL, calls, tabsOf([TerminalsPane.part], opened), paneTree([CHAT, TERMINAL]))}
		</Handles>,
	);
	const add = await waitFor(() => {
		const found = document.querySelector("[data-amp-add-tab]");
		assert.ok(found !== null, "the +");
		return found;
	});
	assert.equal(add.querySelector("svg") !== null, true, "its + drawn");
	const item = (part: string) => document.querySelector(`[data-amp-add-item="${CSS.escape(part)}"]`);
	const row = async (part: string) => {
		// A click alone, as assistive technology presses: the commands are read as the menu opens.
		fireEvent.click(add);
		return await waitFor(() => {
			const found = item(part);
			assert.ok(found !== null, part);
			return found;
		});
	};
	// An entry not open: a pick opens it.
	fireEvent.click(await row(AmpFilesPane.part));
	await waitFor(() => assert.equal(opened.join(","), AmpFilesPane.part));
	await waitFor(() => assert.equal(item(AmpFilesPane.part) === null, true, "the menu closed"));
	// The terminal, open: its row makes another.
	const terminal = await row(TerminalsPane.part);
	assert.equal(terminal.textContent, "New terminal");
	assert.equal(terminal.querySelector("[data-amp-command-keys]") === null, true, "no caps");
	fireEvent.click(terminal);
	await waitFor(() => assert.equal(made.join(","), "pi.terminals.new"));
	assert.equal(opened.length, 1, "no terminal opened");
	assert.deepEqual(page.errors, []);
});

it("offers in the session tab's ⋯ the session's commands where the card is, the transcript's own among them", async () => {
	const calls: Calls = { focus: [], close: [], edits: [] };
	const made: string[] = [];
	// As Pi has them: Rename handled by the session view, Change location by the composer in the transcript.
	const panes = panesOf((title) =>
		title === "Chat" ? (
			<Handles ids={["pi.sessions.change-location"]} made={made}>
				<p>{title}</p>
			</Handles>
		) : null,
	);
	page.render(
		<Handles ids={["pi.sessions.rename", "pi.sessions.archive"]} made={made}>
			<AmpTabs
				focused={CHAT}
				onChange={() => undefined}
				onClose={() => undefined}
				onFocus={() => undefined}
				panes={panes}
				tree={paneTree([CHAT, FILES])}
			/>
		</Handles>,
	);
	const more = await waitFor(() => {
		const found = document.querySelector("[data-amp-session-menu]");
		assert.ok(found !== null);
		return found;
	});
	assert.equal(calls.focus.length, 0);
	fireEvent.click(more);
	await waitFor(() => assert.equal(document.querySelector("[data-amp-session-item]") !== null, true));
	const items = [...document.querySelectorAll("[data-amp-session-item]")].map((each) =>
		each.getAttribute("data-amp-session-item"),
	);
	assert.equal(items.join(","), "pi.sessions.rename,pi.sessions.change-location,pi.sessions.archive");
	fireEvent.click(document.querySelector('[data-amp-session-item="pi.sessions.change-location"]') as Element);
	await waitFor(() => assert.equal(made.join(","), "pi.sessions.change-location"));
	assert.deepEqual(page.errors, []);
});
