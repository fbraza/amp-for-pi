// The sidebar's Projects: the coding app's project tree drawn as the Threads list draws its groups and rows. The tree
// stays Pi's (its levels, folds, links, menus, drag, rename, a level's things), its rows `RailRowView`, so what changes
// is what the model it is drawn over says of a row (`treeModel`): a session's lead is the icon of the machine it
// works on, pulsing while it works, its end its status in words (`Status`, the Threads row's), else its time; a
// project's icon is its group's (`PlaceIcon`: `folder-git` for a repository). Pinned and Archived are the Threads
// list's own groups, in the places of the coding app's Pinned and Archive sections: Pinned lists what the Threads
// list's Pinned does, and the tree leaves those sessions out of their levels, as the coding app's Pinned has it
// leave its own out (Amp's sidebar never draws that section, so Pin and Unpin on every row are this plugin's,
// `threads/actions.ts`). The look's parts are drawn inside the coding app's rows, so they read the list's facts (the
// machines, the open requests, the time) from a context the tree provides, held once for every row. The tree has no
// root's own things (`root-things.ts`).
import { Heading } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useMessageText } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { createContext, use, useMemo } from "react";
import { useStableStrings } from "../shared/stable.ts";
import treeStyles from "../styles/project-tree.module.css";
import styles from "../styles/threads.module.css";
import { ArchivedAsks } from "../threads/archived.tsx";
import { grouped, groupOf, nextWake, type Waiting } from "../threads/grouping.ts";
import { useLocation } from "../threads/location.ts";
import { type Machines, RowLead, useMachineNames } from "../threads/machines.tsx";
import { PlaceIcon } from "../threads/place-icon.tsx";
import { useSessionLists } from "../threads/session-lists.ts";
import { Status } from "../threads/session-row.tsx";
import { ArchivedGroup, moreOf, PinnedGroup, rowsOf } from "../threads/threads.tsx";
import { useNow } from "../threads/use-now.ts";
import { useWaiting } from "../threads/use-waiting.ts";
import { withoutRootThings } from "./root-things.ts";

/** The coding app's sections the tree draws the Threads list's groups in place of. */
const PINNED = "pi.coding.pinned-section";
const ARCHIVE = "pi.coding.archive-section";

/** What the rows' looks read of the list, once for the whole tree. */
type TreeFacts = {
	readonly root: WorkspaceId;
	readonly machines: Machines;
	readonly waiting: Waiting;
	readonly now: number;
};

const Facts = createContext<TreeFacts | undefined>(undefined);

/** Projects: the coding app's body sections over the tree's model, Pinned and Archive the Threads list's. */
export function ProjectTree({ model }: { readonly model: RailModel }) {
	const { root } = model;
	const machines = useMachineNames(root);
	const waiting = useWaiting();
	const { unfiled, returned, revived, pinned, working, snoozed, settled } = useSessionLists(root);
	const rows = [unfiled, returned, revived, pinned, working, snoozed, settled].flatMap(rowsOf);
	const now = useNow(nextWake(rowsOf(snoozed), Date.now()));
	const inPinned = grouped(rows, waiting, now).pinned;
	const leftOut = useStableStrings(inPinned.map((row) => row.row));
	const tree = useMemo(() => treeModel(withoutRootThings(model), new Set(leftOut)), [model, leftOut]);
	const facts = useMemo(() => ({ root, machines, waiting, now }), [root, machines, waiting, now]);
	return (
		<Facts value={facts}>
			<ArchivedAsks />
			{model.sections.map((section) => {
				if (section.slot !== "body") return null;
				if (section.part === PINNED)
					return (
						// Its rows are the Threads list's, over the coding app's model: they draw their own lead and status.
						<PinnedGroup
							key={section.part}
							machines={machines}
							model={model}
							more={moreOf(pinned)}
							now={now}
							rows={inPinned}
							waiting={waiting}
						/>
					);
				if (section.part === ARCHIVE) return <ArchivedGroup key={section.part} root={root} />;
				return <Body key={section.part} model={tree} section={section} />;
			})}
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
 * `model` with the Threads list's looks for sessions and projects (see the file's head), its levels leaving out the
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

/** A session's lead: its machine's icon, pulsing while it works (the Threads row's `RowLead`). */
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

/** A project's icon: its folder's, `folder-git` for a repository, as its group's header in the Threads list. */
function ProjectIcon({ row }: { readonly row: RailRow }) {
	const facts = useFacts();
	if (facts === undefined) return null;
	return <PlaceIcon machines={facts.machines} place={{ kind: "project", project: row.workspace }} root={facts.root} />;
}
