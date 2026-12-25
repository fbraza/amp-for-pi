// The coding app's rail replaced by Amp's sidebar: its toolbar (back, forward, more to make, search, new thread) over
// the sessions by what they need from you, or the project tree and what other plugins add to the rail, as the rail's
// Threads and Projects choose (`view.ts`). The toolbar leaves room at its start for the sidebar's toggle, which the
// rail draws (`rail-foot.tsx`) and the layout lays over that room (`layout.css`).
import { Heading, Tooltip } from "@earendil-works/elanor-react";
import type { KindName, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	AddThing,
	Menu,
	useLinks,
	useMessages,
	useMessageText,
	useNarrowViewport,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePaletteOpener } from "../palette/opener.ts";
import { ArrowLeftIcon, ArrowRightIcon, EllipsisIcon, SearchIcon, SquarePenIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/threads.module.css";
import { useLastProject } from "../threads/last-project.ts";
import { useMarksForMenus } from "../threads/marks-held.ts";
import { SnoozeSheet } from "../threads/snooze-sheet.tsx";
import { Threads } from "../threads/threads.tsx";
import { type Entry, forwardOpen, isSheetState } from "./history.ts";
import { useShareRail } from "./title-bar.tsx";
import { Shown } from "./view.ts";

/** The coding app's own Search section: the toolbar draws it as an icon on a desktop. */
const SEARCH = "pi.coding.search";

export function AmpSidebar({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const [view] = usePageSlot(Shown);
	const narrow = useNarrowViewport();
	const { root, sections } = model;
	useShareRail(model);
	// On a phone the drawer's Search closes the drawer before the menu opens, which only the coding app's section knows.
	const header = sections
		.filter(({ slot, part }) => slot === "header" && (narrow || part !== SEARCH))
		.map(({ part, component: Section }) => <Section key={part} model={model} root={root} />);
	const start = useStart(model);
	useMarksForMenus();
	return (
		<nav aria-label={t("rail")} className={styles.rail} data-amp-sidebar="" data-coding-rail={root}>
			<div className={styles.toolbar} data-amp-toolbar="">
				<div className={styles.tools}>
					{narrow ? null : <HistoryWays />}
					<MoreToMake model={model} start={start} />
					{narrow ? null : <Search />}
					<NewThread model={model} start={start} />
				</div>
			</div>
			{header.length === 0 ? null : (
				<div className={styles.header} data-coding-rail-actions="">
					{header}
				</div>
			)}
			<div className={styles.browse} data-coding-browse="">
				{view === "threads" ? (
					<Threads model={model} />
				) : (
					sections.map((section) =>
						section.slot === "body" ? <Body key={section.part} model={model} section={section} /> : null,
					)
				)}
			</div>
			<SnoozeSheet />
		</nav>
	);
}

/** Search: Amp's palette (`palette/`), with the main view's commands. */
function Search() {
	const { t } = useMessages(messages);
	const open = usePaletteOpener();
	return (
		<Tool
			data={{ "data-amp-search": "" }}
			disabled={open === undefined}
			icon={SearchIcon}
			label={t("paletteLabel")}
			onClick={() => open?.(null)}
		/>
	);
}

/** A body section as the coding app's rail draws it. */
function Body({ section, model }: { readonly section: CodingRailSection; readonly model: RailModel }) {
	const text = useMessageText();
	const { part, title, component: Section } = section;
	return (
		<section className={styles.section} data-coding-section={part}>
			{title === undefined ? null : (
				<Heading className={styles.sectionTitle} level={3} size={6}>
					{text(title)}
				</Heading>
			)}
			<Section model={model} root={model.root} />
		</section>
	);
}

/** One of the toolbar's buttons, its name in a tip below it. */
function Tool({
	label,
	icon: Icon,
	onClick,
	disabled = false,
	primary = false,
	data,
}: {
	readonly label: string;
	readonly icon: ComponentType;
	readonly onClick: () => void;
	readonly disabled?: boolean;
	readonly primary?: boolean;
	readonly data?: Readonly<Record<`data-${string}`, string>>;
}) {
	return (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<button
						aria-label={label}
						className={primary ? `${styles.tool} ${styles.primary}` : styles.tool}
						disabled={disabled}
						onClick={onClick}
						type="button"
						{...data}
					/>
				}
			>
				<Icon />
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side="bottom">
					<Tooltip.Popup data-amp-tip="">{label}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/** The tab's history, as much of the Navigation API as is read here (typed here: not every browser has it). */
type NavigationApi = {
	readonly canGoBack: boolean;
	readonly currentEntry: { readonly key: string; readonly index: number } | null;
	entries(): readonly Entry[];
	addEventListener(type: "currententrychange", listener: () => void): void;
	removeEventListener(type: "currententrychange", listener: () => void): void;
};

/** Whether the tab can go back, and forward to a page (`history.ts`), as its history changes. */
function useHistoryWays(): { readonly back: boolean; readonly forward: boolean } {
	const navigation = (globalThis as { readonly navigation?: NavigationApi }).navigation;
	// The sheets' entries seen while this toolbar showed, by key.
	const sheets = useRef(new Set<string>());
	const read = useCallback(() => {
		const current = navigation?.currentEntry;
		if (navigation === undefined || current == null) return { back: false, forward: false };
		if (isSheetState(history.state)) sheets.current.add(current.key);
		return { back: navigation.canGoBack, forward: forwardOpen(navigation.entries(), current.index, sheets.current) };
	}, [navigation]);
	const [ways, setWays] = useState(read);
	useEffect(() => {
		if (navigation === undefined) return;
		const update = () => setWays(read());
		update();
		navigation.addEventListener("currententrychange", update);
		return () => navigation.removeEventListener("currententrychange", update);
	}, [navigation, read]);
	return ways;
}

/** Back and forward through the pages this tab showed; on a desktop only (on a phone Back closes the drawer). */
function HistoryWays() {
	const { t } = useMessages(messages);
	const ways = useHistoryWays();
	return (
		<span className={styles.history}>
			<Tool
				data={{ "data-amp-history": "back" }}
				disabled={!ways.back}
				icon={ArrowLeftIcon}
				label={t("goBack")}
				onClick={() => history.back()}
			/>
			<Tool
				data={{ "data-amp-history": "forward" }}
				disabled={!ways.forward}
				icon={ArrowRightIcon}
				label={t("goForward")}
				onClick={() => history.forward()}
			/>
		</span>
	);
}

/**
 * Where a new thread starts: the start screen at the project of the person's last session, else at the root; where
 * neither makes sessions, nowhere (the add sheet instead). `start` opens the start screen at a place.
 */
function useStart(model: RailModel) {
	const { root } = model;
	const links = useLinks();
	const answer = model.source.useFacts(root);
	const facts = answer.kind === "ready" ? answer.value : undefined;
	const last = useLastProject(root);
	const lastAnswer = model.source.useFacts(last);
	const lastFacts = lastAnswer.kind === "ready" ? lastAnswer.value : undefined;
	// The start screen has no public link: `~new/<place>` is the coding app's own address for it.
	const start = useCallback(
		(place: WorkspaceId) =>
			links.open({ kind: "workspace", workspace: root }, { kind: "piece", piece: ["~new", place] }),
		[links, root],
	);
	const startsAt = lastFacts?.makes.includes(SessionWorkspace.name)
		? last
		: facts?.makes.includes(SessionWorkspace.name)
			? root
			: undefined;
	return { offered: model.offersAny(facts), startsAt, start };
}

/** What `useStart` answers: the sidebar reads it once for New thread and More to make. */
type Start = ReturnType<typeof useStart>;

/** The add sheet at the root while `open`; a session it makes starts on the start screen. */
function Adding({
	model,
	start,
	onClose,
}: {
	readonly model: RailModel;
	readonly start: (place: WorkspaceId) => void;
	readonly onClose: () => void;
}) {
	const instead = useMemo(
		() => new Map<KindName, (place: WorkspaceId) => void>([[SessionWorkspace.name, start]]),
		[start],
	);
	return <AddThing instead={instead} onAdded={onClose} onClose={onClose} opens workspace={model.root} />;
}

/** New thread: Amp's round button; where no session can start, the add sheet. */
function NewThread({
	model,
	start: { offered, startsAt, start },
}: {
	readonly model: RailModel;
	readonly start: Start;
}) {
	const { t } = useMessages(messages);
	const [adding, setAdding] = useState(false);
	if (!offered) return null;
	return (
		<>
			<Tool
				data={{ "data-coding-new": "" }}
				icon={SquarePenIcon}
				label={t("newThread")}
				onClick={() => (startsAt === undefined ? setAdding(true) : start(startsAt))}
				primary
			/>
			{adding ? <Adding model={model} onClose={() => setAdding(false)} start={start} /> : null}
		</>
	);
}

/** The other things to make at the root (a project, a document…), in the add sheet. */
function MoreToMake({ model, start: { offered, start } }: { readonly model: RailModel; readonly start: Start }) {
	const { t } = useMessages(messages);
	const [adding, setAdding] = useState(false);
	if (!offered) return null;
	return (
		<>
			<Menu.Root>
				<Menu.Trigger
					render={<button aria-label={t("newMore")} className={styles.tool} data-amp-more="" type="button" />}
				>
					<EllipsisIcon />
				</Menu.Trigger>
				<Menu.Portal>
					<Menu.Positioner align="end" sideOffset={4}>
						<Menu.Popup>
							<Menu.Item closeOnClick icon={<AddIcon />} onClick={() => setAdding(true)}>
								{t("newAny")}
							</Menu.Item>
						</Menu.Popup>
					</Menu.Positioner>
				</Menu.Portal>
			</Menu.Root>
			{adding ? <Adding model={model} onClose={() => setAdding(false)} start={start} /> : null}
		</>
	);
}
