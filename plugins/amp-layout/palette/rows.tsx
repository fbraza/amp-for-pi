// The palette's rows, as Amp's (`rounded-xl px-3.5 py-2.5`, the title `text-lg`, what stands at the right `text-sm`
// muted): a command (its title, its keys in effect as caps), a session (its machine's icon pulsing while it works, its
// title, normal once read, its place at the right: its project, its folder, its machine or No Project, as the sidebar
// groups it; a session in a workspace reads "Workspace › title"), a workspace, a project (its name, its folder muted,
// "View Project", its machine as a tag), "Search Threads… <query>", and the message search's hits. A row is an option
// of the list: the pointer moving over it selects it, a press picks it (the field keeps the focus).
import { type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { TranscriptEntryLink } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useEffect } from "react";
import type { Location } from "../shared/at.ts";
import { folderName, folderTail } from "../shared/folder-name.ts";
import { ChevronRightIcon } from "../shared/icons.tsx";
import { CommandKeys } from "../shared/keycap.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/palette.module.css";
import { placeOf } from "../threads/places.ts";
import { useProjectFolder, useProjectName } from "../threads/project-name.ts";
import { type Machines, RowLead } from "../threads/session-row.tsx";
import type { OfferedCommand } from "./commands.ts";
import { type Hits, useMessageHits } from "./message-search.ts";
import { SearchThreads } from "./opener.ts";
import type { Places, SessionPlace } from "./places.ts";
import type { PlaceItem, Row } from "./results.ts";

/** A row as the list draws it: what it shows, its place in the list, whether it is the selected one. */
export type ShownRow = { readonly row: Row; readonly index: number; readonly selected: boolean };

/** What every row reads. */
type RowContext = {
	readonly shown: ShownRow;
	readonly model: RailModel;
	readonly machines: Machines;
	readonly places: Places;
	readonly query: string;
	readonly select: (index: number) => void;
	readonly onPick: () => void;
};

/** An option of the list: selected under the pointer, picked by a press. */
function Option({
	shown,
	select,
	onPick,
	kind,
	children,
}: Pick<RowContext, "shown" | "select" | "onPick"> & { readonly kind: string; readonly children: ReactNode }) {
	const { index, selected } = shown;
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: the field takes the keys (↑, ↓, Enter) for the list it controls
		<div
			aria-selected={selected}
			className={styles.row}
			data-amp-palette-row={kind}
			data-index={index}
			data-selected={selected ? "true" : undefined}
			id={`amp-palette-${index}`}
			// The field keeps the focus: a press only picks.
			onMouseDown={(event) => event.preventDefault()}
			onClick={onPick}
			onPointerMove={() => {
				if (!selected) select(index);
			}}
			role="option"
			tabIndex={-1}
		>
			{children}
		</div>
	);
}

/** A command: its title, its keys at the right. */
export function CommandRow({ offered, ...context }: RowContext & { readonly offered: OfferedCommand }) {
	const { item } = offered;
	return (
		<Option {...context} kind="command">
			<span className={styles.title}>
				<span className={styles.titleText}>{item.title}</span>
			</span>
			<span className={styles.end}>
				<CommandKeys command={item.key} />
			</span>
		</Option>
	);
}

/** "Search Threads… <query>": the message search's hits in the palette; its command's keys at the right (⇧⌘K). */
export function SearchRow(context: RowContext) {
	const { t } = useMessages(messages);
	return (
		<Option {...context} kind="search">
			<span className={styles.title}>
				<span className={styles.titleText}>{t("searchThreads")}</span>
				<span className={styles.query}>{context.query}</span>
			</span>
			<span className={styles.end}>
				<CommandKeys command={SearchThreads.id} />
			</span>
		</Option>
	);
}

/** A session, a workspace or a project. */
export function PlaceRow({ item, ...context }: RowContext & { readonly item: PlaceItem }) {
	if (item.kind === "project") return <ProjectRow {...context} item={item} />;
	const session = item.kind === "session" ? context.places.byKey.get(item.key) : undefined;
	if (session !== undefined && isSession(session)) return <SessionRowLine {...context} session={session} />;
	return (
		<Option {...context} kind={item.kind}>
			<span className={`${styles.title} ${styles.read}`}>
				<span className={styles.titleText}>{item.title}</span>
			</span>
		</Option>
	);
}

const isSession = (place: PlaceItem | SessionPlace): place is SessionPlace => "row" in place;

/** A session: its machine's icon, its title (its workspace's name before it), its place at the right. */
function SessionRowLine({ session, ...context }: RowContext & { readonly session: SessionPlace }) {
	const { t } = useMessages(messages);
	const { row } = session;
	const where = useConversationLocation(sessionOf(row.row), undefined);
	const location = where.kind === "ready" ? (where.chosen ?? undefined) : undefined;
	const space = context.places.byKey.get(row.parent);
	const unread = markOf(row) === "unread";
	return (
		<Option {...context} kind="session">
			<span className={styles.icon}>
				<RowLead
					decorative
					machine={location?.machine}
					machines={context.machines}
					working={row.attention === "working"}
				/>
			</span>
			<span className={unread ? styles.title : `${styles.title} ${styles.read}`}>
				{space?.kind === "space" ? (
					<span className={styles.space}>
						{space.title}
						<ChevronRightIcon />
					</span>
				) : null}
				<span className={styles.titleText}>{row.name || t("untitled")}</span>
			</span>
			{space?.kind === "space" ? null : (
				<span className={styles.end}>
					<PlaceLabel location={location} model={context.model} machines={context.machines} session={session} />
				</span>
			)}
		</Option>
	);
}

/** Where a session works, as the sidebar groups it (`placeOf`). */
function PlaceLabel({
	session,
	location,
	model,
	machines,
}: {
	readonly session: SessionPlace;
	readonly location: Location | undefined;
	readonly model: RailModel;
	readonly machines: Machines;
}) {
	const { t } = useMessages(messages);
	const { row } = session;
	const place = placeOf(row.row, row.parent, model.root, machines.ready ? location : undefined, machines.here);
	switch (place.kind) {
		case "project":
			return <ProjectName model={model} project={place.project} />;
		case "folder":
			return <span className={styles.aside}>{folderName(place.folder)}</span>;
		case "machine":
			return <span className={styles.aside}>{machines.names.get(place.machine) ?? t("otherMachine")}</span>;
		case "none":
			return <span className={styles.aside}>{t("noProject")}</span>;
	}
}

function ProjectName({ project, model }: { readonly project: WorkspaceId; readonly model: RailModel }) {
	return <span className={styles.aside}>{useProjectName(project, model)}</span>;
}

/** A project: its name, its folder muted (its last two parts), "View Project", its machine as a tag (Amp's source tag). */
function ProjectRow({ item, ...context }: RowContext & { readonly item: PlaceItem }) {
	const { t } = useMessages(messages);
	const folder = useProjectFolder(item.key);
	const machine = folder === undefined ? undefined : context.machines.names.get(folder.machine);
	return (
		<Option {...context} kind="project">
			<span className={styles.title}>
				<span className={styles.titleText}>{item.title}</span>
			</span>
			<span className={styles.end}>
				{folder === undefined ? null : (
					<span className={`${styles.aside} ${styles.path}`} title={folder.folder}>
						{folderTail(folder.folder)}
					</span>
				)}
				<span className={`${styles.aside} ${styles.fixed}`}>{t("viewProject")}</span>
				{machine === undefined ? null : <span className={styles.tag}>{machine}</span>}
			</span>
		</Option>
	);
}

/** The message search's hits for `query`: each its session's title and the message's words, opening there. */
export function HitRows({
	query,
	at,
	count,
	select,
	pick,
}: {
	readonly query: string;
	readonly at: number;
	/** Told how many hits it lists. */
	readonly count: (hits: number) => void;
	/** Picks a hit: its link, and its session's title (what a failure is reported with). */
	readonly select: (index: number) => void;
	readonly pick: (href: string, title: string) => void;
}) {
	const { t } = useMessages(messages);
	const hits: Hits = useMessageHits(query);
	const listed = hits.kind === "ready" ? hits.hits.length : 0;
	useEffect(() => count(listed), [count, listed]);
	if (hits.kind !== "ready" || hits.hits.length === 0)
		return (
			<output className={styles.empty}>
				{hits.kind === "ready" ? t("noHits") : hits.kind === "loading" ? t("searching") : null}
			</output>
		);
	return (
		<>
			{hits.hits.map((hit, index) => (
				<TranscriptEntryLink
					conversation={hit.conversation}
					entry={hit.entry}
					key={`${hit.session}/${hit.conversation}/${hit.entry}`}
					session={hit.session as SessionId}
				>
					{(href) => (
						<Option
							kind="hit"
							onPick={() => pick(href, hit.place.title || t("untitled"))}
							select={select}
							shown={{ row: HIT_ROW, index, selected: index === at }}
						>
							<span className={styles.hit}>
								<span className={`${styles.title} ${styles.read}`}>
									<span className={styles.titleText}>{hit.place.title || t("untitled")}</span>
								</span>
								<span className={styles.snippet}>{hit.snippet}</span>
							</span>
						</Option>
					)}
				</TranscriptEntryLink>
			))}
		</>
	);
}

/** A hit's row in the list's terms: none of the root's groups. */
const HIT_ROW: Row = { item: { kind: "search", key: "search-threads" }, heading: undefined };
