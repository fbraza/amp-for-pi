// The Threads list's archived rows on a page, over the server's own archived sessions in Team: Restore and Delete
// under the pointer or the focus (Delete asking in place first), the right click's menu (Restore, Restore and pin,
// Restore and rename…, Restore and move…, Delete…), and a reader whose role in Team gives no Move, who gets plain text.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useArchived } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { ArchivedAsks, ArchivedRows } from "../threads/archived.tsx";

let made: string | undefined;
afterEach(async () => {
	if (made !== undefined) await removed(made);
	made = undefined;
});

/** Team's archived rows and the questions they ask, as the Threads list draws them. */
function Archived({ root }: { readonly root: WorkspaceId }) {
	const list = useArchived(root);
	return (
		<>
			{list.kind === "ready" ? <ArchivedRows rows={list.rows} /> : null}
			<ArchivedAsks />
		</>
	);
}

/** The page of a reader with role `as` in Team, and the sessions `names` made there and archived, in that order. */
async function opened(names: readonly string[], as: "editor" | "viewer" = "editor") {
	const page = await componentPage({ as });
	made = await madeFolder({ "work/": "" });
	const sessions: WorkspaceId[] = [];
	for (const name of names) {
		const session = await madeSession(page.team, name, `${made}/work`);
		await page.things.setArchived({ parent: page.team, workspace: session, archived: true });
		sessions.push(session);
	}
	page.render(<Archived root={page.team} />);
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-archived]").length, names.length));
	await page.loaded();
	return { page, sessions };
}

const rowOf = (session: WorkspaceId): HTMLElement => {
	const row = document.querySelector<HTMLElement>(`[data-amp-archived="${session}"]`);
	assert.ok(row !== null, "the row");
	return row;
};

/** Whether `session` is archived on the server; `undefined` once it is gone. */
async function archived(page: ComponentPage, session: WorkspaceId): Promise<boolean | undefined> {
	const row = await page.things.workspace(session);
	return row === undefined ? undefined : row.archivedAt !== 0;
}

const seen = (element: Element | null): boolean =>
	element !== null && getComputedStyle(element.closest("[class]:not(button)") ?? element).opacity === "1";

it("shows Restore and Delete under the focus, named for a screen reader, and Restore brings the session back", async () => {
	const { page, sessions } = await opened(["Old plan", "Older plan"]);
	const [first, second] = sessions as [WorkspaceId, WorkspaceId];
	const restore = rowOf(first).querySelector("[data-amp-archived-restore]");
	assert.equal(restore?.getAttribute("aria-label"), "Restore Old plan");
	assert.equal(
		rowOf(first).querySelector("[data-amp-archived-delete]")?.getAttribute("aria-label"),
		"Delete Old plan",
	);
	assert.equal(
		restore?.querySelector("svg path")?.getAttribute("d")?.startsWith("M4 8v11"),
		true,
		"Lucide's archive-restore",
	);
	assert.equal(seen(restore), false, "unseen at rest");
	// From the keyboard: the line, then its buttons.
	const line = rowOf(first).querySelector<HTMLElement>("[data-amp-archived-open]");
	line?.focus();
	await page.user.tab();
	assert.ok(document.activeElement === restore, "the focus on Restore");
	await waitFor(() => assert.equal(seen(restore), true, "seen with the focus"));
	await page.user.keyboard("{Enter}");
	await waitFor(async () => assert.equal(await archived(page, first), false, "restored"));
	await waitFor(() => assert.equal(document.querySelector(`[data-amp-archived="${first}"]`), null));
	assert.ok(document.activeElement === rowOf(second).querySelector("[data-amp-archived-open]"), "on the next row");
	assert.deepEqual(page.errors, []);
});

it("asks before Delete, in place: Cancel keeps the session, Delete removes it for good", async () => {
	const { page, sessions } = await opened(["Old plan"]);
	const [session] = sessions as [WorkspaceId];
	const remove = () => rowOf(session).querySelector("[data-amp-archived-delete]") as HTMLElement;
	await page.user.hover(rowOf(session));
	await page.user.click(remove());
	const question = await page.screen.findByText("Delete “Old plan”?");
	assert.ok(question.closest("[data-amp-archived-confirm]") !== null, "the row's question");
	await page.user.click(await page.screen.findByRole("button", { name: "Cancel" }));
	await waitFor(() => assert.equal(page.screen.queryByText("Delete “Old plan”?"), null));
	assert.equal(await archived(page, session), true, "still archived");
	await page.user.hover(rowOf(session));
	await page.user.click(remove());
	await page.user.click(await page.screen.findByRole("button", { name: "Delete" }));
	await waitFor(async () => assert.equal(await archived(page, session), undefined, "gone"));
	await waitFor(() => assert.equal(document.querySelector("[data-amp-archived]"), null));
	assert.deepEqual(page.errors, []);
});

/** The items of the row's menu, opened by a right click on `session`'s row. */
async function menuOf(page: ComponentPage, session: WorkspaceId): Promise<string[]> {
	await page.user.click(rowOf(session).querySelector("[data-amp-archived-line]") as Element, "right");
	await waitFor(() => assert.ok(document.querySelector(`[data-amp-archived-menu="${session}"]`) !== null));
	return [...document.querySelectorAll("[data-amp-archived-item]")].map(
		(item) => `${item.getAttribute("data-amp-archived-item")}:${item.textContent}`,
	);
}

const pick = (id: string) => document.querySelector(`[data-amp-archived-item="${id}"]`) as HTMLElement;

it("lists Restore, what restores first, and Delete in the right click's menu; Restore and pin pins it", async () => {
	const { page, sessions } = await opened(["Old plan"]);
	const [session] = sessions as [WorkspaceId];
	assert.deepEqual(await menuOf(page, session), [
		"restore:Restore",
		"pin:Restore and pin",
		"rename:Restore and rename…",
		"move:Restore and move…",
		"delete:Delete…",
	]);
	await page.user.click(pick("pin"));
	await waitFor(async () => assert.equal(await archived(page, session), false, "restored"));
	await waitFor(() => {
		const marks = page.calls.log
			.filter((call) => call.method === "set" && (call.args[0] as { row?: string }).row === session)
			.map((call) => {
				const { mark, value } = call.args[0] as { mark: string; value: unknown };
				return `${mark}=${String(value)}`;
			});
		assert.equal(marks.at(-1), "pi.coding.pinned=true", "pinned last");
		assert.ok(marks.includes("fbraza.amplayout.filed=returned"), "out of Snoozed or Settled first");
	});
	assert.deepEqual(page.errors, []);
});

it("asks for the name before Restore and rename restores it, renamed", async () => {
	const { page, sessions } = await opened(["Old plan"]);
	const [session] = sessions as [WorkspaceId];
	await menuOf(page, session);
	await page.user.click(pick("rename"));
	const field = await waitFor(() => {
		const found = document.querySelector<HTMLInputElement>(`[data-amp-archived-rename="${session}"] input`);
		assert.ok(found !== null && document.activeElement === found, "the name's field, focused");
		return found;
	});
	assert.equal(field.value, "Old plan");
	assert.equal(await archived(page, session), true, "not restored while the name is asked");
	field.select();
	await page.user.keyboard("{Backspace}New plan{Enter}");
	await waitFor(async () => assert.equal((await page.things.workspace(session))?.name, "New plan"));
	assert.equal(await archived(page, session), false, "restored");
	await waitFor(() => assert.equal(document.querySelector(`[data-amp-archived-rename]`), null, "the sheet closed"));
	assert.deepEqual(page.errors, []);
});

it("restores the session before Pi's Move dialog, and Delete… asks before it removes", async () => {
	const { page, sessions } = await opened(["Old plan", "Older plan"]);
	const [first, second] = sessions as [WorkspaceId, WorkspaceId];
	await menuOf(page, first);
	await page.user.click(pick("move"));
	await waitFor(async () => assert.equal(await archived(page, first), false, "restored"));
	await waitFor(() => assert.ok(document.querySelector("[data-things-move]") !== null, "Pi's Move dialog"));
	await page.user.keyboard("{Escape}");
	await waitFor(() => assert.equal(document.querySelector("[data-things-move]"), null, "closed"));
	await menuOf(page, second);
	await page.user.click(pick("delete"));
	await page.screen.findByText("Delete “Older plan”?");
	assert.ok(document.querySelector(`[data-amp-archived-confirm="${second}"]`) !== null, "the confirm");
	await page.user.click(await page.screen.findByRole("button", { name: "Delete" }));
	await waitFor(async () => assert.equal(await archived(page, second), undefined, "gone"));
	assert.deepEqual(page.errors, []);
});

it("draws a row as plain text, with no buttons and no menu, where the reader's role gives no Move", async () => {
	const { page, sessions } = await opened(["Old plan"], "viewer");
	const [session] = sessions as [WorkspaceId];
	const row = rowOf(session);
	assert.equal(row.querySelector("button"), null, "no button");
	assert.equal(row.querySelector("[data-amp-archived-line]"), null, "no menu's trigger");
	assert.equal(row.textContent?.includes("Old plan"), true, "its name");
	await page.user.click(row, "right");
	assert.equal(document.querySelector("[data-amp-archived-menu]"), null, "no menu");
	assert.deepEqual(page.errors, []);
});
