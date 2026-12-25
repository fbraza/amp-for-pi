// The project tree without the root's own things. With Pi's things switch at all of them ("Sessions and all things"),
// the coding app's tree draws the root level's things after its places, under Pi's word for the top ("Global": the
// agent tools, mcp.json, the machines, the model providers… Pi's own configuration, which Amp's layout reaches through
// Settings). Amp's Projects lists projects: the sidebar hands its body sections a model whose root level has its
// content alone (things with a view of their own, at the top of the level, as "Sessions and their content" shows them),
// so the coding app draws no group there; every level below the root, and every session, keeps all its things. The
// switch is kept per browser storage (origin), so one window may show all things while another doesn't: the macOS
// app's page has a storage of its own.
import type { LevelThings, RailModel } from "@earendil-works/pi-roam/v1/web/coding";

/** `model` with no things of its root level but their content (see the file's head). */
export function withoutRootThings(model: RailModel): RailModel {
	const { root, things } = model;
	return {
		...model,
		things: (workspace, path, listed, grouping) => {
			const answer = things(workspace, path, listed, grouping);
			return workspace === root ? contentOnly(answer) : answer;
		},
	};
}

/**
 * A level's content alone: ready, with no other things, inherited or disabled ones; while they load or failed, none
 * yet (the coding app would draw the group to say so).
 */
export function contentOnly(answer: LevelThings): LevelThings {
	return {
		kind: "ready",
		content: answer.kind === "ready" ? answer.content : [],
		here: [],
		above: [],
		aboveCount: 0,
		hidden: [],
	};
}
