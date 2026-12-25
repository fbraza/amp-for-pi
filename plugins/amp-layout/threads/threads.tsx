// The Threads list, as Amp's sidebar: "N Need You" (a filter), Pinned, then a group per place where sessions work (a
// project, a remote machine, No Project: `places.ts`), then Inactive (snoozed and settled) and Archived at the bottom.
// All are read while folded too, for the counts on their headers; a list has no count of its own, so one with pages
// left shows how many it has read, and a +.
import { Button, SideNavigation, Text } from "@earendil-works/elanor-react";
import {
	type ArchivedRow,
	bool,
	type Context,
	MyMarks,
	nullable,
	type SelectionRow,
	sessionOf,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { type LocationChoiceInput, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	NotAvailable,
	type PagedHold,
	useAction,
	useArchived,
	useHeld,
	useLinks,
	useMessages,
	usePageSlot,
	useSelection,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { markOf, TimeAgo, useConversationLocation, useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import {
	PinnedSessions,
	ReturnedSessions,
	RevivedSessions,
	SettledSessions,
	SnoozedSessions,
	UnfiledSessions,
	WorkingSessions,
} from "../contract.ts";
import { threadsPlugin } from "../plugin.ts";
import { ChevronDownIcon, FolderIcon, NoProjectIcon, SquarePenIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import { threadsWeb } from "../shared/web-plugin.ts";
import styles from "../styles/threads.module.css";
import { Collapse } from "./collapse.tsx";
import { giveBack } from "./filing.ts";
import { filingOf, grouped, groupOf, inboxTime, nextWake, returnedAt, type Waiting } from "./grouping.ts";
import { byPlace, folderName, type Location, type Place, type PlaceGroup, placeOf } from "./places.ts";
import { useProjectName } from "./project-name.ts";
import { MachineIcon, type Machines, SessionRow, useMachineNames } from "./session-row.tsx";
import { useNow } from "./use-now.ts";
import { useWaiting } from "./use-waiting.ts";
import { WaitOver } from "./wait-over.tsx";

type Row = SelectionRow<WorkspaceId>;
type List<Of = Row> = PagedHold<Of>;
type More = (ctx: Context) => Promise<unknown>;

/** The lists' screen: the rail's own, so moving about in the app opens no new list. */
export const SCREEN = { screen: threadsPlugin.id("rail") };
const NO_READ = [] as const;

/** The person's folds, kept on this device; `null`: as the group starts. */
const Folds = threadsWeb.pageSlot<boolean | null>("fold", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

const rowsOf = <Of,>(list: List<Of>): readonly Of[] => (list.kind === "ready" ? list.rows : []);

/** Loads the next page of each of `lists` that has one; `undefined`: none has. */
function moreOf(...lists: readonly List<unknown>[]): More | undefined {
	const left = lists.flatMap((list) => (list.kind === "ready" && list.moreAfter ? [list.more] : []));
	return left.length === 0 ? undefined : (ctx) => Promise.all(left.map((more) => more(ctx)));
}

export function Threads({ model }: { readonly model: RailModel }) {
	const { t } = useWords();
	const { root } = model;
	const machines = useMachineNames(root);
	const options = { workspace: root, ...SCREEN };
	const unfiled = useSelection(UnfiledSessions, options);
	const returned = useSelection(ReturnedSessions, options);
	const revived = useSelection(RevivedSessions, options);
	const pinned = useSelection(PinnedSessions, options);
	const working = useSelection(WorkingSessions, options);
	const snoozed = useSelection(SnoozedSessions, options);
	const settled = useSelection(SettledSessions, options);
	const archived = useArchived(root, SCREEN);
	const waiting = useWaiting();
	const [needsOnly, setNeedsOnly] = usePageSlot(NeedsOnly);
	const [located, locate] = useLocated();
	const lists = [unfiled, returned, revived, pinned, working, snoozed];
	const rows = lists.flatMap(rowsOf);
	const now = useNow(nextWake(rowsOf(snoozed), Date.now()));
	useReturns(rowsOf(snoozed), waiting, now);
	const groups = grouped(rows, waiting, now);
	if (unfiled.kind === "unavailable") return <NotAvailable />;
	const failed = lists.find((list) => list.kind === "failed");
	const shared = { model, now, waiting, machines };
	const settledRows = grouped(rowsOf(settled), waiting, now).settled;
	const archivedRows = rowsOf(archived).filter((row) => row.kind === SessionWorkspace.name);
	// What needs the person: a session asking something, failed, or with an answer not read yet (pinned ones too).
	const needs = (row: Row) => waiting.has(row.row) || markOf(row) === "failed" || markOf(row) === "unread";
	const needing = [...groups.pinned, ...groups.inbox].filter(needs);
	const filtering = needsOnly === true;
	// The sessions at work or waiting for the person, newest first (one come back where it came back); only those that
	// need the person while the filter is on. Pinned ones stay in Pinned.
	const active = (filtering ? groups.inbox.filter(needs) : [...groups.inbox, ...groups.working]).toSorted(
		(a, b) => inboxTime(b) - inboxTime(a),
	);
	const moreActive = filtering ? moreOf(unfiled, returned, revived) : moreOf(unfiled, returned, revived, working);
	// A session at the root goes to its folder's or machine's group once both its location and this device's machines
	// are known.
	const places = byPlace(active, (row) =>
		placeOf(
			row.row,
			row.parent,
			root,
			machines.ready ? (located.get(row.row) ?? undefined) : undefined,
			machines.here,
		),
	);
	const inactive = groups.snoozed.length + settledRows.length;
	const pinnedRows = filtering ? groups.pinned.filter(needs) : groups.pinned;
	return (
		<>
			<ErrorLine text={failed?.kind === "failed" ? failed.error : undefined} />
			{groups.snoozed.map((row) => (
				<WaitOver key={row.row} row={row} />
			))}
			{active.flatMap((row) =>
				row.parent === root ? [<Locate key={row.row} locate={locate} session={row.row} />] : [],
			)}
			<button
				aria-pressed={filtering}
				className={styles.needs}
				data-amp-needs={needing.length}
				onClick={() => setNeedsOnly(!filtering)}
				title={t("needYouFilter")}
				type="button"
			>
				{needing.length === 0 ? null : <span aria-hidden="true" className={styles.needsDot} />}
				{t("needYou", needing.length, moreActive !== undefined)}
			</button>
			<div className={styles.groups} data-coding-pinned={root}>
				{pinnedRows.length === 0 ? null : (
					<Fold count={pinnedRows.length} group="pinned" more={moreOf(pinned)} root={root}>
						<Rows {...shared} nested rows={pinnedRows} />
					</Fold>
				)}
			</div>
			<div className={`${styles.groups} ${styles.places}`} data-coding-places={root}>
				{places.map((group) => (
					<PlaceFold group={group} key={group.key} machines={machines} model={model}>
						<Rows {...shared} nested placed rows={group.rows} />
					</PlaceFold>
				))}
				{active.length === 0 && unfiled.kind === "ready" ? <Note text={t("activeEmpty")} /> : null}
				{moreActive === undefined ? null : <MoreButton more={moreActive} />}
				<div className={`${styles.groups} ${styles.bottom}`}>
					<Fold count={inactive} group="inactive" more={moreOf(snoozed, settled)} root={root}>
						<Rows {...shared} rows={groups.snoozed} />
						<Listed empty={t("inactiveEmpty")} list={settled} none={inactive === 0}>
							<Rows {...shared} rows={settledRows} />
						</Listed>
					</Fold>
					<Fold count={archivedRows.length} group="archived" more={moreOf(archived)} root={root}>
						<Listed empty={t("archivedEmpty")} list={archived} none={archivedRows.length === 0}>
							<ul className={styles.archived}>
								{archivedRows.map((row) => (
									<ArchivedSession key={row.workspace} row={row} />
								))}
							</ul>
						</Listed>
					</Fold>
				</div>
			</div>
		</>
	);
}

/** Whether the list shows only the sessions that need the person ("N Need You" pressed), on this device. */
const NeedsOnly = threadsWeb.pageSlot<boolean | null>("needs-only", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

/** Where a session works as its `Locate` tells it; `null`: nowhere yet. */
type Located = ReadonlyMap<WorkspaceId, Location | null>;

/** Where the sessions at the root work, as each one's `Locate` tells it, by session. */
function useLocated(): readonly [Located, (session: WorkspaceId, location: Location | null) => void] {
	const [located, setLocated] = useState<Located>(() => new Map());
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
	return [located, locate];
}

/** Tells the list where a session at the root works, which decides its group. Draws nothing. */
function Locate({
	session,
	locate,
}: {
	readonly session: WorkspaceId;
	readonly locate: (session: WorkspaceId, location: Location | null) => void;
}) {
	const where = useConversationLocation(sessionOf(session), undefined);
	const chosen = where.kind === "ready" ? where.chosen : undefined;
	const machine = chosen === undefined ? undefined : (chosen?.machine ?? null);
	const folder = chosen?.folder;
	useEffect(() => {
		if (machine === undefined) return;
		locate(session, machine === null || folder === undefined ? null : { machine, folder });
	}, [locate, session, machine, folder]);
	return null;
}

/**
 * A place's group, Amp's: its icon, its name (a project's folder, a remote machine's name, or No Project), a hairline;
 * under the pointer a new thread, its count and its chevron, down while open and
 * right while folded. The count shows also while folded, and always for No Project. A press anywhere on the header
 * folds it, its rows sliding up under it.
 */
function PlaceFold({
	group,
	model,
	machines,
	children,
}: {
	readonly group: PlaceGroup<Row>;
	readonly model: RailModel;
	readonly machines: Machines;
	readonly children: ReactNode;
}) {
	const { t } = useWords();
	const label = useId();
	const [chosen, setChosen] = usePageSlot(Folds, `${model.root} ${group.key}`);
	const open = chosen ?? true;
	const { place } = group;
	return (
		<section aria-labelledby={label} data-amp-group={group.key} data-amp-place={place.kind}>
			<div className={styles.placeHead}>
				<Button
					aria-expanded={open}
					className={styles.fold}
					hierarchy="tertiary"
					onClick={() => setChosen(!open)}
					title={place.kind === "folder" ? place.folder : undefined}
				>
					<span aria-hidden="true" className={styles.placeIcon}>
						<PlaceIcon machines={machines} place={place} />
					</span>
					<span className={styles.placeName} id={label}>
						{place.kind === "project" ? (
							<ProjectName model={model} project={place.project} />
						) : place.kind === "folder" ? (
							(folderName(place.folder) ?? place.folder)
						) : place.kind === "machine" ? (
							(machines.names.get(place.machine) ?? place.machine)
						) : (
							t("noProject")
						)}
					</span>
					<span className={styles.hidden}>{group.rows.length}</span>
				</Button>
				{place.kind === "project" ? (
					<NewInProject model={model} project={place.project} />
				) : place.kind === "none" ? (
					<NewThreadIn model={model} name={t("noProject")} place={model.root} />
				) : (
					<NewThreadThere
						at={
							place.kind === "folder"
								? { kind: "folder", location: { machine: place.machine as MachineId, folder: place.folder } }
								: { kind: "scratch", machine: place.machine as MachineId }
						}
						model={model}
						name={
							place.kind === "folder"
								? (folderName(place.folder) ?? place.folder)
								: (machines.names.get(place.machine) ?? place.machine)
						}
					/>
				)}
				<span aria-hidden="true" className={styles.placeEnd} data-amp-open={open ? "" : undefined}>
					<span className={styles.count} data-amp-count-shown={place.kind === "none" ? "" : undefined}>
						{group.rows.length}
					</span>
					<span className={styles.chevron}>
						<ChevronDownIcon />
					</span>
				</span>
			</div>
			<Collapse open={open}>{children}</Collapse>
		</section>
	);
}

function PlaceIcon({ place, machines }: { readonly place: Place; readonly machines: Machines }) {
	if (place.kind === "project" || place.kind === "folder") return <FolderIcon />;
	if (place.kind === "none") return <NoProjectIcon />;
	return <MachineIcon decorative machine={place.machine} machines={machines} />;
}

function ProjectName({ project, model }: { readonly project: WorkspaceId; readonly model: RailModel }) {
	return <>{useProjectName(project, model)}</>;
}

/** A new thread in a project: its start screen there, named by the project. */
function NewInProject({ project, model }: { readonly project: WorkspaceId; readonly model: RailModel }) {
	const name = useProjectName(project, model);
	return <NewThreadIn model={model} name={name === "" ? undefined : name} place={project} />;
}

/** A new thread in a group's place (a project, or the rail's root for No Project): the start screen there. */
function NewThreadIn({
	place,
	name,
	model,
}: {
	readonly place: WorkspaceId;
	readonly name: string | undefined;
	readonly model: RailModel;
}) {
	const links = useLinks();
	return (
		<NewThreadButton
			name={name}
			onClick={() =>
				links.open({ kind: "workspace", workspace: model.root }, { kind: "piece", piece: ["~new", place] })
			}
			place={place}
		/>
	);
}

/**
 * A new thread working where a folder's or a machine's group works (`at`: the folder on its machine, or a scratch folder
 * on the machine), at the rail's root: Pi's start screen takes a place from its address, never a location, so the
 * session is made here, as the start screen makes one (the Defaults' model, Private as they say, named by its first
 * message), and opens, its composer waiting for that message. Until it can be made here (still loading, no right to
 * make, no model yet), the press opens the start screen, which says why.
 */
function NewThreadThere({
	at,
	name,
	model,
}: {
	readonly at: LocationChoiceInput;
	readonly name: string;
	readonly model: RailModel;
}) {
	const { t } = useWords();
	const links = useLinks();
	const { root } = model;
	const held = useWorkspace(root, NO_READ);
	const make = held.kind === "ready" ? held.held.can.make : undefined;
	const nearest = useNearestDefaults(root);
	const offered = useSessionModels(root, "new");
	const action = useAction();
	const defaults = nearest.kind === "ready" ? nearest.defaults : undefined;
	const chosen = defaults?.model ?? firstOffered(offered.kind === "ready" ? offered.rows : undefined);
	const start = () => links.open({ kind: "workspace", workspace: root }, { kind: "piece", piece: ["~new", root] });
	return (
		<>
			<NewThreadButton
				busy={action.pending}
				name={name}
				onClick={() => {
					if (make === undefined || nearest.kind !== "ready" || offered.kind !== "ready" || chosen === null)
						return start();
					void action.run(async (ctx) => {
						const { workspace } = await make.makeWorkspace(
							{
								kind: SessionWorkspace.name,
								name: t("newThreadName"),
								input: {
									model: chosen,
									...(defaults?.shared === false ? { shared: false } : {}),
									location: at,
									nameFromFirstMessage: true,
								},
							},
							ctx,
						);
						links.open({ kind: "workspace", workspace });
					});
				}}
				place={root}
			/>
			<ErrorLine text={action.error} />
		</>
	);
}

/** Amp's new thread on a group's header: its square pen, its tip above. */
function NewThreadButton({
	place,
	name,
	busy = false,
	onClick,
}: {
	readonly place: WorkspaceId;
	readonly name: string | undefined;
	readonly busy?: boolean;
	readonly onClick: () => void;
}) {
	const { t } = useWords();
	return (
		<Tip
			label={t("newThreadTip")}
			side="top"
			trigger={
				<button
					aria-label={name === undefined ? t("newThread") : t("newInProject", name)}
					className={styles.placeAction}
					data-amp-new-in={place}
					disabled={busy}
					onClick={onClick}
					type="button"
				/>
			}
		>
			<SquarePenIcon />
		</Tip>
	);
}

const useWords = () => useMessages(messages);

/** Stores each snooze that is over as a return, once: the group already shows it, and a refused write isn't repeated. */
function useReturns(rows: readonly Row[], waiting: Waiting, now: number): void {
	const hold = useHeld(MyMarks, {}, NO_READ);
	const marks = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(marks);
	const asked = useRef(new Set<string>());
	useEffect(() => {
		if (marks === undefined) return;
		for (const row of rows) {
			const at = returnedAt(row, waiting.get(row.row), now);
			const key = `${row.row} ${filingOf(row).until}`;
			if (at === undefined || asked.current.has(key)) continue;
			asked.current.add(key);
			void overlap((ctx) => giveBack((args, each) => marks.plain.set(args, each), row.row, at, ctx));
		}
	}, [marks, overlap, rows, waiting, now]);
}

/** The groups under a fold of `Fold`'s: Pinned, Inactive (snoozed and settled) and Archived. */
type Folded = "pinned" | "inactive" | "archived";

/** Pinned starts open, Inactive and Archived folded. */
const STARTS_OPEN: ReadonlySet<Folded> = new Set(["pinned"]);

/** A group under its fold: its name, how many it shows, and More below its rows. */
function Fold({
	root,
	group,
	count,
	more,
	children,
}: {
	readonly root: WorkspaceId;
	readonly group: Folded;
	readonly count?: number;
	readonly more?: More | undefined;
	readonly children: ReactNode;
}) {
	const { t } = useWords();
	const label = useId();
	const [chosen, setChosen] = usePageSlot(Folds, `${root} ${group}`);
	const open = chosen ?? STARTS_OPEN.has(group);
	return (
		<section aria-labelledby={label} data-amp-group={group}>
			<Button
				aria-expanded={open}
				className={styles.fold}
				hierarchy="tertiary"
				onClick={() => setChosen(!open)}
				{...(group === "archived" ? { "data-coding-archive-fold": "" } : {})}
			>
				<span id={label}>{t(group)}</span>
				{count === undefined || count === 0 ? null : (
					<span className={styles.count}>{more === undefined ? count : `${count}+`}</span>
				)}
			</Button>
			<Collapse open={open}>
				{children}
				{more !== undefined ? <MoreButton more={more} /> : null}
			</Collapse>
		</section>
	);
}

function MoreButton({ more }: { readonly more: More }) {
	const { t } = useWords();
	const action = useAction();
	return (
		<>
			<Button className={styles.more} hierarchy="tertiary" onClick={() => void action.run(more)}>
				{t("more")}
			</Button>
			<ErrorLine text={action.error} />
		</>
	);
}

function Note({ text }: { readonly text: string }) {
	return <Text className={styles.note}>{text}</Text>;
}

type RowsProps = {
	readonly model: RailModel;
	readonly now: number;
	readonly waiting: Waiting;
	readonly machines: Machines;
};

function Rows({
	rows,
	now,
	waiting,
	nested = false,
	placed = false,
	...shared
}: RowsProps & { readonly rows: readonly Row[]; readonly nested?: boolean; readonly placed?: boolean }) {
	return (
		<SideNavigation.Root>
			<SideNavigation.List className={styles.list}>
				{rows.map((row) => {
					const asked = waiting.get(row.row);
					const group = groupOf(row, asked, now);
					return (
						<SessionRow
							{...shared}
							asks={asked !== undefined}
							group={group}
							key={row.row}
							nested={nested}
							placed={placed}
							row={row}
						/>
					);
				})}
			</SideNavigation.List>
		</SideNavigation.Root>
	);
}

/** A list's rows, or why there are none; `none`: none of those read belong to the group. */
function Listed({
	list,
	none,
	empty,
	children,
}: {
	readonly list: List<unknown>;
	readonly none: boolean;
	readonly empty: string;
	readonly children: ReactNode;
}) {
	if (list.kind === "loading") return null;
	if (list.kind === "unavailable") return <NotAvailable />;
	if (list.kind === "failed") return <ErrorLine text={list.error} />;
	return none && !list.moreAfter ? <Note text={empty} /> : children;
}

/** An archived session can't be opened: a press restores it first. Plain text where its place gives no Move. */
function ArchivedSession({ row }: { readonly row: ArchivedRow }) {
	const { t } = useWords();
	const links = useLinks();
	const place = useWorkspace(row.parent, NO_READ);
	const held = place.kind === "ready" ? place.held : undefined;
	const action = useAction(held);
	const move = held?.can.move;
	const line = (
		<>
			<span className={styles.name}>{row.name}</span>
			<TimeAgo at={row.archivedAt} />
		</>
	);
	return (
		<li data-amp-archived={row.workspace}>
			{move === undefined ? (
				<span className={styles.archivedLine}>{line}</span>
			) : (
				<Button
					aria-label={t("restore", row.name)}
					className={styles.archivedLine}
					hierarchy="tertiary"
					onClick={() =>
						void action.run(async (ctx) => {
							await move.archiveWorkspace({ workspace: row.workspace, archived: false }, ctx);
							links.open({ kind: "workspace", workspace: row.workspace });
						})
					}
					pending={action.pending}
				>
					{line}
				</Button>
			)}
			<ErrorLine text={action.error} />
		</li>
	);
}
