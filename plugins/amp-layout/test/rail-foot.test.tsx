// The icon strip on a page, over a model of the coding app's rail foot: a list's tile going back from what the main
// area shows (the Activity page, a modal route over the page; the Inbox; Settings), closing that alone; and Pi's
// sidebar commands, which the fold's motion follows by their ids.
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
import { AmpRailFoot } from "../rail/rail-foot.tsx";

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
});

/** What the icon strip did: the inbox's and Settings' toggles. */
type Calls = { inbox: number; settings: number };

/** The icon strip in a sidebar of its own, with the Inbox or Settings `pressed`. */
function Harness({ calls, pressed }: { readonly calls: Calls; readonly pressed?: "inbox" | "settings" }) {
	const [collapsed, setCollapsed] = useState(false);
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
		things: { shown: "none", show: () => undefined },
	};
	return (
		<Sidebar.Root collapsed={collapsed} onCollapsedChange={setCollapsed}>
			<AmpRailFoot model={model} />
		</Sidebar.Root>
	);
}

const current = (): string[] =>
	[...document.querySelectorAll("[data-amp-icon-strip] [aria-current='page']")].map((tile) => tile.ariaLabel ?? "");

it("opens the Activity page over the page, and goes back from it, the Inbox or Settings to a list, closing that alone", async () => {
	const calls: Calls = { inbox: 0, settings: 0 };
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
	// From the Inbox, then from Settings: each one's own toggle.
	page.render(<Harness calls={calls} pressed="inbox" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Projects" }));
	assert.deepEqual([calls.inbox, calls.settings], [1, 0]);
	page.render(<Harness calls={calls} pressed="settings" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Sessions" }));
	assert.deepEqual([calls.inbox, calls.settings], [1, 1]);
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
