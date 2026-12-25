// The rail on page stand-ins, over a model of the coding app's foot: which tile is current, and what each one does.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { Sidebar } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import type { RailFootModel } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { AmpRail } from "../rail/rail-foot.tsx";
import web from "../web.tsx";

let page: PageStandIns;

beforeEach(async () => {
	localStorage.clear();
	page = await pageStandIns(
		{
			builtIns: ["coding", "preferences", "things", "transcript"],
			facets: [{ name: "fbraza.amplayout", facet: web }],
		},
		context,
	);
});
afterEach(() => page.close(context));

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

it("marks Threads current while the main area shows a session, and Activity while it shows the Inbox", async () => {
	page.render(<Harness calls={fresh()} />);
	await waitFor(() => assert.deepEqual(current(), ["Threads"]));
	assert.ok(document.querySelector("[data-coding-inbox-badge]"), "the waiting request's dot");
	page.render(<Harness calls={fresh()} pressed="inbox" />);
	await waitFor(() => assert.deepEqual(current(), ["Activity, requests waiting"]));
	assert.deepEqual(page.errors, []);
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
