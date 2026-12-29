// Projects' model (`rail/project-tree.tsx`'s `treeModel`): a session's row takes the session row's lead and status in
// place of its time, a project's row its group's icon, every other row its look as the coding app gives it; a level
// leaves out the sessions Pinned lists (that the coding app draws its tree through the model: `root-things.test.ts`).
// Plain functions, in a page all the same (the import of `/v1/testing/component`): the model's module imports the
// rows' looks (`.tsx`), which only the page tests' bundle loads.
import assert from "node:assert/strict";
import { it } from "node:test";
import "@earendil-works/pi-roam/v1/testing/component";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { treeModel } from "../rail/project-tree.tsx";

const ROOT = "root" as WorkspaceId;

type Look = ReturnType<RailModel["look"]>;

/** The coding app's look for every row: no lead, its kind's icon, a mark and a line of its own. */
const Mark = () => null;
const Line = () => null;
const KindIcon = () => null;
const OWN: Look = { lead: "none", icon: { kind: "kind", component: KindIcon }, mark: Mark, line: Line };

/** A present workspace row of `kind`. */
function row(workspace: string, kind: string): RailRow {
	return {
		kind: "workspace",
		workspace: workspace as WorkspaceId,
		workspaceKind: kind,
		name: workspace,
		path: [ROOT, workspace as WorkspaceId],
		presence: { kind: "present", touchedAt: 0, attention: "none", summary: null, marks: {} },
		access: undefined,
	} as unknown as RailRow;
}

const SESSION = row("s1", SessionWorkspace.name);
const PINNED = row("s2", SessionWorkspace.name);
const PROJECT = row("p1", Project.name);
const BOARD = row("b1", "acme.boards.board");

/** A model whose levels all hold the sessions and the project above, every row looking as `OWN`, with `lead`. */
function model(lead: Look["lead"] = "none"): RailModel {
	return {
		root: ROOT,
		thingsShown: "none",
		look: () => ({ ...OWN, lead }),
		level: () => ({ workspace: ROOT, sessions: [SESSION, PINNED], places: [PROJECT] }),
	} as unknown as RailModel;
}

it("leads a session with its machine and ends it with its status, a project with its group's icon", () => {
	const tree = treeModel(model(), new Set());
	const session = tree.look(SESSION);
	assert.equal(session.lead, "icon", "the machine's icon where the coding app draws none");
	assert.equal(session.icon.kind, "row");
	assert.equal(session.icon.component.name, "SessionLead");
	assert.equal(session.mark?.name, "SessionStatus");
	assert.equal(session.line, undefined, "the status says the time where it has nothing else to say");
	const project = tree.look(PROJECT);
	assert.equal(project.icon.component.name, "ProjectIcon");
	assert.equal(project.lead, "none", "a project keeps the coding app's lead (a fold)");
	assert.equal(project.mark, Mark, "and its end");
	assert.deepEqual(tree.look(BOARD), OWN, "any other row as the coding app gives it");
	// With all things shown a session folds its things: the fold stays, the status still ends it.
	const folding = treeModel(model("disclosure"), new Set()).look(SESSION);
	assert.equal(folding.lead, "disclosure");
	assert.equal(folding.mark?.name, "SessionStatus");
});

it("leaves out of every level the sessions Pinned lists, and the rest of the model as it was", () => {
	const given = model();
	const held = { path: [ROOT], present: true, children: [] } as unknown as Parameters<RailModel["level"]>[0];
	const ids = (level: ReturnType<RailModel["level"]>) => level.sessions.map((each) => each.workspace);
	assert.deepEqual(ids(treeModel(given, new Set()).level(held)), ["s1", "s2"]);
	const tree = treeModel(given, new Set(["s2" as WorkspaceId]));
	assert.deepEqual(ids(tree.level(held)), ["s1"]);
	assert.deepEqual(
		tree.level(held).places.map((each) => each.workspace),
		["p1"],
		"places as they are",
	);
	assert.equal(tree.root, ROOT);
	assert.equal(tree.thingsShown, "none");
});
