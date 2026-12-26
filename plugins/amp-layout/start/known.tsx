// What the start screen knows of the folders on every machine (`useKnown`, `start/folders.ts`'s `Known`): the projects
// right below the rail's root (the rail's own level, the project tree's: `RailModel.source.useLevel`) with their own
// folder (`useProjectFolder`, the Threads list's), and the folders the sessions at the root work in (the Threads list's
// own selections and each session's location: Pi shares those holds by their params, so the sidebar and this read them
// once), leaving out home and scratch folders as the list's groups do. How recent each is: its newest session's last
// touch. Each project and session tells its part through a component that draws nothing (`collectors`), as the Threads
// list's `Locate` does; outside a page with the layout's rail, no projects.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useSharedRail } from "../rail/shared-rail.ts";
import type { Location } from "../shared/at.ts";
import { folderName } from "../shared/folder-name.ts";
import { useLocation } from "../threads/location.ts";
import { isHome, isScratch } from "../threads/places.ts";
import { useProjectFolder } from "../threads/project-name.ts";
import { useListedSessions } from "../threads/session-lists.ts";
import type { Known, KnownFolder, KnownProject } from "./folders.ts";

/** A project's place in the list without any session listed: after every one with a session. */
const NEVER = Number.MAX_SAFE_INTEGER;

/** A project as its collector tells it: its name and its own folder (none: none, or still loading). */
type ProjectFact = { readonly name: string; readonly folder: Location | undefined };

/** What the screen knows (see the file's head), and the components that tell it, to draw anywhere in the screen. */
export function useKnown(root: WorkspaceId): { readonly known: Known; readonly collectors: ReactNode } {
	const rail = useSharedRail();
	const listed = useListedSessions(root);
	const [projects, setProjects] = useState<ReadonlyMap<WorkspaceId, ProjectFact>>(() => new Map());
	const [located, setLocated] = useState<ReadonlyMap<WorkspaceId, Location | null>>(() => new Map());
	const tellProject = useCallback(
		(project: WorkspaceId, fact: ProjectFact | undefined) =>
			setProjects((known) => {
				const was = known.get(project);
				if (fact === undefined) {
					if (was === undefined) return known;
					const next = new Map(known);
					next.delete(project);
					return next;
				}
				const same =
					was !== undefined &&
					was.name === fact.name &&
					was.folder?.machine === fact.folder?.machine &&
					was.folder?.folder === fact.folder?.folder;
				return same ? known : new Map(known).set(project, fact);
			}),
		[],
	);
	const locate = useCallback(
		(session: WorkspaceId, location: Location | null) =>
			setLocated((known) => {
				const was = known.get(session);
				const same =
					was === location ||
					(was != null && location !== null && was.machine === location.machine && was.folder === location.folder);
				return same ? known : new Map(known).set(session, location);
			}),
		[],
	);
	const atRoot = useMemo(() => listed.filter((row) => row.parent === root), [listed, root]);
	const known = useMemo((): Known => {
		const newest = new Map<WorkspaceId, number>();
		for (const row of listed) {
			const recent = -row.touchedAt;
			if (recent < (newest.get(row.parent) ?? NEVER)) newest.set(row.parent, recent);
		}
		const projectRows: KnownProject[] = [];
		for (const [project, fact] of projects)
			if (fact.folder !== undefined)
				projectRows.push({
					project,
					name: folderName(fact.folder.folder) ?? fact.name,
					machine: fact.folder.machine,
					folder: fact.folder.folder,
					recent: newest.get(project) ?? NEVER,
				});
		const folders: KnownFolder[] = [];
		for (const row of atRoot) {
			const location = located.get(row.row);
			if (location == null || isHome(location.folder) || isScratch(location.folder, row.row)) continue;
			folders.push({ machine: location.machine, folder: location.folder, recent: -row.touchedAt });
		}
		return { projects: projectRows, folders };
	}, [listed, atRoot, projects, located]);
	const collectors = (
		<>
			{rail === undefined ? null : <ProjectsAt model={rail} tell={tellProject} />}
			{atRoot.map((row) => (
				<Locate key={row.row} locate={locate} row={row} />
			))}
		</>
	);
	return { known, collectors };
}

/** Tells the projects right below the rail's root, each through its own collector. Draws nothing. */
function ProjectsAt({
	model,
	tell,
}: {
	readonly model: RailModel;
	readonly tell: (project: WorkspaceId, fact: ProjectFact | undefined) => void;
}) {
	const level = model.source.useLevel(model.root, model.rootPath);
	const children = level.kind === "ready" ? level.value.children : undefined;
	return (children ?? [])
		.filter((child) => child.kind === Project.name)
		.map((child) => <ProjectFolder key={child.workspace} name={child.name} project={child.workspace} tell={tell} />);
}

/** Tells a project's name and own folder, and that it is gone once unmounted. Draws nothing. */
function ProjectFolder({
	project,
	name,
	tell,
}: {
	readonly project: WorkspaceId;
	readonly name: string;
	readonly tell: (project: WorkspaceId, fact: ProjectFact | undefined) => void;
}) {
	const folder = useProjectFolder(project);
	const machine = folder?.machine;
	const path = folder?.folder;
	useEffect(() => {
		tell(project, {
			name,
			folder: machine === undefined || path === undefined ? undefined : { machine, folder: path },
		});
	}, [tell, project, name, machine, path]);
	useEffect(() => () => tell(project, undefined), [tell, project]);
	return null;
}

/** Tells where a session at the root works. Draws nothing. */
function Locate({
	row,
	locate,
}: {
	readonly row: SelectionRow<WorkspaceId>;
	readonly locate: (session: WorkspaceId, location: Location | null) => void;
}) {
	const chosen = useLocation(row.row);
	const machine = chosen === undefined ? undefined : (chosen?.machine ?? null);
	const folder = chosen?.folder;
	useEffect(() => {
		if (machine === undefined) return;
		locate(row.row, machine === null || folder === undefined ? null : { machine, folder });
	}, [locate, row.row, machine, folder]);
	return null;
}
