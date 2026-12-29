// The sidebar's Projects: the coding app's project tree drawn as the session list draws its groups and rows. The tree
// stays Pi's (its levels, folds, links, menus, drag, rename, a level's things), its rows `RailRowView`, so what changes
// is what the model it is drawn over says of a row (`treeModel`): a session's lead is the icon of the machine it works
// on, pulsing while it works, its end its status in words (`Status`, the session row's), else its time; a project's
// icon is its group's (`GroupIcon`: the project's box). Pinned and Archived are the session list's own groups, in the
// places of the coding app's Pinned and Archive sections: Pinned lists what the session list's Pinned does, and the
// tree leaves those sessions out of their levels, as the coding app's Pinned has it leave its own out (Amp's sidebar
// never draws that section, so Pin and Unpin on every row are this plugin's, `sessions/actions.ts`). Where Kurowire is
// on the page, Projects lists the projects with a grid (`grids/filters.ts`), New grid above them, and the other
// projects, as said here, under a fold, Other projects. The look's parts are drawn inside the coding app's rows, so
// they read the list's facts (the machines, the open requests, the time) from a context the tree provides, held once
// for every row. The tree has no root's own things (`root-things.ts`).
import { Heading, Text } from "@earendil-works/elanor-react";
import { arr, str, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useMessages, useMessageText, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { createContext, use, useEffect, useMemo } from "react";
import { gridModel, otherModel } from "../grids/filters.ts";
import { useGrids } from "../grids/grids.tsx";
import { NewGrid } from "../grids/new-grid.tsx";
import { ArchivedAsks } from "../sessions/archived.tsx";
import { GroupIcon } from "../sessions/group-icon.tsx";
import { grouped, groupOf, nextWake, type Waiting } from "../sessions/grouping.ts";
import { useLocation } from "../sessions/location.ts";
import { type Machines, RowLead, useMachineNames } from "../sessions/machines.tsx";
import { ArchivedGroup, Fold, moreOf, PinnedGroup, rowsOf } from "../sessions/session-list.tsx";
import { useSessionLists } from "../sessions/session-lists.ts";
import { Status } from "../sessions/session-row.tsx";
import { useNow } from "../sessions/use-now.ts";
import { useWaiting } from "../sessions/use-waiting.ts";
import { messages } from "../shared/messages.ts";
import { useStableStrings } from "../shared/stable.ts";
import { ampLayoutWeb } from "../shared/web-plugin.ts";
import treeStyles from "../styles/project-tree.module.css";
import styles from "../styles/session-list.module.css";
import { withoutRootThings } from "./root-things.ts";

/** The coding app's sections the tree draws the session list's groups in place of. */
const PINNED = "pi.coding.pinned-section";
const ARCHIVE = "pi.coding.archive-section";

/** The grid projects opened once already, at each sidebar's root: a new one starts open, then folds as the person leaves it. */
const Opened = ampLayoutWeb.pageSlot<readonly string[]>("grid-projects-opened", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

/** Opens each workspace of `workspaces` the first time it is one of the grid projects'. */
function useOpenOnce(model: RailModel, workspaces: ReadonlySet<WorkspaceId>): void {
	const [opened, setOpened] = usePageSlot(Opened, model.root);
	const { toggle } = model;
	useEffect(() => {
		const fresh = [...workspaces].filter((workspace) => workspace !== model.root && !opened.includes(workspace));
		if (fresh.length === 0) return;
		for (const workspace of fresh) toggle(workspace, true);
		setOpened([...opened, ...fresh]);
	}, [workspaces, opened, setOpened, toggle, model.root]);
}

/** What the rows' looks read of the list, once for the whole tree. */
type TreeFacts = {
	readonly root: WorkspaceId;
	readonly machines: Machines;
	readonly waiting: Waiting;
	readonly now: number;
};

const Facts = createContext<TreeFacts | undefined>(undefined);

/**
 * Projects: the coding app's body sections over the tree's model, Pinned and Archive the session list's. Where Kurowire
 * is on the page, the projects with a grid stand alone under New grid, the others under a fold (`GridProjects`).
 */
export function ProjectTree({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const grids = useGrids();
	const { root } = model;
	const machines = useMachineNames(root);
	const waiting = useWaiting();
	const { unfiled, returned, pinned, working, snoozed, settled } = useSessionLists(root);
	const rows = [unfiled, returned, pinned, working, snoozed, settled].flatMap(rowsOf);
	const now = useNow(nextWake(rowsOf(snoozed), Date.now()));
	const inPinned = grouped(rows, waiting, now).pinned;
	const leftOut = useStableStrings(inPinned.map((row) => row.row));
	const tree = useMemo(() => treeModel(withoutRootThings(model), new Set(leftOut)), [model, leftOut]);
	const { direct, within } = grids.workspaces;
	useOpenOnce(model, within);
	const ofGrids = useMemo(() => gridModel(tree, { direct, within }), [tree, direct, within]);
	const others = useMemo(() => otherModel(tree, { direct, within }), [tree, direct, within]);
	const facts = useMemo(() => ({ root, machines, waiting, now }), [root, machines, waiting, now]);
	// Its rows are the session list's, over the coding app's model: they draw their own lead and status.
	const pinnedGroup = (
		<PinnedGroup
			key={PINNED}
			machines={machines}
			model={model}
			more={moreOf(pinned)}
			now={now}
			rows={inPinned}
			waiting={waiting}
		/>
	);
	const archived = <ArchivedGroup key={ARCHIVE} root={root} />;
	/** The body sections but Pinned and Archive, over `over`. */
	const trees = (over: RailModel) =>
		model.sections.map((section) =>
			section.slot !== "body" || section.part === PINNED || section.part === ARCHIVE ? null : (
				<Body key={section.part} model={over} section={section} />
			),
		);
	return (
		<Facts value={facts}>
			<ArchivedAsks />
			{grids.installed ? (
				<>
					<div className={`${styles.header} ${treeStyles.newGrid}`} data-coding-rail-actions="">
						<NewGrid model={model} />
					</div>
					{pinnedGroup}
					<div data-amp-grid-projects="">
						{trees(ofGrids)}
						{grids.ready && grids.count === 0 ? <Text className={styles.note}>{t("noGrids")}</Text> : null}
					</div>
					<div className={styles.groups} data-amp-other-projects="">
						<Fold group="other" root={root}>
							{trees(others)}
						</Fold>
					</div>
					{archived}
				</>
			) : (
				model.sections.map((section) => {
					if (section.slot !== "body") return null;
					if (section.part === PINNED) return pinnedGroup;
					if (section.part === ARCHIVE) return archived;
					return <Body key={section.part} model={tree} section={section} />;
				})
			)}
		</Facts>
	);
}

/** A body section as the coding app's rail draws it. */
function Body({ section, model }: { readonly section: CodingRailSection; readonly model: RailModel }) {
	const text = useMessageText();
	const { part, title, component: Section } = section;
	return (
		<section className={`${styles.section} ${treeStyles.tree}`} data-amp-tree="" data-coding-section={part}>
			{title === undefined ? null : (
				<Heading className={styles.sectionTitle} level={3} size={6}>
					{text(title)}
				</Heading>
			)}
			<Section model={model} root={model.root} />
		</section>
	);
}

const isSession = (row: RailRow): row is RailRow & { readonly kind: "workspace" } =>
	row.kind === "workspace" && row.workspaceKind === SessionWorkspace.name && row.presence.kind === "present";

const isProject = (row: RailRow): row is RailRow & { readonly kind: "workspace" } =>
	row.kind === "workspace" && row.workspaceKind === Project.name && row.presence.kind === "present";

/** A row's look, as the model gives it (the coding app doesn't export its type). */
type RowLook = ReturnType<RailModel["look"]>;

const SESSION_ICON: RowLook["icon"] = { kind: "row", component: SessionLead };
const PROJECT_ICON: RowLook["icon"] = { kind: "row", component: ProjectIcon };

/**
 * `model` with the session list's looks for sessions and projects (see the file's head), its levels leaving out the
 * sessions `pinned` lists.
 */
export function treeModel(model: RailModel, pinned: ReadonlySet<WorkspaceId>): RailModel {
	const { look, level } = model;
	return {
		...model,
		level: (held) => {
			const shown = level(held);
			if (pinned.size === 0) return shown;
			return { ...shown, sessions: shown.sessions.filter((row) => !pinned.has(row.workspace)) };
		},
		look: (row) => {
			const own = look(row);
			// A session folding its things (all things shown) keeps its fold, which has no icon.
			if (isSession(row))
				return {
					...own,
					lead: own.lead === "disclosure" ? own.lead : "icon",
					icon: SESSION_ICON,
					mark: SessionStatus,
					line: undefined,
				};
			return isProject(row) ? { ...own, icon: PROJECT_ICON } : own;
		},
	};
}

/** The tree's facts; outside the tree (a row's sheet drawn elsewhere), none. */
const useFacts = () => use(Facts);

/** A session's lead: its machine's icon, pulsing while it works (the session row's `RowLead`). */
function SessionLead({ row }: { readonly row: RailRow }) {
	const facts = useFacts();
	const machine = useLocation(row.workspace)?.machine;
	if (facts === undefined || row.kind !== "workspace" || row.presence.kind !== "present") return null;
	return (
		<RowLead decorative machine={machine} machines={facts.machines} working={row.presence.attention === "working"} />
	);
}

/** A session's end: Done, Needs you, Failed or its wake time, else how long ago it was active (`Status`). */
function SessionStatus({ row }: { readonly row: RailRow }) {
	const facts = useFacts();
	if (facts === undefined || row.kind !== "workspace" || row.presence.kind !== "present") return null;
	const asked = facts.waiting.get(row.workspace);
	return (
		<span data-amp-tree-status="">
			<Status asks={asked !== undefined} group={groupOf(row.presence, asked, facts.now)} row={row.presence} />
		</span>
	);
}

/** A project's icon: the project's box, as its group's header in the session list. */
function ProjectIcon({ row }: { readonly row: RailRow }) {
	const facts = useFacts();
	if (facts === undefined) return null;
	return (
		<GroupIcon machines={facts.machines} groupKey={{ kind: "project", project: row.workspace }} root={facts.root} />
	);
}
