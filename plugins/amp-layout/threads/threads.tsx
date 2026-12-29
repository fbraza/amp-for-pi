// The Threads list, as Amp's sidebar (a Kurowire grid's agents left out while nothing keeps them: `grids/`): "N Need You" (a filter), Pinned, then a group by where sessions work (a
// project, a folder, a remote machine, No project: `group-keys.ts`, their icons `group-icon.tsx`; a snoozed session in its
// own group, marked with its wake time), then Archived at the bottom (its rows and their actions `archived.tsx`). All are read while folded too,
// for the counts on their headers; a list has no count of its own, so one with pages left shows how many it has read,
// and a +.
import { Button, SideNavigation, Text } from "@earendil-works/elanor-react";
import {
	bool,
	type Context,
	MyMarks,
	nullable,
	type SelectionRow,
	sessionOf,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { type LocationChoiceInput, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	LanIcon,
	NotAvailable,
	type PagedHold,
	useAction,
	useArchived,
	useHeld,
	useLinks,
	useMessages,
	usePageSlot,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { markOf, useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { leftOut, menusWithGrids } from "../grids/filters.ts";
import { useGrids } from "../grids/grids.tsx";
import { threadsPlugin } from "../plugin.ts";
import type { Location } from "../shared/at.ts";
import { ChevronDownIcon, SquarePenIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import { threadsWeb } from "../shared/web-plugin.ts";
import shared from "../styles/shared.module.css";
import styles from "../styles/threads.module.css";
import { ArchivedAsks, ArchivedRows } from "./archived.tsx";
import { Collapse } from "./collapse.tsx";
import { giveBack } from "./filing.ts";
import { GroupIcon } from "./group-icon.tsx";
import { byGroupKey, groupKeyOf, namesakes, projectFolderAside, type SessionGroup } from "./group-keys.ts";
import { useGroupName } from "./group-name.tsx";
import { filingOf, grouped, groupOf, nextWake, restTime, returnedAt, type Waiting } from "./grouping.ts";
import { useLocation } from "./location.ts";
import { type Machines, useMachineNames } from "./machines.tsx";
import { useNothingRead } from "./nothing-read.ts";
import { useProjectFolder } from "./project-name.ts";
import { SCREEN, useSessionLists } from "./session-lists.ts";
import { SessionRow } from "./session-row.tsx";
import { useNow } from "./use-now.ts";
import { useWaiting } from "./use-waiting.ts";
import { WaitOver } from "./wait-over.tsx";

type Row = SelectionRow<WorkspaceId>;
type List<Of = Row> = PagedHold<Of>;
type More = (ctx: Context) => Promise<unknown>;

const NO_READ = [] as const;

/** The person's folds, kept on this device; `null`: as the group starts. */
const Folds = threadsWeb.pageSlot<boolean | null>("fold", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

export const rowsOf = <Of,>(list: List<Of>): readonly Of[] => (list.kind === "ready" ? list.rows : []);

/** Loads the next page of each of `lists` that has one; `undefined`: none has. */
export function moreOf(...lists: readonly List<unknown>[]): More | undefined {
	const left = lists.flatMap((list) => (list.kind === "ready" && list.moreAfter ? [list.more] : []));
	return left.length === 0 ? undefined : (ctx) => Promise.all(left.map((more) => more(ctx)));
}

export function Threads({ model: given }: { readonly model: RailModel }) {
	const { t } = useWords();
	const grids = useGrids();
	const links = useLinks();
	// A grid's agent offers its grid, not to be put on one.
	const model = useMemo(
		() =>
			menusWithGrids(given, grids.agents, ({ grid, workspace }) => ({
				id: threadsPlugin.id("open-grid"),
				title: messages.message("openGrid"),
				icon: LanIcon,
				danger: false,
				kind: "run",
				run: async () => links.open({ kind: "thing", workspace, thing: grid }),
			})),
		[given, grids.agents, links],
	);
	const { root } = model;
	const machines = useMachineNames(root);
	const { unfiled, returned, revived, pinned, working, snoozed, settled } = useSessionLists(root);
	const waiting = useWaiting();
	const [needsOnly, setNeedsOnly] = usePageSlot(NeedsOnly);
	const [located, locate] = useLocated();
	// Settled sessions (filed so before Settle went) stand in the list again.
	const lists = [unfiled, returned, revived, pinned, working, snoozed, settled];
	const listed = lists.flatMap(rowsOf);
	// A grid's agents are on its grid: here only while they wait for the person, failed, or pinned by them.
	const rows = listed.filter(
		(row) =>
			!leftOut(grids.agents.has(row.row), {
				asks: waiting.has(row.row),
				failed: markOf(row) === "failed",
				pinned: filingOf(row).pinned,
			}),
	);
	const now = useNow(nextWake(rowsOf(snoozed), Date.now()));
	useReturns(rowsOf(snoozed), waiting, now);
	const groups = grouped(rows, waiting, now);
	// Pages full of agents left out would show little and More: read on while few rows show.
	const few = groups.rest.length + groups.working.length + groups.snoozed.length < FEW;
	useReadOn(
		rows.length < listed.length && few ? moreOf(unfiled, returned, revived, working, snoozed, settled) : undefined,
	);
	if (unfiled.kind === "unavailable") return <NotAvailable />;
	const failed = lists.find((list) => list.kind === "failed");
	const shared = { model, now, waiting, machines };
	// What needs the person: a session asking something, failed, or with an answer not read yet (pinned ones too); a
	// snoozed one is put off until it wakes.
	const needs = (row: Row) => waiting.has(row.row) || markOf(row) === "failed" || markOf(row) === "unread";
	const needing = [...groups.pinned, ...groups.rest].filter(needs);
	const filtering = needsOnly === true;
	// The sessions at work, waiting for the person or snoozed, newest first (one come back where it came back); only
	// those that need the person while the filter is on. Pinned ones stay in Pinned.
	const active = (
		filtering ? groups.rest.filter(needs) : [...groups.rest, ...groups.working, ...groups.snoozed]
	).toSorted((a, b) => restTime(b) - restTime(a));
	const moreActive = filtering
		? moreOf(unfiled, returned, revived, settled)
		: moreOf(unfiled, returned, revived, working, snoozed, settled);
	// A session at the root goes to its folder's or machine's group once both its location and this device's machines
	// are known.
	const keyed = byGroupKey(active, (row) =>
		groupKeyOf(
			row.row,
			row.parent,
			root,
			machines.ready ? (located.get(row.row) ?? undefined) : undefined,
			machines.here,
		),
	);
	const alike = namesakes(keyed.map(({ groupKey }) => groupKey));
	const pinnedRows = filtering ? groups.pinned.filter(needs) : groups.pinned;
	return (
		<>
			<ErrorLine text={failed?.kind === "failed" ? failed.error : undefined} />
			<ArchivedAsks />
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
			<PinnedGroup {...shared} more={moreOf(pinned)} rows={pinnedRows} />
			<div className={`${styles.groups} ${styles.keyedGroups}`} data-coding-places={root}>
				{keyed.map((group) => (
					<GroupFold
						group={group}
						key={group.key}
						machines={machines}
						model={model}
						namesake={alike.has(group.key)}
					>
						<Rows {...shared} nested keyed rows={group.rows} />
					</GroupFold>
				))}
				{active.length === 0 && unfiled.kind === "ready" ? <Note text={t("activeEmpty")} /> : null}
				{moreActive === undefined ? null : <MoreButton more={moreActive} />}
				<ArchivedGroup root={root} />
			</div>
		</>
	);
}

/** Under this many rows, pages with agents left out are read on. */
const FEW = 12;

/** Loads `more`'s page whenever it is given, one at a time. */
function useReadOn(more: More | undefined): void {
	const { run, pending, error } = useAction();
	useEffect(() => {
		if (more !== undefined && !pending && error === undefined) void run(more);
	}, [more, pending, error, run]);
}

/** Pinned, its sessions `rows` (none: nothing drawn), as the Threads list and the project tree draw it. */
export function PinnedGroup({
	rows,
	more,
	...shared
}: RowsProps & { readonly rows: readonly Row[]; readonly more: More | undefined }) {
	const { root } = shared.model;
	return (
		<div className={styles.groups} data-coding-pinned={root}>
			{rows.length === 0 ? null : (
				<Fold count={rows.length} group="pinned" more={more} root={root}>
					<Rows {...shared} nested rows={rows} />
				</Fold>
			)}
		</div>
	);
}

/**
 * Archived at the bottom, the archived sessions at `root`, as the Threads list and the project tree draw it (each
 * draws `ArchivedAsks` too, the questions that outlive a row).
 */
export function ArchivedGroup({ root }: { readonly root: WorkspaceId }) {
	const { t } = useWords();
	const archived = useArchived(root, SCREEN);
	const rows = rowsOf(archived).filter((row) => row.kind === SessionWorkspace.name);
	return (
		<div className={`${styles.groups} ${styles.bottom}`}>
			<Fold count={rows.length} group="archived" more={moreOf(archived)} root={root}>
				<Listed empty={t("archivedEmpty")} list={archived} none={rows.length === 0}>
					<ArchivedRows rows={rows} />
				</Listed>
			</Fold>
		</div>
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
	const chosen = useLocation(session);
	const machine = chosen === undefined ? undefined : (chosen?.machine ?? null);
	const folder = chosen?.folder;
	useEffect(() => {
		if (machine === undefined) return;
		locate(session, machine === null || folder === undefined ? null : { machine, folder });
	}, [locate, session, machine, folder]);
	return null;
}

/**
 * A group by where its sessions work, Amp's: its icon, its name (a project's own, then muted its start folder's last part where that
 * differs, the full path in the tip; a folder's; a remote machine's name; or No project), a hairline;
 * under the pointer a new thread, its count and its chevron, down while open and
 * right while folded. The count shows also while folded, and always for No project. A press anywhere on the header
 * folds it, its rows sliding up under it.
 */
function GroupFold({
	group,
	model,
	machines,
	namesake,
	children,
}: {
	readonly group: SessionGroup<Row>;
	readonly model: RailModel;
	readonly machines: Machines;
	/** Another folder group on its machine is named alike: it says the folder it is in too. */
	readonly namesake: boolean;
	readonly children: ReactNode;
}) {
	const label = useId();
	const [chosen, setChosen] = usePageSlot(Folds, `${model.root} ${group.key}`);
	const open = chosen ?? true;
	const { groupKey } = group;
	const name = useGroupName(groupKey, model, machines, namesake);
	const projectFolder = useProjectFolder(groupKey.kind === "project" ? groupKey.project : model.root);
	const startFolder = groupKey.kind === "project" ? projectFolder?.folder : undefined;
	const aside = projectFolderAside(name, startFolder);
	return (
		<section aria-labelledby={label} data-amp-group={group.key} data-amp-group-kind={groupKey.kind}>
			<div className={styles.groupHead}>
				<Button
					aria-expanded={open}
					className={styles.fold}
					hierarchy="tertiary"
					onClick={() => setChosen(!open)}
					title={groupKey.kind === "folder" ? groupKey.folder : startFolder}
				>
					<GroupIcon machines={machines} groupKey={groupKey} root={model.root} />
					<span className={styles.groupName} id={label}>
						{name}
					</span>
					{aside === undefined ? null : (
						<span className={styles.groupAside} data-amp-project-folder="">
							{aside}
						</span>
					)}
					<span className={shared.srOnly}>{group.rows.length}</span>
				</Button>
				{groupKey.kind === "project" || groupKey.kind === "none" ? (
					<NewThreadIn
						model={model}
						name={name === "" ? undefined : name}
						workspace={groupKey.kind === "project" ? groupKey.project : model.root}
					/>
				) : (
					<NewThreadThere
						at={
							groupKey.kind === "folder"
								? { kind: "folder", location: { machine: groupKey.machine, folder: groupKey.folder } }
								: { kind: "scratch", machine: groupKey.machine }
						}
						model={model}
						name={name}
					/>
				)}
				<span aria-hidden="true" className={styles.groupEnd} data-amp-open={open ? "" : undefined}>
					<span className={styles.count} data-amp-count-shown={groupKey.kind === "none" ? "" : undefined}>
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

/** A new session in a group's workspace (a project, or the rail's root for No project): the start screen there. */
function NewThreadIn({
	workspace,
	name,
	model,
}: {
	readonly workspace: WorkspaceId;
	readonly name: string | undefined;
	readonly model: RailModel;
}) {
	const links = useLinks();
	return (
		<NewThreadButton
			name={name}
			onClick={() =>
				links.open({ kind: "workspace", workspace: model.root }, { kind: "piece", piece: ["~new", workspace] })
			}
			workspace={workspace}
		/>
	);
}

/**
 * A new thread working where a folder's or a machine's group works (`at`: the folder on its machine, or a scratch
 * folder on the machine), at the rail's root: Pi's start screen takes a workspace from its address, never a location, so
 * the session is made here, as the start screen makes one (the Defaults' model, Private as they say, named by its first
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
	const nothingRead = useNothingRead();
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
								name: t("newSessionName"),
								input: {
									model: chosen,
									...(defaults?.shared === false ? { shared: false } : {}),
									location: at,
									nameFromFirstMessage: true,
								},
							},
							ctx,
						);
						await nothingRead(sessionOf(workspace), ctx);
						links.open({ kind: "workspace", workspace });
					});
				}}
				workspace={root}
			/>
			<ErrorLine text={action.error} />
		</>
	);
}

/** Amp's new thread on a group's header: its square pen, its tip above. */
function NewThreadButton({
	workspace,
	name,
	busy = false,
	onClick,
}: {
	readonly workspace: WorkspaceId;
	readonly name: string | undefined;
	readonly busy?: boolean;
	readonly onClick: () => void;
}) {
	const { t } = useWords();
	return (
		<Tip
			label={t("newSession")}
			side="top"
			trigger={
				<button
					aria-label={name === undefined ? t("newSession") : t("newInProject", name)}
					className={styles.groupAction}
					data-amp-new-in={workspace}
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

/**
 * Stores each snooze that is over as a return, once: the group already shows it, and a refused write isn't repeated.
 */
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

/** The groups under a fold of `Fold`'s: Pinned and Archived, and Projects' Other projects. */
type Folded = "pinned" | "archived" | "other";

/** Pinned starts open, Archived folded. */
const STARTS_OPEN: ReadonlySet<Folded> = new Set(["pinned"]);

/** A group under its fold: its name, how many it shows, and More below its rows. */
export function Fold({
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

export type RowsProps = {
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
	keyed = false,
	...shared
}: RowsProps & { readonly rows: readonly Row[]; readonly nested?: boolean; readonly keyed?: boolean }) {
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
							keyed={keyed}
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
