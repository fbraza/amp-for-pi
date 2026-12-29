// What Kurowire's grids change in the sidebar, as data (pure): the Projects view's two trees over the coding app's
// model, which sessions the session list leaves out, and their rows' menu there.
import type { ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { LevelThings, RailModel } from "@earendil-works/pi-roam/v1/web/coding";

/** Whether a kind is one of Kurowire's (its grid, its library). */
export const isKurowire = (kind: string) => kind.startsWith("pasevin.kurowire.");

/** The workspaces with grids: those holding one (`direct`), and with them every workspace above one (`within`). */
export type GridWorkspaces = {
	readonly direct: ReadonlySet<WorkspaceId>;
	readonly within: ReadonlySet<WorkspaceId>;
};

/** The workspaces of grids at `paths` (each from Pi down to the workspace holding it). */
export function gridWorkspaces(paths: Iterable<readonly WorkspaceId[]>): GridWorkspaces {
	const direct = new Set<WorkspaceId>();
	const within = new Set<WorkspaceId>();
	for (const path of paths) {
		const holder = path.at(-1);
		if (holder !== undefined) direct.add(holder);
		for (const workspace of path) within.add(workspace);
	}
	return { direct, within };
}

/** A level's things with `content` alone. */
const contentOnly = (content: Extract<LevelThings, { readonly kind: "ready" }>["content"]): LevelThings => ({
	kind: "ready",
	content,
	here: [],
	above: [],
	aboveCount: 0,
	hidden: [],
});

/**
 * The grid projects' tree: the workspaces with grids (and all a workspace holding one holds), each with its content
 * (grids, documents, boards), no sessions (a grid's agents are in its folder, the others in Sessions); at the root, Kurowire's
 * own things alone. Content shows whatever the person's things switch says: without it there would be no grid.
 */
export function gridModel(model: RailModel, workspaces: GridWorkspaces): RailModel {
	return {
		...model,
		thingsShown: "content",
		level: (held) => {
			const shown = model.level(held);
			return {
				...shown,
				sessions: [],
				places: workspaces.direct.has(shown.workspace)
					? shown.places
					: shown.places.filter((row) => workspaces.within.has(row.workspace)),
			};
		},
		things: (workspace, path, listed, grouping) => {
			const answer = model.things(workspace, path, listed, grouping);
			if (answer.kind !== "ready") return answer;
			const content =
				workspace === model.root ? answer.content.filter((row) => isKurowire(row.thingKind)) : answer.content;
			return contentOnly(content);
		},
	};
}

/**
 * The rest of the tree: every workspace but those holding a grid (the grid projects' tree has them whole), and nothing of
 * Kurowire's at the root (that tree lists it).
 */
export function otherModel(model: RailModel, workspaces: GridWorkspaces): RailModel {
	return {
		...model,
		level: (held) => {
			const shown = model.level(held);
			return { ...shown, places: shown.places.filter((row) => !workspaces.direct.has(row.workspace)) };
		},
		things: (workspace, path, listed, grouping) => {
			const answer = model.things(workspace, path, listed, grouping);
			if (answer.kind !== "ready" || workspace !== model.root) return answer;
			return { ...answer, content: answer.content.filter((row) => !isKurowire(row.thingKind)) };
		},
	};
}

/** What keeps a grid's agent in the session list: it waits for the person, it failed, or they pinned it. */
export type Standing = { readonly asks: boolean; readonly failed: boolean; readonly pinned: boolean };

/** Whether the session list leaves a session out: a grid's agent with nothing that keeps it there. */
export const leftOut = (agent: boolean, { asks, failed, pinned }: Standing) => agent && !asks && !failed && !pinned;

/** A grid, and the workspace it is in. */
export type GridAt = { readonly grid: ThingId; readonly workspace: WorkspaceId };

/** Kurowire's item on a session it doesn't know to be on a grid. */
const PUT_ON_GRID = "pasevin.kurowire.put-on-grid";

/** A row menu's item (the coding app doesn't export its type). */
export type MenuItem = Extract<ReturnType<RailModel["menus"]["menu"]>, { readonly kind: "ready" }>["items"][number];

/**
 * `model` with `openGrid`'s item in place of "Put on grid" on a grid's agent: Kurowire learns who is on a grid from its
 * folders, which the session list doesn't draw, so there it offers to put on a grid who is on one.
 */
export function menusWithGrids(
	model: RailModel,
	agents: ReadonlyMap<string, GridAt | undefined>,
	openGrid: (at: GridAt) => MenuItem,
): RailModel {
	const { menus } = model;
	return {
		...model,
		menus: {
			...menus,
			menu: (row, levels) => {
				const menu = menus.menu(row, levels);
				const at = row.kind === "workspace" ? agents.get(row.workspace) : undefined;
				if (menu.kind !== "ready" || at === undefined) return menu;
				return { ...menu, items: menu.items.map((item) => (item.id === PUT_ON_GRID ? openGrid(at) : item)) };
			},
		},
	};
}
