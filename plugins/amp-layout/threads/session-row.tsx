// A session's row as Amp draws a thread: the icon of the machine it works on (pulsing while the thread works, Amp's
// running icon), its name and status (colored as the threads plugin has it; none drawn while it works), and a second
// line only for what the group doesn't say already: outside a project its own folder, and its pull requests. Under a
// pointer Snooze and Settle take the status's place. Its subagents' conversations stand nested under it, as Amp nests a
// thread's children, behind a fold of their own.
//
// The first line is Pi Roam's own `RailRowView`, so opening, renaming, dragging, the right-click menu and the focus
// after a move stay the coding app's; `session-row.module.css` stretches its link over the whole row and hides the
// end it draws (its time and, with a pointer, its ⋯).
import { Button, IconButton, SideNavigation, Tooltip } from "@earendil-works/elanor-react";
import {
	bool,
	type Context,
	nullable,
	type SelectionRow,
	sessionOf,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { SshHost } from "@earendil-works/pi-roam/v1/ssh";
import {
	ErrorLine,
	InboxIcon,
	TaskAltIcon,
	useAction,
	useLinks,
	useMessages,
	useNarrowViewport,
	usePageSlot,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { type RailModel, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import {
	markOf,
	reasonOf,
	TimeAgo,
	useConversationLocation,
	usePaneConversations,
} from "@earendil-works/pi-roam/v1/web/sessions";
import { SubagentPane } from "@earendil-works/pi-roam/v1/web/subagents";
import { type CSSProperties, memo, type ReactElement, type ReactNode, type RefObject, useMemo, useRef } from "react";
import {
	ArchiveIcon,
	CheckLineIcon,
	ChevronUpIcon,
	ClockIcon,
	DeviceIcon,
	FolderIcon,
	OrbIcon,
	RunnerIcon,
} from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import { threadsWeb } from "../shared/web-plugin.ts";
import styles from "../styles/session-row.module.css";
import threadsStyles from "../styles/threads.module.css";
import { askAfterMenu } from "./asking.ts";
import { Collapse } from "./collapse.tsx";
import { giveBack, settle, snooze } from "./filing.ts";
import { filingOf, type Group } from "./grouping.ts";
import { leadingEmoji } from "./leading-emoji.ts";
import { heldMarks } from "./marks-held.ts";
import { folderName, isHome, isScratch } from "./places.ts";
import { endOf, wakeLabel } from "./presets.ts";
import { hue, initials } from "./project-badge.ts";
import { useProjectName } from "./project-name.ts";
import { PullLinks } from "./pull-links.tsx";
import { railRowOf } from "./rail-rows.ts";
import { language } from "./snooze-choices.ts";
import { SnoozeMenu } from "./snooze-menu.tsx";
import { useWorkingSubagents } from "./working-subagents.ts";

type Row = SelectionRow<WorkspaceId>;

/** The machines' names, which of them Pi Roam itself runs on (`ready` once that is known), and which are SSH hosts. */
export type Machines = {
	readonly names: ReadonlyMap<string, string>;
	readonly here: ReadonlySet<string>;
	readonly ready: boolean;
	readonly ssh: ReadonlySet<string>;
};

export function useMachineNames(root: WorkspaceId): Machines {
	const machines = useMachines(root);
	const devices = useThings(root, { kind: ThisDevice });
	const hosts = useThings(root, { kind: SshHost });
	const named = machines.kind === "ready" ? machines.rows : undefined;
	const here = devices.kind === "ready" ? devices.rows : undefined;
	const ssh = hosts.kind === "ready" ? hosts.rows : undefined;
	return useMemo(
		() => ({
			names: new Map(named?.map(({ machine, name }) => [machine, name])),
			here: new Set(here?.map(({ thing }) => thing)),
			ready: here !== undefined,
			ssh: new Set(ssh?.map(({ thing }) => thing)),
		}),
		[named, here, ssh],
	);
}

/**
 * A machine's icon by its kind, as Amp marks a thread's executor: this device a laptop, an SSH host a runner, any other
 * kind (a VM, a cloud machine) an orb. A machine named with a leading emoji shows the emoji instead.
 */
export function MachineIcon({
	machine,
	machines,
	decorative = false,
}: {
	readonly machine: string;
	readonly machines: Machines;
	/** Inside a control already named (a group's header, a subagent's row): no name of its own. */
	readonly decorative?: boolean;
}) {
	const { t } = useMessages(messages);
	const name = machines.names.get(machine) ?? t("otherMachine");
	const kind = kindOf(machine, machines);
	const Icon = KIND_ICONS[kind];
	const named = decorative ? { "aria-hidden": true } : { "aria-label": name, role: "img", title: name };
	return (
		<span className={styles.machine} data-amp-machine={kind} {...named}>
			{leadingEmoji(name)?.emoji ?? <Icon />}
		</span>
	);
}

const KIND_ICONS = { device: DeviceIcon, runner: RunnerIcon, orb: OrbIcon } as const;

/**
 * A row's lead: the icon of the machine it works on (none while that isn't known), which pulses while the row works as
 * Amp's running icon does (`data-working`, Amp's mark too, which `session-row.module.css` animates), whether the row is
 * open or not. A session's and a subagent's alike.
 */
export function RowLead({
	machine,
	machines,
	working,
	decorative = false,
}: {
	readonly machine: string | undefined;
	readonly machines: Machines;
	readonly working: boolean;
	/** As `MachineIcon`'s: inside a control already named. */
	readonly decorative?: boolean;
}) {
	return (
		<span className={styles.lead} data-working={working ? "" : undefined}>
			{machine === undefined ? null : <MachineIcon decorative={decorative} machine={machine} machines={machines} />}
		</span>
	);
}

/** A machine's kind, as its icon shows it. */
export function kindOf(machine: string, machines: Machines): "device" | "runner" | "orb" {
	return machines.here.has(machine) ? "device" : machines.ssh.has(machine) ? "runner" : "orb";
}

/** One row, made again only when what it shows changes. */
export const SessionRow = memo(function SessionRow({
	model,
	machines,
	row,
	group,
	asks,
	nested = false,
	placed = false,
}: {
	readonly model: RailModel;
	readonly machines: Machines;
	readonly row: Row;
	readonly group: Group;
	readonly asks: boolean;
	/** Whether its subagents show under it (the active groups' rows: each reads its session's subagents). */
	readonly nested?: boolean;
	/** Whether it stands in its place's group, which says its project or folder: else its second line does. */
	readonly placed?: boolean;
}) {
	const railRow = useMemo(() => railRowOf(row), [row]);
	const action = useAction();
	const run = (work: (ctx: Context) => Promise<void>) => void action.run(work);
	const where = useConversationLocation(sessionOf(row.row), undefined);
	const location = where.kind === "ready" ? where.chosen : null;
	const [open, setOpen] = usePageSlot(SubagentFolds, row.row);
	const unfolded = open ?? true;
	const line = useRef<HTMLDivElement>(null);
	return (
		<SideNavigation.Item>
			<ThreadCard
				location={location}
				machines={machines}
				model={model}
				row={row}
				trigger={<div className={styles.row} data-amp-row={row.row} ref={line} />}
			>
				<RowLead machine={location?.machine} machines={machines} working={row.attention === "working"} />
				<div className={styles.main}>
					<RailRowView model={model} row={railRow} />
				</div>
				<span className={styles.status}>
					<Status asks={asks} group={group} row={row} />
				</span>
				<span className={styles.quick}>
					<Quick busy={action.pending} group={group} line={line} row={row} run={run} />
				</span>
				{nested ? <SubagentFold onToggle={() => setOpen(!unfolded)} open={unfolded} session={row.row} /> : null}
				<div className={styles.about}>
					{placed ? null : row.parent === model.root ? (
						<OwnFolder location={location} row={row} />
					) : (
						<ProjectLabel model={model} project={row.parent} />
					)}
					<PullLinks session={sessionOf(row.row)} />
				</div>
			</ThreadCard>
			{nested ? (
				<Collapse className={styles.childrenFold} open={unfolded}>
					<Subagents machines={machines} session={row.row} />
				</Collapse>
			) : null}
			<ErrorLine text={action.error} />
		</SideNavigation.Item>
	);
});

/** Whether a session's subagents show under its row, by session; `null`: as it starts, open. */
const SubagentFolds = threadsWeb.pageSlot<boolean | null>("subagents", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

/** A session's subagents not archived, newest first, as its side pane lists them. */
function useSubagents(
	session: WorkspaceId,
): readonly { readonly conversation: ConversationKey; readonly name: string }[] {
	const listed = usePaneConversations(sessionOf(session));
	return useMemo(
		() =>
			listed.kind === "ready"
				? listed.conversations.flatMap((each) => (each.kind === "subagent" ? [each] : []))
				: NO_SUBAGENTS,
		[listed],
	);
}

const NO_SUBAGENTS: readonly never[] = [];

/** Amp's fold of a thread's children: a small outlined button at the row's end, while the session has subagents. */
function SubagentFold({
	session,
	open,
	onToggle,
}: {
	readonly session: WorkspaceId;
	readonly open: boolean;
	readonly onToggle: () => void;
}) {
	const { t } = useMessages(messages);
	const subagents = useSubagents(session);
	if (subagents.length === 0) return null;
	return (
		<button
			aria-expanded={open}
			aria-label={t(open ? "hideSubagents" : "showSubagents", subagents.length)}
			className={styles.fold}
			data-amp-subagent-fold=""
			onClick={onToggle}
			type="button"
		>
			<ChevronUpIcon />
		</button>
	);
}

/** The session's subagents, each a row joined to it by Amp's tree line. */
function Subagents({ session, machines }: { readonly session: WorkspaceId; readonly machines: Machines }) {
	const subagents = useSubagents(session);
	const working = useWorkingSubagents(session);
	if (subagents.length === 0) return null;
	return (
		<ul className={styles.children} data-amp-subagents={session}>
			{subagents.map(({ conversation, name }) => (
				<Subagent
					conversation={conversation}
					key={conversation}
					machines={machines}
					name={name}
					session={session}
					working={working.has(conversation)}
				/>
			))}
		</ul>
	);
}

/**
 * A subagent's row: the icon of the machine it works on (pulsing while it works), its name; a link to its tab in the
 * session's area (the coding app's side entry `~side/<part>/<conversation>`), so a press opens it and a modified one
 * opens it elsewhere. Made again only when what it shows changes: its session's reports come at nearly every step.
 */
export const Subagent = memo(function Subagent({
	session,
	conversation,
	name,
	machines,
	working,
}: {
	readonly session: WorkspaceId;
	readonly conversation: ConversationKey;
	readonly name: string;
	readonly machines: Machines;
	readonly working: boolean;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const where = useConversationLocation(sessionOf(session), conversation);
	const machine = where.kind === "ready" ? where.chosen?.machine : undefined;
	const target = { kind: "workspace", workspace: session } as const;
	const to = { kind: "piece", piece: [SIDE, SubagentPane.part, conversation] } as const;
	return (
		<li className={styles.child}>
			<a
				// Amp names a working thread "<name>, running": its pulse says it to the eye alone.
				aria-label={working ? t("runningNamed", name) : undefined}
				className={styles.childLine}
				data-amp-subagent={conversation}
				href={links.href(target, to)}
				onClick={(event) => {
					if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
					event.preventDefault();
					links.open(target, to);
				}}
			>
				<RowLead decorative machine={machine} machines={machines} working={working} />
				<span className={styles.childName}>{name}</span>
			</a>
		</li>
	);
});

/** A side entry's segment in a session's area, before its part. */
const SIDE = "~side";

/** A session's project, outside its place's group (Pinned, Inactive): its badge and name, as the threads plugin had it. */
function ProjectLabel({ project, model }: { readonly project: WorkspaceId; readonly model: RailModel }) {
	const name = model.source.useName(project);
	if (name.kind !== "ready") return null;
	const lead = leadingEmoji(name.value);
	return (
		<>
			{lead !== undefined ? (
				<span aria-hidden className={styles.emoji}>
					{lead.emoji}
				</span>
			) : (
				<span aria-hidden className={styles.badge} style={{ "--project-hue": hue(name.value) } as CSSProperties}>
					{initials(name.value)}
				</span>
			)}
			<span className={styles.project}>{lead?.rest ?? name.value}</span>
		</>
	);
}

/**
 * What the session is at, or how long ago it last was at something. Working, as Amp's row, it draws nothing (the
 * lead's icon pulses): a screen reader alone reads the word.
 */
export function Status({ row, group, asks }: { readonly row: Row; readonly group: Group; readonly asks: boolean }) {
	const { t } = useMessages(messages);
	if (group === "snoozed") {
		const at = wakeLabel(filingOf(row).until, Date.now(), language());
		return (
			<span className={styles.word} title={at === undefined ? t("wakesNever") : t("wakesAt", at)}>
				<ClockIcon />
				{at}
			</span>
		);
	}
	if (asks)
		return (
			<span className={styles.word} data-tone="warning">
				{t("needsYou")}
			</span>
		);
	switch (markOf(row)) {
		case "failed":
			return (
				<span className={styles.word} data-tone="negative" title={reasonOf(row)}>
					{t("failed")}
				</span>
			);
		case "working":
			return <span className={threadsStyles.hidden}>{t("running")}</span>;
		case "unread":
			return (
				<span className={styles.word} data-tone="positive">
					<TaskAltIcon />
					{t("done")}
				</span>
			);
		case "idle":
			return <TimeAgo at={row.touchedAt} className={styles.word} />;
	}
}

type QuickProps = {
	readonly row: Row;
	readonly group: Group;
	readonly busy: boolean;
	/** The row's box, which holds its link: marked while its session is the one open. */
	readonly line: RefObject<HTMLDivElement | null>;
	readonly run: (work: (ctx: Context) => Promise<void>) => void;
};

/**
 * The buttons under a pointer, Amp's small ghost icons with their tips: Snooze and Settle (Settle waits for a run to
 * end), or the way back from either; then Amp's Archive.
 */
function Quick({ row, group, busy, line, run: runHere }: QuickProps) {
	const { t } = useMessages(messages);
	// Each takes the row out of its group: the focus on one of its buttons goes on to the next row.
	const run = (work: (ctx: Context) => Promise<void>) => runHere(handingFocusOn(line, work));
	const session = row.row;
	const failed = row.attention === "failed";
	const archive = <Archive busy={busy} line={line} row={row} run={run} />;
	if (group === "snoozed" || group === "settled")
		return (
			<>
				<Button
					className={styles.button}
					density="compact"
					disabled={busy}
					hierarchy="tertiary"
					iconStart={<InboxIcon />}
					onClick={() => run((ctx) => giveBack(heldMarks(), session, Date.now(), ctx))}
				>
					{t(group === "snoozed" ? "wake" : "unsettle")}
				</Button>
				{archive}
			</>
		);
	return (
		<>
			<SnoozeMenu
				busy={busy}
				choose={(time) => run((ctx) => snooze(heldMarks(), session, failed, endOf(time, Date.now()), ctx))}
				className={styles.icon}
				custom={() => askAfterMenu({ session, name: row.name, failed, custom: true })}
				name={row.name}
			/>
			{row.attention === "working" ? null : (
				<Tip
					label={t("settle")}
					side="top"
					trigger={
						<IconButton
							aria-label={t("settleNow", row.name)}
							className={styles.icon}
							density="compact"
							disabled={busy}
							hierarchy="tertiary"
							onClick={() => run((ctx) => settle(heldMarks(), session, row, ctx))}
						/>
					}
				>
					<CheckLineIcon />
				</Tip>
			)}
			{archive}
		</>
	);
}

const NO_READ = [] as const;

/**
 * `work`, which takes the row out of its group, handing the focus on to the next row's link (else the one before) when
 * it was in the row: Pi's rows hand it on only from their own line, and the buttons stand outside it.
 */
function handingFocusOn(
	line: RefObject<HTMLDivElement | null>,
	work: (ctx: Context) => Promise<void>,
): (ctx: Context) => Promise<void> {
	return async (ctx) => {
		const row = line.current;
		const focused = row?.contains(document.activeElement) === true;
		const own = row?.querySelector<HTMLElement>("[data-coding-row]");
		const links = [
			...(row
				?.closest("[data-coding-places], [data-coding-pinned]")
				?.querySelectorAll<HTMLElement>("[data-amp-row] [data-coding-row]") ?? []),
		];
		const at = own === null || own === undefined ? -1 : links.indexOf(own);
		const next = at === -1 ? undefined : (links[at + 1] ?? links[at - 1]);
		await work(ctx);
		if (
			focused &&
			next?.isConnected &&
			(document.activeElement === document.body || row?.contains(document.activeElement))
		)
			next.focus();
	};
}

/**
 * Amp's Archive: the session goes to Archived, as the row's menu's Archive does; the one open leaves for its place
 * first, as there. None where its place gives no Move.
 */
function Archive({
	row,
	busy,
	line,
	run,
}: {
	readonly row: Row;
	readonly busy: boolean;
	readonly line: RefObject<HTMLDivElement | null>;
	readonly run: (work: (ctx: Context) => Promise<void>) => void;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const place = useWorkspace(row.parent, NO_READ);
	const move = place.kind === "ready" ? place.held.can.move : undefined;
	if (move === undefined) return null;
	const archive = async (ctx: Context) => {
		if (line.current?.querySelector("[data-active]") != null)
			links.replace({ kind: "workspace", workspace: row.parent });
		await move.archiveWorkspace({ workspace: row.row, archived: true }, ctx);
	};
	return (
		<Tip
			label={t("archive")}
			side="top"
			trigger={
				<IconButton
					aria-label={t("archiveNow", row.name)}
					className={styles.icon}
					data-amp-archive=""
					density="compact"
					disabled={busy}
					hierarchy="tertiary"
					onClick={() => run(archive)}
				/>
			}
		>
			<ArchiveIcon />
		</Tip>
	);
}

/**
 * Amp's thread card: after half a second under the pointer, beside the sidebar at the row's top, the thread's name, how
 * long ago it was last at something, and where it works (its project, its machine, its folder). It goes a moment after
 * the pointer leaves, unless the pointer moves onto it.
 */
function ThreadCard({
	row,
	model,
	machines,
	location,
	trigger,
	children,
}: {
	readonly row: Row;
	readonly model: RailModel;
	readonly machines: Machines;
	readonly location: { readonly machine: string; readonly folder: string } | null;
	readonly trigger: ReactElement;
	readonly children: ReactNode;
}) {
	// A pointer's card alone: none on a phone's or a narrow window's drawer, none for the keyboard's focus passing by.
	const narrow = useNarrowViewport();
	return (
		<Tooltip.Root
			disabled={narrow}
			onOpenChange={(open, details) => {
				if (open && details.reason === "trigger-focus") details.cancel();
			}}
		>
			<Tooltip.Trigger closeDelay={CARD_CLOSE_MS} delay={CARD_OPEN_MS} render={trigger}>
				{children}
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner align="start" collisionPadding={8} side="inline-end" sideOffset={10}>
					<Tooltip.Popup className={styles.card} data-amp-card={row.row}>
						<CardBody location={location} machines={machines} model={model} row={row} />
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/** Amp's card opens after half a second under the pointer and goes a tenth of a second after it leaves. */
const CARD_OPEN_MS = 500;
const CARD_CLOSE_MS = 100;

/** The card's words: drawn only while it is open, so a closed card reads nothing. */
function CardBody({
	row,
	model,
	machines,
	location,
}: {
	readonly row: Row;
	readonly model: RailModel;
	readonly machines: Machines;
	readonly location: { readonly machine: string; readonly folder: string } | null;
}) {
	const { t } = useMessages(messages);
	const project = row.parent === model.root ? undefined : row.parent;
	const folder = location === null ? undefined : (folderName(location.folder) ?? location.folder);
	const ago = agoOf(row.touchedAt, Date.now());
	return (
		<>
			<div className={styles.cardHead}>
				<div className={styles.cardTitle}>{row.name}</div>
				{ago === undefined ? null : <div className={styles.cardTime}>{t(ago.unit, ago.count)}</div>}
			</div>
			{project === undefined && location === null ? null : (
				<dl className={styles.cardFacts}>
					{project === undefined ? null : (
						<div className={styles.cardFact}>
							<dt>{t("cardProject")}</dt>
							<dd>
								<FolderIcon />
								<strong>
									<CardProject model={model} project={project} />
								</strong>
							</dd>
						</div>
					)}
					{location === null ? null : (
						<>
							<div className={styles.cardFact}>
								<dt>{t("cardRunner")}</dt>
								<dd>
									<MachineIcon decorative machine={location.machine} machines={machines} />
									<strong>{machines.names.get(location.machine) ?? t("otherMachine")}</strong>
								</dd>
							</div>
							<div className={styles.cardFact}>
								<dt>{t("cardDirectory")}</dt>
								<dd title={location.folder}>
									<FolderIcon />
									<strong>{folder}</strong>
								</dd>
							</div>
						</>
					)}
				</dl>
			)}
		</>
	);
}

function CardProject({ project, model }: { readonly project: WorkspaceId; readonly model: RailModel }) {
	return <>{useProjectName(project, model)}</>;
}

/** How long ago `at` was, as Amp's card says it ("just now", "6m ago", "3h ago", "2d ago"); none for no time. */
export function agoOf(
	at: number,
	now: number,
): { readonly unit: "justNow" | "minutesAgo" | "hoursAgo" | "daysAgo"; readonly count: number } | undefined {
	const minutes = Math.floor((now - at) / 60_000);
	if (!Number.isFinite(minutes) || at <= 0) return undefined;
	if (minutes < 1) return { unit: "justNow", count: 0 };
	if (minutes < 60) return { unit: "minutesAgo", count: minutes };
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return { unit: "hoursAgo", count: hours };
	return { unit: "daysAgo", count: Math.floor(hours / 24) };
}

/**
 * A session's own folder, outside a project and outside its folder's group (Pinned, Inactive): its badge (two letters,
 * or its leading emoji) and its name; nothing for a home or scratch folder or while its location isn't known.
 */
function OwnFolder({ row, location }: { readonly row: Row; readonly location: { readonly folder: string } | null }) {
	const folder = location === null ? undefined : folderName(location.folder);
	if (folder === undefined || location === null || isScratch(location.folder, row.row) || isHome(location.folder))
		return null;
	const lead = leadingEmoji(folder);
	return (
		<>
			{lead !== undefined ? (
				<span aria-hidden className={styles.emoji}>
					{lead.emoji}
				</span>
			) : (
				<span aria-hidden className={styles.badge} style={{ "--project-hue": hue(folder) } as CSSProperties}>
					{initials(folder)}
				</span>
			)}
			<span className={styles.project} title={location?.folder}>
				{lead?.rest ?? folder}
			</span>
		</>
	);
}
