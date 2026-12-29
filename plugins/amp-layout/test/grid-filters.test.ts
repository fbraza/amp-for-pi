// What Kurowire's grids change in the sidebar (`grids/filters.ts`): which workspaces the grid projects' tree and the
// other projects' list, which agents the session list leaves out, and the menu item a grid's agent is offered.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { LevelThings, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { gridModel, gridWorkspaces, leftOut, type MenuItem, menusWithGrids, otherModel } from "../grids/filters.ts";

const id = (name: string) => name as WorkspaceId;
const ROOT = id("root");

/** The workspaces below each workspace: a client holding a sub-project with the grid, a shop with one, and a plain project. */
const BELOW: Readonly<Record<string, readonly string[]>> = {
	root: ["client", "shop", "plain"],
	client: ["site", "notes"],
	shop: ["docs"],
};

const THINGS = [
	{ thing: "library", thingKind: "pasevin.kurowire.library" },
	{ thing: "grid", thingKind: "pasevin.kurowire.grid" },
	{ thing: "plan", thingKind: "pi.markdown-documents.document" },
];

/** A model answering only what the filters read. */
const model = {
	root: ROOT,
	thingsShown: "none",
	level: (held: { readonly workspace: WorkspaceId }) => ({
		workspace: held.workspace,
		sessions: [{ workspace: id("session") }],
		places: (BELOW[held.workspace] ?? []).map((workspace) => ({ workspace: id(workspace) })),
	}),
	things: () => ({ kind: "ready", content: THINGS, here: [], above: [], aboveCount: 0, hidden: [] }),
} as unknown as RailModel;

const workspaces = gridWorkspaces([
	[id("pi"), ROOT, id("client"), id("site")],
	[id("pi"), ROOT, id("shop")],
]);

const listed = (over: RailModel, workspace: string) =>
	over.level({ workspace: id(workspace) } as never).places.map((row) => row.workspace as string);

const content = (over: RailModel, workspace: string) => {
	const answer = over.things(id(workspace), [], {} as never, undefined) as Extract<LevelThings, { kind: "ready" }>;
	return answer.content.map((row) => row.thing as string);
};

it("lists the workspaces with a grid, and the ones above them", () => {
	const grids = gridModel(model, workspaces);
	assert.deepEqual(listed(grids, "root"), ["client", "shop"]);
	assert.deepEqual(listed(grids, "client"), ["site"]);
	// A workspace holding a grid keeps all it holds.
	assert.deepEqual(listed(grids, "shop"), ["docs"]);
	assert.deepEqual(grids.level({ workspace: id("shop") } as never).sessions, []);
});

it("shows content whatever the things switch says, and only Kurowire's own at the root", () => {
	const grids = gridModel(model, workspaces);
	assert.equal(grids.thingsShown, "content");
	assert.deepEqual(content(grids, "root"), ["library", "grid"]);
	assert.deepEqual(content(grids, "shop"), ["library", "grid", "plan"]);
});

it("lists every other workspace under Other projects, a workspace above a grid's among them", () => {
	const others = otherModel(model, workspaces);
	assert.deepEqual(listed(others, "root"), ["client", "plain"]);
	assert.deepEqual(listed(others, "client"), ["notes"]);
	assert.deepEqual(content(others, "root"), ["plan"]);
	assert.equal(others.level({ workspace: ROOT } as never).sessions.length, 1);
});

it("leaves a grid's agent out unless it waits, failed or is pinned", () => {
	const idle = { asks: false, failed: false, pinned: false };
	assert.equal(leftOut(true, idle), true);
	assert.equal(leftOut(true, { ...idle, asks: true }), false);
	assert.equal(leftOut(true, { ...idle, failed: true }), false);
	assert.equal(leftOut(true, { ...idle, pinned: true }), false);
	assert.equal(leftOut(false, idle), false);
});

it("offers a grid's agent its grid in place of Put on grid", () => {
	const item = (name: string) => ({ id: name }) as unknown as MenuItem;
	const withMenus = {
		...model,
		menus: {
			menu: () => ({ kind: "ready", items: [item("pin"), item("pasevin.kurowire.put-on-grid")], end: [] }),
		},
	} as unknown as RailModel;
	const at = { grid: "grid" as ThingId, workspace: id("shop") };
	const menus = menusWithGrids(withMenus, new Map([["agent", at]]), () => item("open-grid")).menus;
	const ids = (workspace: string) => {
		const menu = menus.menu({ kind: "workspace", workspace: id(workspace) } as never, {} as never);
		return menu.kind === "ready" ? menu.items.map((each) => each.id) : [];
	};
	assert.deepEqual(ids("agent"), ["pin", "open-grid"]);
	assert.deepEqual(ids("session"), ["pin", "pasevin.kurowire.put-on-grid"]);
});
