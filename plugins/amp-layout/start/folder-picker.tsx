// The start screen's folder picker, Amp's "Choose a Directory on <machine>…" (⌃J): its trigger says where on the
// machine shown the session will work (a project's name, a folder's, "Scratch folder"), its card lists what the screen
// knows on that machine alone (`folders.ts`), in two sections: Projects (each with the project's box, its name and its
// start folder's path) and Folders (the folders sessions worked in, then the machine's home and a new scratch folder),
// each newest first, each path from the machine's home with a "git" badge where it holds a `.git`
// (`shared/repository.ts`); typing filters them and searches the machine's folders below its home (`Files.search`,
// folders alone, after a pause); then the actions: New folder and New project, named by what is typed (picked with
// nothing typed, the field asks for the name), made in the folder the session works in there, else the home
// (`Files.makeFolder`; a project then made at the sidebar's root over it, where the person may make one), and Other
// folder…, Pi's own location page (a path typed, Browse…, the person's recent folders). A project picked makes the
// session there; a folder or a scratch folder works at the sidebar's root. The machine refusing (offline, not the
// person's) says why above the rows; picking a known folder or a project needs no answer from it.
import {
	appendedPath,
	BACKGROUND_CONTEXT,
	type FolderPath,
	mayMake,
	type WorkspaceId,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import type { LocationChoice, LocationChoiceOrNull } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	type PlainAccess,
	useAction,
	useHeld,
	useMessages,
	usePopup,
	useWatch,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useOpenCommandMenu } from "@earendil-works/pi-roam/v1/web/commands";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { LocationPage } from "@earendil-works/pi-roam/v1/web/sessions";
import {
	type ComponentType,
	type Ref,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useState,
} from "react";
import { folderLabel } from "../shared/folder-name.ts";
import {
	FolderIcon,
	FolderSearchIcon,
	GitFolderIcon,
	HouseIcon,
	NewFolderIcon,
	NewProjectIcon,
	NoProjectIcon,
	ProjectIcon,
} from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { useRepositories } from "../shared/repository.ts";
import { useStableStrings } from "../shared/stable.ts";
import styles from "../styles/start.module.css";
import { ChooseFolder } from "./commands.ts";
import { type FolderRow, folderRows, type Known, knownOn, shortPath } from "./folders.ts";
import {
	type PaletteGroup,
	type PaletteItem,
	type PickerHandle,
	PickerTrigger,
	StartPalette,
} from "./start-palette.tsx";

/** A row of the card: the row, its icon, its line (badges, then a path) or its hint at the end, the check. */
type FolderItem = PaletteItem & {
	readonly row: FolderRow;
	readonly Icon: ComponentType;
	readonly badges: readonly string[];
	readonly line: string | undefined;
	readonly hint: string | undefined;
	readonly current: boolean;
};

/** What the card reads of the machine's `Files`: its home and what the person reaches there. */
const FILES_READ = ["home", "access"] as const;

/** The root's hold reads nothing: whether the person may make a project there. */
const NO_READ = [] as const;

/** What the trigger reads of a project: its name. */
const INFO = ["info"] as const;

/** How long the search waits after a key, as Pi's location page. */
const PAUSE_MS = 200;

/** No folders. */
const NONE: readonly string[] = [];

/** The picker (see the file's head). */
export function FolderPicker({
	root,
	where,
	machine,
	location,
	known,
	onProject,
	onLocation,
	handle,
}: {
	readonly root: WorkspaceId;
	/** Where the session is made: the root, or a project picked. */
	readonly where: WorkspaceId;
	/** The machine shown, and the location there (`null`: a scratch folder on This device); none while they load. */
	readonly machine: MachineId | undefined;
	readonly location: LocationChoiceOrNull | undefined;
	readonly known: Known;
	readonly onProject: (project: WorkspaceId) => void;
	readonly onLocation: (choice: LocationChoice) => void;
	readonly handle: Ref<PickerHandle>;
}) {
	const { t } = useMessages(messages);
	const popup = usePopup();
	const [query, setQuery] = useState("");
	const [naming, setNaming] = useState<"folder" | "project" | null>(null);
	useImperativeHandle(handle, () => ({ open: () => popup.onOpenChange(true) }), [popup]);
	// Closed however (a pick, Escape, a press outside, Back): it opens again with nothing typed.
	useEffect(() => {
		if (popup.open) return;
		setQuery("");
		setNaming(null);
	}, [popup.open]);
	const machines = useMachines(root);
	const machineName =
		machines.kind === "ready" ? machines.rows.find((row) => row.machine === machine)?.name : undefined;
	const filesHold = useHeld(Files, machine === undefined ? undefined : { workspace: root, machine }, FILES_READ);
	const files = filesHold.kind === "ready" ? filesHold.held : undefined;
	const homeRead = files?.data.home;
	const home = homeRead?.kind === "found" ? homeRead.home : undefined;
	const mayUse = files?.data.access.kind === "use";
	const refused =
		filesHold.kind === "failed"
			? filesHold.error
			: filesHold.kind === "unavailable"
				? filesHold.why
				: homeRead?.kind === "failed"
					? homeRead.details
					: undefined;
	const action = useAction(files);
	const rootHold = useWorkspace(root, NO_READ);
	const makes = useWatch(rootHold.kind === "ready" ? rootHold.held.can.present?.makes : undefined);
	const make = rootHold.kind === "ready" ? rootHold.held.can.make : undefined;
	const mayMakeProject = make !== undefined && makes !== undefined && mayMake(makes, Project);
	const on = useMemo(
		() => (machine === undefined ? { projects: [], folders: [] } : knownOn(known, machine)),
		[known, machine],
	);
	// What the session works in now: a project, a folder, a scratch folder (`null` location: on This device).
	const project = where === root ? undefined : on.projects.find((each) => each.project === where);
	const folder = location?.kind === "folder" && where === root ? location.location.folder : undefined;
	const scratch = where === root && (location === null || location?.kind === "scratch");
	const base = project?.folder ?? folder ?? home;
	const found = useFound(files?.plain, home, naming === null ? query.trim() : "");
	const rows = folderRows({
		projects: on.projects,
		folders: on.folders,
		home,
		base,
		found,
		query,
		makeFolder: mayUse,
		makeProject: mayMakeProject,
		naming,
	});
	const listedFolders = useStableStrings(
		useMemo(
			() =>
				[...rows.projects, ...rows.folders, ...rows.found].flatMap((row) =>
					row.kind === "project" || row.kind === "folder" || row.kind === "found" ? [row.folder] : [],
				),
			[rows.projects, rows.folders, rows.found],
		),
	);
	const shownFolder = project?.folder ?? folder;
	const repositories = useRepositories(
		machine === undefined ? undefined : { workspace: root, machine },
		useStableStrings(
			useMemo(
				() => [...listedFolders, ...(shownFolder === undefined ? NONE : [shownFolder])],
				[listedFolders, shownFolder],
			),
		),
	);
	const itemOf = (row: FolderRow): FolderItem => {
		const repo = (path: string) => (repositories.has(path) ? [t("gitBadge")] : []);
		switch (row.kind) {
			case "project":
				return {
					key: row.key,
					row,
					label: row.name,
					Icon: ProjectIcon,
					badges: repo(row.folder),
					line: shortPath(row.folder, home),
					hint: undefined,
					current: row.project === where,
				};
			case "folder":
			case "found":
				return {
					key: row.key,
					row,
					label: row.name,
					Icon:
						row.kind === "found" ? FolderSearchIcon : repositories.has(row.folder) ? GitFolderIcon : FolderIcon,
					badges: repo(row.folder),
					line: shortPath(row.folder, home),
					hint: undefined,
					current: row.folder === folder,
				};
			case "home":
				return {
					key: row.key,
					row,
					label: t("homeFolder"),
					Icon: HouseIcon,
					badges: [],
					line: shortPath(row.folder, home),
					hint: undefined,
					current: row.folder === folder,
				};
			case "scratch":
				return {
					key: row.key,
					row,
					label: t("scratchFolder"),
					Icon: NoProjectIcon,
					badges: [],
					line: t("scratchLine"),
					hint: undefined,
					current: scratch,
				};
			case "new-folder":
			case "new-project": {
				const folderRow = row.kind === "new-folder";
				const named = row.name === undefined ? undefined : row.name;
				return {
					key: row.key,
					row,
					label:
						named === undefined
							? t(folderRow ? "startNewFolder" : "startNewProject")
							: t(folderRow ? "newFolderNamed" : "newProjectNamed", named),
					Icon: folderRow ? NewFolderIcon : NewProjectIcon,
					badges: [],
					line: undefined,
					hint:
						row.path !== undefined
							? shortPath(row.path, home)
							: base === undefined
								? undefined
								: `${shortPath(base, home)}/`,
					current: false,
					disabled: naming !== null && row.path === undefined,
				};
			}
			case "other":
				return {
					key: row.key,
					row,
					label: t("otherFolder"),
					Icon: FolderSearchIcon,
					badges: [],
					line: undefined,
					hint: t("otherFolderHint"),
					current: false,
				};
		}
	};
	const groups: PaletteGroup<FolderItem>[] = [
		{ key: "projects", title: t("projectsSection"), items: rows.projects.map(itemOf) },
		{ key: "folders", title: t("foldersSection"), items: rows.folders.map(itemOf) },
		{ key: "found", title: t("foundGroup", machineName ?? t("machine")), items: rows.found.map(itemOf) },
		{ key: "actions", title: t("actionsGroup"), items: rows.actions.map(itemOf) },
	];
	const close = () => popup.onOpenChange(false);
	const openMenu = useOpenCommandMenu();
	const pickFolder = (path: string) => {
		if (machine === undefined) return;
		close();
		onLocation({ kind: "folder", location: { machine, folder: path as FolderPath } });
	};
	const pick = async (item: FolderItem) => {
		const { row } = item;
		if (machine === undefined) return;
		switch (row.kind) {
			case "project":
				close();
				return onProject(row.project);
			case "folder":
			case "home":
				return pickFolder(row.folder);
			case "found": {
				// A folder the search found is placed by the machine first, as Pi's location page does.
				if (files === undefined) return;
				const placed = await action.run((context) => files.plain.folder({ path: row.folder }, context));
				if (placed.kind === "done") pickFolder(placed.value);
				return;
			}
			case "scratch":
				close();
				return onLocation({ kind: "scratch", machine });
			case "new-folder":
			case "new-project": {
				if (row.name === undefined || row.path === undefined) {
					setNaming(row.kind === "new-folder" ? "folder" : "project");
					setQuery("");
					return;
				}
				if (files === undefined) return;
				const { name, path } = row;
				const projectMake = row.kind === "new-project" ? make : undefined;
				const made = await action.run(async (context) => {
					const placed = await files.plain.makeFolder({ path }, context);
					if (projectMake === undefined) return { folder: placed, project: undefined };
					const { workspace } = await projectMake.makeWorkspace(
						{ kind: Project.name, name, input: { folder: placed, machine } },
						context,
					);
					return { folder: placed, project: workspace };
				});
				if (made.kind !== "done") return;
				if (made.value.project === undefined) return pickFolder(made.value.folder);
				close();
				return onProject(made.value.project);
			}
			case "other":
				close();
				openMenu?.({
					title: t("otherFolder"),
					page: <LocationPage onChange={onLocation} value={location ?? null} workspace={root} />,
				});
				return;
		}
	};
	const triggerWords = useTriggerWords(where, root, project?.name, folder, scratch, location === undefined);
	const TriggerIcon =
		where !== root
			? ProjectIcon
			: folder !== undefined
				? shownFolder !== undefined && repositories.has(shownFolder)
					? GitFolderIcon
					: folder === home
						? HouseIcon
						: FolderIcon
				: NoProjectIcon;
	const placeholder =
		naming === null
			? t("folderOn", machineName ?? t("machine"))
			: t(
					naming === "folder" ? "nameNewFolder" : "nameNewProject",
					base === undefined ? "~" : shortPath(base, home),
				);
	const error = action.error ?? refused;
	return (
		<StartPalette
			command={ChooseFolder.id}
			groups={groups}
			notice={
				error === undefined ? null : (
					<div className={styles.notice}>
						<ErrorLine text={error} />
					</div>
				)
			}
			onPick={(item) => void pick(item)}
			onQuery={setQuery}
			picker="folder"
			placeholder={placeholder}
			popup={popup}
			query={query}
			Row={FolderItemRow}
			trigger={
				<PickerTrigger
					icon={<TriggerIcon />}
					label={t("folderTrigger", triggerWords.name)}
					name={triggerWords.name}
					picker="folder"
					quiet={triggerWords.quiet}
				/>
			}
		/>
	);
}

/** The trigger's words: a project's name, a folder's, "Scratch folder", or "Folder" loading. */
function useTriggerWords(
	where: WorkspaceId,
	root: WorkspaceId,
	projectName: string | undefined,
	folder: string | undefined,
	scratch: boolean,
	loading: boolean,
): { readonly name: string; readonly quiet: string | undefined } {
	const { t } = useMessages(messages);
	const held = useWorkspace(where, INFO);
	const info = held.kind === "ready" ? held.held.data.info : undefined;
	if (where !== root) return { name: projectName ?? info?.name ?? t("folder"), quiet: undefined };
	if (folder !== undefined) return { name: folderLabel(folder), quiet: undefined };
	if (scratch && !loading) return { name: t("scratchFolder"), quiet: undefined };
	return { name: t("folder"), quiet: undefined };
}

/** A row: its icon, its name over its badges and path, its hint at the end, a check on the one shown. */
function FolderItemRow({ item }: { readonly item: FolderItem }) {
	const { Icon } = item;
	return (
		<>
			<span className={styles.rowIcon}>
				<Icon />
			</span>
			<span className={styles.rowText}>
				<span className={styles.rowName}>{item.label}</span>
				{item.line === undefined && item.badges.length === 0 ? null : (
					<span className={styles.rowLine}>
						{item.badges.map((badge) => (
							<span className={styles.badge} data-amp-start-badge={badge} key={badge}>
								{badge}
							</span>
						))}
						{item.line === undefined ? null : <span className={styles.rowPath}>{item.line}</span>}
					</span>
				)}
			</span>
			{item.hint === undefined ? null : <span className={styles.rowHint}>{item.hint}</span>}
			<span className={styles.check}>{item.current ? <CheckMark /> : null}</span>
		</>
	);
}

/** The check on the row shown. */
function CheckMark() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.75"
			viewBox="0 0 24 24"
		>
			<path d="M20 6 9 17l-5-5" />
		</svg>
	);
}

/**
 * The folders below `home` the machine's search finds for `query` (two letters at least), after a pause; an earlier
 * query's answer dropped, a failure finding nothing.
 */
function useFound(
	files: Pick<PlainAccess<typeof Files>, "search"> | undefined,
	home: string | undefined,
	query: string,
): readonly string[] {
	const [found, setFound] = useState<{ readonly query: string; readonly folders: readonly string[] }>();
	useLayoutEffect(() => {
		if (files === undefined || home === undefined || query.length < 2) return;
		const abort = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const searched = await files.search(
					{ folder: home, query, only: "folders" },
					withAbortSignal(abort.signal, BACKGROUND_CONTEXT),
				);
				if (abort.signal.aborted) return;
				setFound({ query, folders: searched.files.flatMap(({ path }) => appendedPath(home, path) ?? []) });
			} catch {
				if (!abort.signal.aborted) setFound({ query, folders: NONE });
			}
		}, PAUSE_MS);
		return () => {
			clearTimeout(timer);
			abort.abort();
		};
	}, [files, home, query]);
	return found?.query === query ? found.folders : NONE;
}
