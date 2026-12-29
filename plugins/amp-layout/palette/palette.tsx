// Amp's search palette (its command palette's root layer, the sidebar's search and ⌘K): a panel over the page with the
// search row (a magnifier, the field, the three filter chips), the results by group, and a footer of key hints.
// Elanor's `Modal` (Base UI's dialog) with no backdrop drawn, Amp's overlay being invisible; its popup is the palette's
// modal command scope (`useOverlayCommandScope`), so a key pressed in it walks on to the page level, never into the
// view under it. What it lists is `results.ts`'s over the commands where the focus was (`commands.ts`) and the
// workspaces (`workspaces.ts`); a row's pick goes to the hold (`hold.tsx`), which closes the palette and runs it once
// the close landed. "Search messages… <query>" lists the person's message search's hits (`SessionSearch`, as Pi's own
// message search holds it) in the palette's place; a hit opens its session at that message (`TranscriptEntryLink`).
//
// Keys: ↑ and ↓ move the selection (wrapping), Enter picks, Escape closes (Base UI's), ⌘C (Ctrl+C off a Mac) on a
// session copies its link when the field has no selection, Search messages… (⇧⌘K) searches the messages for the field's
// words, Backspace in the empty field leaves the hits for the root. A leading ">" in the field is a Commands query, as
// in Amp. Left out, as Pi doesn't offer them: Insert in Prompt (no plugin reaches the focused composer's handle:
// `ComposerHandle` is its placing view's) and a view's "Open as Tab" (Pi's views choose no tab or split).
import { Modal } from "@earendil-works/elanor-react";
import { reportError, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { navigate, useCommand, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import {
	appleDevice,
	CommandScopeProvider,
	useOverlayCommandScope,
	useRoute,
} from "@earendil-works/pi-roam/v1/web/kit";
import {
	type ComponentType,
	type KeyboardEvent,
	type ReactNode,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useMachineNames } from "../sessions/machines.tsx";
import { CommandIcon, GripIcon, MessagesIcon, SearchIcon } from "../shared/icons.tsx";
import { WrittenKey } from "../shared/keycap.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/palette.module.css";
import { type OfferedCommand, useOfferedCommands } from "./commands.ts";
import { type PaletteStart, SearchMessages } from "./opener.ts";
import { FILTERS, type Filter, type Heading, type Row, readQuery, resultsOf } from "./results.ts";
import { CommandRow, HitRows, SearchRow, type ShownRow, WorkspaceRow } from "./rows.tsx";
import { useOfferedWorkspaces } from "./workspaces.ts";

/**
 * What a pick hands the hold: its name (what a failure is reported with: a command's id, which Pi's notice titles by
 * the command, else the row's own title), what it runs once the palette closed, and its title (a page its run answers
 * is titled so).
 */
export type Pick = (name: string, run: () => unknown, title?: string) => void;

export type PaletteProps = {
	readonly model: RailModel;
	/** Where the focus was as it opened (`null`: nothing focused). */
	readonly focused: Element | null;
	readonly open: boolean;
	readonly close: () => void;
	/** The close's motion ended: the hold drops the palette. */
	readonly gone: () => void;
	readonly pick: Pick;
	/** What it starts on: the root, or the message search (Search messages…). */
	readonly start: PaletteStart;
};

/** The palette (see the file's head). */
export function Palette(props: PaletteProps) {
	const { t } = useMessages(messages);
	const scope = useOverlayCommandScope();
	const field = useRef<HTMLInputElement>(null);
	return (
		<Modal.Root
			onOpenChange={(open) => {
				if (!open) props.close();
			}}
			onOpenChangeComplete={(open) => {
				if (!open) props.gone();
			}}
			open={props.open}
		>
			<Modal.Portal>
				<Modal.Popup
					aria-label={t("paletteLabel")}
					className={styles.panel}
					data-amp-palette=""
					// A command menu, marked as Pi marks its own: a plugin that drops its letter keys while the person
					// writes (Kurowire's grid) keeps them while they search commands.
					data-command-menu=""
					data-command-palette-content=""
					finalFocus={false}
					initialFocus={field}
					ref={scope.ref}
				>
					<CommandScopeProvider scope={scope}>
						<Body {...props} field={field} own={scope.scope} />
					</CommandScopeProvider>
				</Modal.Popup>
			</Modal.Portal>
		</Modal.Root>
	);
}

/** What the palette shows: the root's results, or the hits of a message search. */
type Mode = { readonly kind: "root" } | { readonly kind: "hits"; readonly query: string };

const ROOT: Mode = { kind: "root" };

function Body({
	model,
	focused,
	pick,
	start,
	field,
	own,
}: PaletteProps & {
	readonly field: React.RefObject<HTMLInputElement | null>;
	readonly own: ReturnType<typeof useOverlayCommandScope>["scope"];
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const [text, setText] = useState("");
	const [chosen, setChosen] = useState<Filter>("all");
	const [mode, setMode] = useState<Mode>(start === "hits" ? { kind: "hits", query: "" } : ROOT);
	const [selected, setSelected] = useState(0);
	const commands = useOfferedCommands(focused, own);
	const workspaces = useOfferedWorkspaces(model);
	const machines = useMachineNames(model.root);
	const current = useCurrentWorkspace();
	const { filter, query } = readQuery(text, chosen);
	const rows = useMemo<readonly Row[]>(
		() =>
			mode.kind === "hits"
				? []
				: resultsOf(filter, query, {
						commands: [...commands.values()].map((each) => each.item),
						sessions: workspaces.sessions,
						spaces: workspaces.spaces,
						current,
					}),
		[mode, filter, query, commands, workspaces, current],
	);
	const list = useRef<HTMLDivElement>(null);
	// A new query or filter selects the first row again.
	// biome-ignore lint/correctness/useExhaustiveDependencies: what a new list is, not what it holds
	useLayoutEffect(() => setSelected(0), [text, chosen, mode]);
	// The hits' count is the search's, which their rows report.
	const [hitCount, setHitCount] = useState(0);
	const count = mode.kind === "hits" ? hitCount : rows.length;
	const at = Math.min(selected, Math.max(count - 1, 0));
	useLayoutEffect(() => {
		list.current?.querySelector(`[data-index="${at}"]`)?.scrollIntoView?.({ block: "nearest" });
	}, [at]);
	const fades = useFades(list, rows);
	const shown = mode.kind === "hits" ? undefined : rows[at];
	const session = shown?.item.kind === "session" ? shown.item.key : undefined;
	// Search messages… pressed in the palette: the message search for what the field holds.
	const searchMessages = () => setMode((now) => (now.kind === "hits" ? now : { kind: "hits", query }));
	useCommand(SearchMessages, searchMessages);
	const apple = appleDevice();
	const copy = (workspace: WorkspaceId) => {
		const href = links.href({ kind: "workspace", workspace });
		// A page not allowed to write the clipboard (not focused, refused): reported, nothing else to do.
		navigator.clipboard
			?.writeText(new URL(href, location.href).href)
			.catch((error: unknown) => reportError("fbraza.amplayout: copying a session's link failed", error));
	};
	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			if (count > 0) setSelected((at + (event.key === "ArrowDown" ? 1 : count - 1)) % count);
		} else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
			event.preventDefault();
			list.current?.querySelector<HTMLElement>(`[data-index="${at}"]`)?.click();
		} else if (event.key === "Backspace" && mode.kind === "hits" && mode.query === "") {
			event.preventDefault();
			setMode(ROOT);
		} else if (
			event.key.toLowerCase() === "c" &&
			// The copy key as `mod+c` means it: ⌘ on a Mac, Ctrl elsewhere.
			(apple ? event.metaKey : event.ctrlKey) &&
			session !== undefined &&
			event.currentTarget.selectionStart === event.currentTarget.selectionEnd
		) {
			event.preventDefault();
			copy(session);
		}
	};
	const chips = (
		<fieldset aria-label={t("filterGroup")} className={styles.chips}>
			{FILTERS.map((each) => (
				<Chip
					active={mode.kind === "root" && filter === each}
					filter={each}
					key={each}
					onSelect={() => {
						setChosen(each);
						setMode(ROOT);
						if (text.trim().startsWith(">")) setText(text.trim().slice(1).trimStart());
						field.current?.focus();
					}}
				/>
			))}
		</fieldset>
	);
	const placeholder =
		mode.kind === "hits"
			? t("searchMessages")
			: filter === "all"
				? t("searchEverything")
				: t(filter === "commands" ? "searchCommands" : "searchSessions");
	const rowProps = { machines, model, workspaces, query, select: setSelected } as const;
	return (
		<div className={styles.body} data-command-palette-body="">
			<div className={styles.top}>
				<div className={styles.searchLine}>
					<label className={styles.label}>
						<span aria-hidden="true" className={styles.magnifier}>
							<SearchIcon />
						</span>
						<input
							aria-activedescendant={count > 0 ? `amp-palette-${at}` : undefined}
							aria-autocomplete="list"
							aria-controls="amp-palette-results"
							aria-expanded="true"
							autoComplete="off"
							className={styles.field}
							data-amp-palette-field=""
							onChange={(event) => {
								const value = event.currentTarget.value;
								if (mode.kind === "hits") setMode({ kind: "hits", query: value });
								else setText(value);
							}}
							onKeyDown={onKeyDown}
							placeholder={placeholder}
							ref={field}
							role="combobox"
							spellCheck={false}
							type="text"
							value={mode.kind === "hits" ? mode.query : text}
						/>
					</label>
					{chips}
				</div>
			</div>
			<div
				aria-label={t("results")}
				className={styles.list}
				data-amp-palette-list=""
				data-fade-bottom={fades.bottom ? "" : undefined}
				data-fade-top={fades.top ? "" : undefined}
				id="amp-palette-results"
				onScroll={fades.update}
				ref={list}
				role="listbox"
				tabIndex={-1}
			>
				{mode.kind === "hits" ? (
					<HitRows
						at={at}
						count={setHitCount}
						pick={(href, title) => pick(title, () => navigate(href))}
						query={mode.query}
						select={setSelected}
					/>
				) : rows.length === 0 ? (
					<output className={styles.empty}>{t(filter === "sessions" ? "noSessions" : "noCommands")}</output>
				) : (
					<Rows rows={rows} showHeadings={filter === "all" || filter === "commands"}>
						{(row, index) => {
							const shownRow: ShownRow = { row, index, selected: index === at };
							const item = row.item;
							if (item.kind === "search")
								return (
									<SearchRow
										key={item.key}
										onPick={() => setMode({ kind: "hits", query })}
										shown={shownRow}
										{...rowProps}
									/>
								);
							if (item.kind === "command") {
								const offered = commands.get(item.key) as OfferedCommand;
								return (
									<CommandRow
										key={item.key}
										offered={offered}
										onPick={() =>
											item.key === SearchMessages.id
												? searchMessages()
												: pick(item.key, () => offered.handled.handler.run(undefined), item.title)
										}
										shown={shownRow}
										{...rowProps}
									/>
								);
							}
							return (
								<WorkspaceRow
									item={item}
									key={item.key}
									onPick={() =>
										pick(item.title, () => links.open({ kind: "workspace", workspace: item.key }), item.title)
									}
									shown={shownRow}
									{...rowProps}
								/>
							);
						}}
					</Rows>
				)}
			</div>
			<footer className={styles.footer} data-amp-palette-footer="">
				{session === undefined ? (
					<span className={styles.hint}>
						<WrittenKey text="escape" />
						{t("close")}
					</span>
				) : (
					<span className={styles.hint} data-amp-copy-url="">
						<WrittenKey text={COPY_KEY} />
						{t("copyUrl")}
					</span>
				)}
			</footer>
		</div>
	);
}

/** The palette's copy key, as Pi writes keys (taken by the field: no command of Pi's). */
const COPY_KEY = "mod+c";

/** The rows with their groups' headings: one where a row opens a group other than the one above. */
function Rows({
	rows,
	showHeadings,
	children,
}: {
	readonly rows: readonly Row[];
	readonly showHeadings: boolean;
	readonly children: (row: Row, index: number) => ReactNode;
}) {
	const { t } = useMessages(messages);
	const drawn: ReactNode[] = [];
	let group: Heading | undefined;
	for (const [index, row] of rows.entries()) {
		if (showHeadings && row.heading !== undefined && row.heading !== group) {
			group = row.heading;
			drawn.push(
				<div
					className={styles.heading}
					data-amp-palette-heading={row.heading}
					key={`heading:${index}`}
					role="presentation"
				>
					{t(HEADING_WORDS[row.heading])}
				</div>,
			);
		}
		drawn.push(children(row, index));
	}
	return <>{drawn}</>;
}

/** A filter chip: its icon and words, filled in its colour while chosen, tinted else (Amp's `Filter results`). */
function Chip({
	filter,
	active,
	onSelect,
}: {
	readonly filter: Filter;
	readonly active: boolean;
	readonly onSelect: () => void;
}) {
	const { t } = useMessages(messages);
	const Icon = FILTER_ICONS[filter];
	return (
		<button
			aria-pressed={active}
			className={styles.chip}
			data-amp-filter={filter}
			// The field keeps the focus: a chip only changes what it searches.
			onMouseDown={(event) => event.preventDefault()}
			onClick={onSelect}
			type="button"
		>
			<span className={styles.chipFace}>
				<Icon />
				{t(FILTER_WORDS[filter])}
			</span>
		</button>
	);
}

const FILTER_ICONS: Readonly<Record<Filter, ComponentType>> = {
	all: GripIcon,
	commands: CommandIcon,
	sessions: MessagesIcon,
};

const FILTER_WORDS = {
	all: "filterAll",
	commands: "filterCommands",
	sessions: "filterSessions",
} as const satisfies Readonly<Record<Filter, string>>;

const HEADING_WORDS = {
	recent: "sectionRecent",
	views: "sectionViews",
	global: "sectionGlobal",
	session: "sectionSession",
	panes: "sectionPanes",
	navigation: "sectionNavigation",
	plugins: "sectionPlugins",
	commands: "sectionCommands",
	sessions: "sectionSessions",
	prompt: "sectionPrompt",
} as const satisfies Readonly<Record<Heading, string>>;

/** The session or workspace in view (`undefined`: none), which Recent leaves out. */
function useCurrentWorkspace(): WorkspaceId | undefined {
	const route = useRoute();
	return route.kind === "target" || route.kind === "at" ? route.target.workspace : undefined;
}

/** Whether the list fades at its top and its bottom: rows go on past that edge (Amp's scroll edges). */
function useFades(list: React.RefObject<HTMLDivElement | null>, rows: unknown) {
	const [fades, setFades] = useState({ top: false, bottom: false });
	const update = () => {
		const element = list.current;
		if (element === null) return;
		const top = element.scrollTop > 1;
		const bottom = element.scrollTop + element.clientHeight < element.scrollHeight - 1;
		setFades((was) => (was.top === top && was.bottom === bottom ? was : { top, bottom }));
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: measured again for each new list
	useLayoutEffect(update, [rows]);
	return { ...fades, update };
}
