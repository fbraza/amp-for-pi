// The project tree's model without the root's own things ("Global" under Pi's "Sessions and all things"): the root
// level keeps its content alone, every other level all its things; and the coding app still draws the group from that
// answer alone, so an empty one draws none.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { LevelThings, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { contentOnly, withoutRootThings } from "../rail/root-things.ts";

const ROOT = "root" as WorkspaceId;
const PROJECT = "project" as WorkspaceId;

/** A level's things as the coding app answers them, its rows stood in for by names (the tree only passes them on). */
const ALL = {
	kind: "ready",
	content: ["a document"],
	here: ["agent tools", "mcp.json"],
	above: ["inherited"],
	aboveCount: 1,
	hidden: ["disabled"],
} as unknown as LevelThings;

/** A model whose levels all answer `ALL`, counting the calls; what else it holds stays as given. */
function model(): { readonly model: RailModel; readonly asked: WorkspaceId[] } {
	const asked: WorkspaceId[] = [];
	const things: RailModel["things"] = (workspace) => {
		asked.push(workspace);
		return ALL;
	};
	return { model: { root: ROOT, thingsShown: "all", things } as unknown as RailModel, asked };
}

it("keeps the root level's content alone, and every other level's things", () => {
	const { model: given, asked } = model();
	const tree = withoutRootThings(given);
	assert.equal(tree.thingsShown, "all", "the rest of the model as it was");
	assert.equal(tree.root, ROOT);
	assert.deepEqual(tree.things(ROOT, [ROOT], undefined as never, undefined), {
		kind: "ready",
		content: ["a document"],
		here: [],
		above: [],
		aboveCount: 0,
		hidden: [],
	});
	assert.equal(tree.things(PROJECT, [ROOT, PROJECT], undefined as never, undefined), ALL);
	assert.deepEqual(asked, [ROOT, PROJECT], "the coding app's answer read at each level");
});

it("lists none of the root's things while they load or failed", () => {
	const none = { kind: "ready", content: [], here: [], above: [], aboveCount: 0, hidden: [] };
	assert.deepEqual(contentOnly({ kind: "loading" }), none);
	assert.deepEqual(contentOnly({ kind: "failed", error: "no" }), none);
});

it("relies on the coding app drawing no things group for a level with none", () => {
	const sections = readFileSync(
		fileURLToPath(
			new URL("../../../node_modules/@earendil-works/pi-roam/plugins/coding/rail-sections.tsx", import.meta.url),
		),
		"utf8",
	);
	// The foot reads the level's things through the model, and draws its group only where some are left.
	assert.match(sections, /model\.things\(workspace, held\.path, model\.source\.useThings\(workspace\)/);
	assert.match(
		sections,
		/if \(things\.kind === "ready" && things\.here\.length \+ things\.aboveCount \+ things\.hidden\.length === 0\) return none;/,
	);
});
