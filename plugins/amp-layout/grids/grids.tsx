// Kurowire's grids, for the parts of the sidebar that treat them apart: the Projects view lists the projects that have
// one, the session list leaves their agents out (`filters.ts`). The grids are a Selection by their kind's name
// (`contract.ts`), so nothing of Kurowire is needed to list them, and without Kurowire there are none; each one's
// agents are read through Kurowire's own contract (a copy of it, built into this plugin), the workspaces above each
// through `Locate`. The agents are kept on the device meanwhile, so the session list doesn't show them while grids
// load.
import { arr, str, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useLocate, usePageSlot, useRegistry, useSelection, useThing } from "@earendil-works/pi-roam/v1/web";
import { ThingPages } from "@earendil-works/pi-roam/v1/web/kit";
import { GridKind } from "kurowire/contract";
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { GRID_KIND, Grids } from "../contract.ts";
import { SCREEN } from "../sessions/session-lists.ts";
import { ampLayoutWeb } from "../shared/web-plugin.ts";
import { type GridAt, type GridWorkspaces, gridWorkspaces } from "./filters.ts";

export type KnownGrids = {
	/** Whether Kurowire is on this page. */
	readonly installed: boolean;
	/** Whether every grid listed has been read. */
	readonly ready: boolean;
	readonly count: number;
	readonly workspaces: GridWorkspaces;
	/** The agents of the grids, by session, with their grid once it is read. */
	readonly agents: ReadonlyMap<string, GridAt | undefined>;
};

const NONE: KnownGrids = {
	installed: false,
	ready: true,
	count: 0,
	workspaces: gridWorkspaces([]),
	agents: new Map(),
};

const Context = createContext<KnownGrids>(NONE);

export const useGrids = () => use(Context);

/** What one grid's watch tells. */
type Read = GridAt & { readonly agents: readonly string[]; readonly path: readonly WorkspaceId[] };

/** The agents last read at each sidebar's root. */
const Kept = ampLayoutWeb.pageSlot<readonly string[]>("grid-agents", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

export function GridsProvider({ root, children }: { readonly root: WorkspaceId; readonly children: ReactNode }) {
	const installed = useRegistry(ThingPages)?.get(GRID_KIND) !== undefined;
	const listed = useSelection(Grids, { workspace: root, ...SCREEN });
	const rows = listed.kind === "ready" ? listed.rows : undefined;
	const [read, setRead] = useState<ReadonlyMap<ThingId, Read>>(() => new Map());
	const tell = useCallback((grid: ThingId, next: Read | undefined) => {
		setRead((known) => {
			const was = known.get(grid);
			if (was === undefined ? next === undefined : next !== undefined && same(was, next)) return known;
			const all = new Map(known);
			if (next === undefined) all.delete(grid);
			else all.set(grid, next);
			return all;
		});
	}, []);
	const [kept, keep] = usePageSlot(Kept, root);
	const ready = rows?.every((row) => read.has(row.row as ThingId)) === true;
	const value = useMemo((): KnownGrids => {
		const grids = [...read.values()];
		// Until every grid is read, the agents known last time stay left out too.
		const agents = new Map<string, GridAt | undefined>(ready ? [] : kept.map((agent) => [agent, undefined]));
		for (const grid of grids) for (const agent of grid.agents) agents.set(agent, grid);
		return {
			installed,
			ready,
			count: rows?.length ?? 0,
			workspaces: gridWorkspaces(grids.map((grid) => grid.path)),
			agents: installed ? agents : NONE.agents,
		};
	}, [installed, read, ready, rows, kept]);
	useEffect(() => {
		if (!ready) return;
		const agents = [...read.values()].flatMap((grid) => grid.agents).toSorted();
		if (agents.join() !== kept.join()) keep(agents);
	}, [read, ready, kept, keep]);
	return (
		<Context value={value}>
			{installed
				? rows?.map((row) => <Watch grid={row.row as ThingId} key={row.row} workspace={row.parent} tell={tell} />)
				: null}
			{children}
		</Context>
	);
}

const same = (a: Read, b: Read) =>
	a.workspace === b.workspace && a.agents.join() === b.agents.join() && a.path.join() === b.path.join();

const READ = ["agents"] as const;

/** Reads one grid's agents and where it is; draws nothing. */
function Watch({
	grid,
	workspace,
	tell,
}: {
	readonly grid: ThingId;
	readonly workspace: WorkspaceId;
	readonly tell: (grid: ThingId, read: Read | undefined) => void;
}) {
	const hold = useThing(GridKind, workspace, grid as never, READ);
	const located = useLocate({ kind: "workspace", workspace });
	const agents = hold.kind === "ready" ? hold.held.data.agents.map(({ id }) => id as string).join() : undefined;
	const path =
		located.kind === "ready" && located.placement === "workspace"
			? located.path.map((row) => row.workspace).join()
			: undefined;
	// A grid or a workspace that can't be read counts as read, with nothing of it.
	const answered = hold.kind !== "loading" && located.kind !== "loading";
	useEffect(() => {
		if (!answered) return;
		const above = path === undefined ? [] : (path.split(",") as WorkspaceId[]);
		tell(grid, {
			grid,
			workspace,
			agents: agents ? agents.split(",") : [],
			path: above.at(-1) === workspace ? above : [...above, workspace],
		});
	}, [answered, agents, path, grid, workspace, tell]);
	useEffect(() => () => tell(grid, undefined), [grid, tell]);
	return null;
}
