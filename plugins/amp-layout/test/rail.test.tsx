// The rail on a page, over a model of the coding app's foot: which tile is current, and what each one does (Activity
// opens its page as a modal route over the page, Pi's Inbox has no tile); and Pi's sidebar commands, which the fold's
// motion follows by their ids.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { Sidebar } from "@earendil-works/elanor-react";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useRegistry } from "@earendil-works/pi-roam/v1/web";
import type { RailFootModel } from "@earendil-works/pi-roam/v1/web/coding";
import { Commands } from "@earendil-works/pi-roam/v1/web/kit";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { HIDE_SIDEBAR, SHOW_SIDEBAR } from "../rail/fold-motion.ts";
import { AmpRail } from "../rail/rail-foot.tsx";

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
});

/** What the rail did: the inbox's and Settings' toggles, the things shown, the sidebar's folds. */
type Calls = { inbox: number; settings: number; things: string[]; folds: boolean[] };

/** The rail in a sidebar of its own, with the Inbox or Settings `pressed`, the sidebar `collapsed` at first. */
function Harness({
	calls,
	pressed,
	collapsed: start = false,
}: {
	readonly calls: Calls;
	readonly pressed?: "inbox" | "settings";
	readonly collapsed?: boolean;
}) {
	const [collapsed, setCollapsed] = useState(start);
	const model: RailFootModel = {
		frame: { kind: "sidebar", collapsed },
		inbox: {
			pressed: pressed === "inbox",
			toggle: () => calls.inbox++,
			label: "Inbox, 1 request waiting",
			tip: "Inbox",
			waiting: true,
		},
		settings: { pressed: pressed === "settings", toggle: () => calls.settings++ },
		things: { shown: "none", show: (shown) => calls.things.push(shown) },
	};
	return (
		<Sidebar.Root
			collapsed={collapsed}
			onCollapsedChange={(next) => {
				calls.folds.push(next);
				setCollapsed(next);
			}}
		>
			<AmpRail model={model} />
		</Sidebar.Root>
	);
}

const fresh = (): Calls => ({ inbox: 0, settings: 0, things: [], folds: [] });
const current = (): string[] =>
	[...document.querySelectorAll("[data-amp-rail] [aria-current='page']")].map((tile) => tile.ariaLabel ?? "");

it("marks Threads current while the main area shows a session, and has no tile for Pi's Inbox", async () => {
	page.render(<Harness calls={fresh()} />);
	await waitFor(() => assert.deepEqual(current(), ["Threads"]));
	assert.equal(document.querySelector("[data-coding-inbox-entry], [data-coding-inbox-badge]"), null);
	assert.deepEqual(page.errors, []);
});

it("opens the Activity page over the page, current while it shows, and goes back to the list from it", async () => {
	const calls = fresh();
	page.render(<Harness calls={calls} />);
	await page.loaded();
	await page.user.click(await page.screen.findByRole("button", { name: "Activity" }));
	await waitFor(() => assert.match(location.search, /modal=fbraza\.amplayout\.activity/));
	await waitFor(() => assert.deepEqual(current(), ["Activity"]));
	await page.user.click(await page.screen.findByRole("button", { name: "Projects" }));
	await waitFor(() => assert.doesNotMatch(location.search, /modal=/));
	await waitFor(() => assert.deepEqual(current(), ["Projects"]));
	// Closing Activity touched neither the Inbox nor Settings.
	assert.deepEqual([calls.inbox, calls.settings], [0, 0]);
});

it("goes back from the Inbox or Settings to the list it shows", async () => {
	const calls = fresh();
	page.render(<Harness calls={calls} pressed="inbox" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Projects" }));
	assert.equal(calls.inbox, 1);
	page.render(<Harness calls={calls} pressed="settings" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Threads" }));
	assert.equal(calls.settings, 1);
});

it("shows Projects, and opens the folded sidebar to show it", async () => {
	const calls = fresh();
	page.render(<Harness calls={calls} collapsed />);
	const toggle = await page.screen.findByRole("button", { name: "Show sidebar" });
	assert.equal(toggle.getAttribute("aria-expanded"), "false");
	await page.user.click(await page.screen.findByRole("button", { name: "Projects" }));
	await waitFor(() => assert.deepEqual(current(), ["Projects"]));
	assert.deepEqual(calls.folds, [false]);
	await page.screen.findByRole("button", { name: "Hide sidebar" });
	// Open already, a pick changes the list only.
	await page.user.click(await page.screen.findByRole("button", { name: "Threads" }));
	await waitFor(() => assert.deepEqual(current(), ["Threads"]));
	assert.deepEqual(calls.folds, [false]);
});

it("chooses which things the sidebar lists from More", async () => {
	const calls = fresh();
	page.render(<Harness calls={calls} />);
	await page.user.click(await page.screen.findByRole("button", { name: "More" }));
	await page.user.click(await page.screen.findByRole("menuitem", { name: "Sessions and all things" }));
	assert.deepEqual(calls.things, ["all"]);
});

it("names Pi's sidebar commands as the coding app declares them", async () => {
	let declared: readonly string[] = [];
	function Declared() {
		const commands = useRegistry(Commands);
		declared = commands === undefined ? [] : [...commands.keys()];
		return null;
	}
	page.render(<Declared />);
	await waitFor(() => assert.ok(declared.length > 0, "the page's commands"));
	for (const { id } of [SHOW_SIDEBAR, HIDE_SIDEBAR]) assert.ok(declared.includes(id), id);
});
