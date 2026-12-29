// Filings stored before the Settled group went, on a page over the server's own sessions in Team: a session whose
// `filed` mark says "settled" (no code writes it any more) and one woken from a snooze ("returned") are listed with
// the never filed ones, in the list's main group, each once.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { Filed, FiledAt } from "../contract.ts";
import { groupOf } from "../sessions/grouping.ts";
import { useListedSessions } from "../sessions/session-lists.ts";

let made: string | undefined;
afterEach(async () => {
	if (made !== undefined) await removed(made);
	made = undefined;
});

/** The sessions the lists at `root` hold, each with its group. */
function Listed({ root }: { readonly root: WorkspaceId }) {
	const rows = useListedSessions(root);
	return (
		<ul>
			{rows.map((row) => (
				<li data-group={groupOf(row, undefined, Date.now())} data-listed={row.name} key={row.row} />
			))}
		</ul>
	);
}

it("lists a session stored as settled, and one stored as returned, as never filed ones are", async () => {
	const page = await componentPage({ as: "editor" });
	made = await madeFolder({ "work/": "" });
	const plain = await madeSession(page.team, "Plain", `${made}/work`);
	const settled = await madeSession(page.team, "Settled before", `${made}/work`);
	const returned = await madeSession(page.team, "Woken", `${made}/work`);
	const set = (row: WorkspaceId, mark: string, value: string | number) =>
		page.things.setMark({ person: page.person, workspace: row, row, mark, value });
	// As an older version stored them: the values straight in the store, past `MyMarks`' check of a write.
	await set(settled, Filed.name, "settled");
	await set(settled, FiledAt.name, Date.now() - 86_400_000);
	await set(returned, Filed.name, "returned");
	await set(returned, FiledAt.name, Date.now());
	assert.ok(plain);
	page.render(<Listed root={page.team} />);
	await waitFor(() => assert.equal(document.querySelectorAll("[data-listed]").length, 3));
	await page.loaded();
	const groups = Object.fromEntries(
		[...document.querySelectorAll("[data-listed]")].map((row) => [
			row.getAttribute("data-listed"),
			row.getAttribute("data-group"),
		]),
	);
	assert.deepEqual(groups, { Plain: "rest", "Settled before": "rest", Woken: "rest" });
	assert.deepEqual(page.errors, []);
});
