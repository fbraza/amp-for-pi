// A thread's row on page stand-ins, as Amp marks a working thread: its lead's icon pulses (`data-working`, which the
// row's stylesheet animates) and its status draws no word, a screen reader's alone; an idle row has neither.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	type SelectionRow,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import threadsStyles from "../styles/threads.module.css";
import { type Machines, RowLead } from "../threads/machines.tsx";
import { Status, Subagent } from "../threads/session-row.tsx";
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

const MACHINES: Machines = {
	names: new Map([["mac", "MacBook"]]),
	here: new Set(["mac"]),
	ready: true,
	ssh: new Set(),
};

/** A session's row as the Threads list's selections give it, at work or not. */
const rowOf = (attention: SelectionRow["attention"]): SelectionRow<WorkspaceId> => ({
	row: "01s" as WorkspaceId,
	kind: "pi.sessions.session" as SelectionRow["kind"],
	name: "Fix the build",
	parent: "p1" as WorkspaceId,
	touchedAt: (Date.now() - 5 * 60_000) as EpochMs,
	attention,
	summary: null,
	marks: {},
	g: "",
	m1: false,
	n1: 0,
	s1: "",
	m2: false,
	n2: 0,
	s2: "",
	t: "",
});

/** The row's lead and status, as `SessionRow` lays them out. */
function Row({ row }: { readonly row: SelectionRow<WorkspaceId> }) {
	return (
		<div data-testid="row">
			<RowLead machine="mac" machines={MACHINES} working={row.attention === "working"} />
			<span data-testid="status">
				<Status asks={false} group="inbox" row={row} />
			</span>
		</div>
	);
}

const lead = (): Element | null => document.querySelector("[data-testid='row'] > span:first-child");
const status = (): Element | null => document.querySelector("[data-testid='status']");

it("pulses a working row's icon and draws no word in its status, a screen reader's alone", async () => {
	page.render(<Row row={rowOf("working")} />);
	await waitFor(() =>
		assert.equal(lead()?.querySelector("[data-amp-machine]")?.getAttribute("aria-label"), "MacBook"),
	);
	assert.equal(lead()?.hasAttribute("data-working"), true, "the working mark on the icon");
	assert.equal(page.screen.queryByText("Working"), null, "no Working word");
	const word = status()?.firstElementChild;
	assert.equal(word?.textContent, "Running", "the word a screen reader reads");
	assert.equal(word?.className, threadsStyles.hidden, "seen by no one");
	assert.deepEqual(page.errors, []);
});

it("stops the pulse the moment the work ends, and an idle row has neither", async () => {
	page.render(<Row row={rowOf("working")} />);
	await waitFor(() => assert.equal(lead()?.hasAttribute("data-working"), true));
	page.render(<Row row={rowOf("none")} />);
	await waitFor(() => assert.equal(lead()?.hasAttribute("data-working"), false, "no working mark"));
	assert.equal(page.screen.queryByText("Working"), null, "no Working word");
	assert.equal(page.screen.queryByText("Running"), null, "nothing for a screen reader either");
	assert.notEqual(status()?.textContent ?? "", "", "its time instead");
	assert.deepEqual(page.errors, []);
});

it("pulses a working subagent's icon and names its link as Amp does", async () => {
	const conversation = "2" as ConversationKey;
	const at = (working: boolean) => (
		<ul>
			<Subagent
				conversation={conversation}
				machines={MACHINES}
				name="Explore"
				session={"01s" as WorkspaceId}
				working={working}
			/>
		</ul>
	);
	const link = (): Element | null => document.querySelector("[data-amp-subagent]");
	page.render(at(true));
	await waitFor(() => assert.equal(link()?.getAttribute("aria-label"), "Explore, running"));
	assert.equal(link()?.querySelector("[data-working]") !== null, true, "the working mark on the icon");
	page.render(at(false));
	await waitFor(() => assert.equal(link()?.hasAttribute("aria-label"), false, "named by its name alone"));
	assert.equal(link()?.querySelector("[data-working]") === null, true, "no working mark");
	assert.deepEqual(page.errors, []);
});
