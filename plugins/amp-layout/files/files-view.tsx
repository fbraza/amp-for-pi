// Amp's Files for one folder of one machine as the person reaches it from a place: its toolbar (`toolbar.tsx`) over
// its tree (`tree.tsx`), the folder and each repository in it a root (`roots.ts`), each folder shown listed by the
// files plugin (`listings.ts`), each root's repository coloured (`RepoStatus`, `row-status.ts`), the rows made by
// `nodes.ts`. What the person reaches is the files plugin's `Files` hold (`access`): with Use they make files and
// folders and upload (`uploads.ts`); with Read (a session's Viewer: the session's folders only) the tree only reads.
// A tap on a file opens it in Pi's File pane as the area's pending tab (`useSessionSide`), a double-click keeps it;
// the file opened last is the tree's current row. Open folders, the current row and the root picked stay while the
// view stays mounted (its side entry is kept mounted); "Show ignored files" is the person's on this device, as Amp
// keeps it (`amp:files-show-ignored`).

import {
	BACKGROUND_CONTEXT,
	bool,
	lastName,
	parentPath,
	pathBelow,
	reportError,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { useErrorText, useHeld, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { FilePane } from "@earendil-works/pi-roam/v1/web/files";
import { useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { type DragEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AmpFilesPane } from "../contract.web.ts";
import { messages } from "../shared/messages.ts";
import { threadsWeb } from "../shared/web-plugin.ts";
import styles from "../styles/files.module.css";
import shared from "../styles/shared.module.css";
import { useFolderViews, useViewScreen } from "./listings.ts";
import { type EntryNode, type FilesNode, type NewEntry, pathOfId, rowId, shownFolders, treeOf } from "./nodes.ts";
import { useRootGits, useRoots } from "./roots.ts";
import { FilesToolbar, type ToolbarActions } from "./toolbar.tsx";
import { FilesTree, type TreeActions } from "./tree.tsx";
import { makeEntry, useFailureWords, useUploads } from "./uploads.ts";

/** Whether ignored entries show, per person and device (Amp's "Show ignored files", off at first). */
export const ShowIgnored = threadsWeb.pageSlot("files-show-ignored", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

/** What the view reads of `Files`: what the person reaches (`use`, or `read` of the place's folders). */
const ACCESS = ["access"] as const;

/** A row picked: its id, the entry it stands for, its root. */
type Picked = Pick<EntryNode, "id" | "path" | "root" | "type">;

/** A name that can't be an entry's: empty, `.`, `..`, or holding a separator. */
const BAD_NAME = /^\.{1,2}$|[/\\\0]/;

/** The view (see the file's head). */
export function FilesView({
	workspace,
	machine,
	folder,
}: {
	readonly workspace: WorkspaceId;
	readonly machine: MachineId;
	readonly folder: string;
}) {
	const { t } = useMessages(messages);
	const errorText = useErrorText();
	const failureWords = useFailureWords();
	const side = useSessionSide();
	const screen = useViewScreen(AmpFilesPane.part);
	const held = useHeld(Files, { workspace, machine }, ACCESS);
	const files = held.kind === "ready" ? held.held.plain : undefined;
	const canWrite = held.kind === "ready" && held.held.data.access.kind === "use";
	const [expanded, setExpanded] = useState<readonly string[]>([]);
	const [current, setCurrent] = useState<string>();
	// The row picked last (Amp's selection): filled as current, where New File and New Folder make their entry.
	const [selected, setSelected] = useState<Picked>();
	const [creating, setCreating] = useState<NewEntry>();
	const [refused, setRefused] = useState<string>();
	const [showIgnored, setShowIgnored] = usePageSlot(ShowIgnored);
	const uploads = useUploads(canWrite ? files : undefined);
	const main = useMemo(() => [folder], [folder]);
	const mainViews = useFolderViews(workspace, machine, main, screen);
	const roots = useRoots(workspace, machine, folder, mainViews.get(folder));
	const open = useMemo(() => new Set(expanded), [expanded]);
	const shown = useMemo(() => shownFolders(roots, open), [roots, open]);
	const listings = useFolderViews(workspace, machine, shown, screen);
	const { gits, reads, failures } = useRootGits(workspace, machine, roots);
	// The listings as they are now, for the calls made after a render (a refresh, a new entry's folder read again).
	const latest = useRef(listings);
	latest.current = listings;
	// A root's new read means its disk changed: the folders it shows are read again (Pi's listing reads once).
	const readsBefore = useRef(reads);
	useEffect(() => {
		const before = readsBefore.current;
		readsBefore.current = reads;
		for (const [root, read] of reads) {
			const was = before.get(root);
			if (was === undefined || was === read) continue;
			for (const [path, view] of latest.current)
				if (pathBelow(root, path) !== undefined && view.kind !== "loading" && view.calls !== undefined)
					void view.calls.refresh({}, BACKGROUND_CONTEXT).catch(() => {});
		}
	}, [reads]);
	const currentPath = current === undefined ? undefined : pathOfId(current);
	const tree = useMemo(
		() =>
			treeOf({
				roots,
				listings,
				gits,
				expanded: open,
				showIgnored,
				current: currentPath,
				creating,
				uploads: uploads.uploads,
				loading: t("loadingFiles"),
				more: t("moreFiles"),
			}),
		[roots, listings, gits, open, showIgnored, currentPath, creating, uploads.uploads, t],
	);
	// A row picked that is no longer drawn (its folder folded away, deleted) is picked no more: nothing makes an entry
	// in a folder out of sight.
	useEffect(() => {
		if (selected !== undefined && !drawn(tree.nodes, selected.id)) setSelected(undefined);
	}, [tree.nodes, selected]);
	// A compacted row's next folder opens with it (Amp's compaction: an open folder listing one folder alone).
	const { opening } = tree;
	useEffect(() => {
		if (opening.length > 0) setExpanded((now) => [...now, ...opening.filter((id) => !now.includes(id))]);
	}, [opening]);
	const single = roots.length === 1;
	// Where New File, New Folder and Upload File put their entry: the folder picked last, a file's folder; the one root
	// while it is the only one (Amp's `targetDirectoryPath`).
	const target = useMemo((): { readonly folder: string; readonly root: string } | undefined => {
		if (selected !== undefined) {
			if (selected.type === "directory") return { folder: selected.path, root: selected.root };
			return { folder: parentPath(selected.path) ?? selected.root, root: selected.root };
		}
		return single ? { folder, root: folder } : undefined;
	}, [selected, single, folder]);
	// The device's file picker, one for the view: "Upload Files…" names the folder it fills.
	const input = useRef<HTMLInputElement>(null);
	const pickedFor = useRef<{ readonly folder: string; readonly root: string } | undefined>(undefined);
	const naming = useRef(false);
	const reveal = useCallback(
		(at: string, root: string) => {
			// A folder opens to show what goes in it; the one root is always open.
			if (single && at === root) return;
			setExpanded((now) => (now.includes(rowId(root, at)) ? now : [...now, rowId(root, at)]));
		},
		[single],
	);
	const openFile = useCallback(
		(node: { readonly id: string; readonly path: string }, tab: "pending" | "kept") => {
			setCurrent(node.id);
			side?.open(FilePane, { machine, path: node.path }, { pending: tab === "pending" });
		},
		[side, machine],
	);
	const newEntry = useCallback(
		(type: NewEntry["type"], at: string, root: string) => {
			setRefused(undefined);
			setCreating({ type, folder: at, root });
			reveal(at, root);
		},
		[reveal],
	);
	const { start: startUploads, replace: replaceUpload, cancel: cancelUpload } = uploads;
	const startUpload = useCallback(
		(picked: readonly File[], at: string, root: string) => {
			startUploads(picked, at);
			reveal(at, root);
		},
		[startUploads, reveal],
	);
	const write = useMemo((): TreeActions["write"] => {
		if (!canWrite || files === undefined) return undefined;
		return {
			newEntry,
			pickUpload: (at, root) => {
				pickedFor.current = { folder: at, root };
				input.current?.click();
			},
			upload: startUpload,
			name: (name) => {
				if (creating === undefined || naming.current) return;
				if (BAD_NAME.test(name)) {
					setRefused(t("badName"));
					return;
				}
				naming.current = true;
				const made = creating;
				void makeEntry(files, made.folder, name, made.type, errorText, BACKGROUND_CONTEXT).then((answer) => {
					naming.current = false;
					if (answer.kind === "taken") return setRefused(t("nameTaken", name));
					if (answer.kind === "failed") return setRefused(failureWords(answer.why));
					setCreating(undefined);
					setRefused(undefined);
					const view = latest.current.get(made.folder);
					if (view !== undefined && view.kind !== "loading" && view.calls !== undefined)
						void view.calls.refresh({}, BACKGROUND_CONTEXT).catch(() => {});
					if (made.type === "file") {
						const id = rowId(made.root, answer.path);
						setSelected({ id, path: answer.path, root: made.root, type: "file" });
						openFile({ id, path: answer.path }, "pending");
					}
				});
			},
			stopNaming: () => {
				setCreating(undefined);
				setRefused(undefined);
			},
			replace: replaceUpload,
			cancel: cancelUpload,
		};
	}, [
		canWrite,
		files,
		newEntry,
		startUpload,
		creating,
		errorText,
		failureWords,
		t,
		openFile,
		replaceUpload,
		cancelUpload,
	]);
	const actions = useMemo(
		(): TreeActions => ({
			open: openFile,
			select: ({ id, path, root, type }) => setSelected({ id, path, root, type }),
			expand: (id) => setExpanded((now) => (now.includes(id) ? now : [...now, id])),
			copyPath: (path) => void navigator.clipboard?.writeText(path).catch(() => {}),
			download: (path) => {
				void files?.download({ path }, BACKGROUND_CONTEXT).then(
					({ url }) => {
						const link = document.createElement("a");
						link.href = url;
						link.download = lastName(path);
						link.click();
					},
					(error: unknown) => reportError("amp layout: a file's download address was refused", error),
				);
			},
			write,
		}),
		[openFile, files, write],
	);
	const toolbar = useMemo(
		(): ToolbarActions => ({
			write:
				write === undefined
					? undefined
					: {
							here: target !== undefined,
							newFile: () => target !== undefined && write.newEntry("file", target.folder, target.root),
							newFolder: () => target !== undefined && write.newEntry("directory", target.folder, target.root),
							// Amp offers no upload among several roots (`canUpload`: not `rootIsVirtual`).
							upload: single ? () => write.pickUpload(folder, folder) : undefined,
						},
			ignored: tree.ignoredSeen ? { shown: showIgnored, toggle: () => setShowIgnored(!showIgnored) } : undefined,
			collapse: { can: expanded.length > 0, run: () => setExpanded([]) },
		}),
		[write, target, single, folder, tree.ignoredSeen, showIgnored, setShowIgnored, expanded.length],
	);
	// Files from the device dropped on the tree's free space go to the one root, as in Pi's Files.
	const dropOnRoot =
		write !== undefined && single
			? (event: DragEvent) => {
					if (!event.dataTransfer.types.includes("Files")) return;
					event.preventDefault();
					if (event.type === "drop") write.upload([...event.dataTransfer.files], folder, folder);
				}
			: undefined;
	return (
		<section className={styles.pane} data-amp-files="" data-amp-files-folder={folder}>
			<FilesToolbar actions={toolbar} />
			{failures.map(({ root, text, retry }) => (
				<div className={styles.notice} data-amp-files-git-failed={root.path} key={root.path} role="alert">
					<span>{t("gitFailed", root.name, text)}</span>
					{retry === undefined ? null : (
						<button className={styles.textButton} onClick={retry} type="button">
							{t("retry")}
						</button>
					)}
				</div>
			))}
			{write === undefined ? null : (
				<input
					className={shared.srOnly}
					data-amp-files-upload-input=""
					multiple
					onChange={(event) => {
						const at = pickedFor.current;
						pickedFor.current = undefined;
						if (at !== undefined) write.upload([...(event.target.files ?? [])], at.folder, at.root);
						event.target.value = "";
					}}
					ref={input}
					tabIndex={-1}
					type="file"
				/>
			)}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: a drop target for files; the tree inside is the control. */}
			<div className={styles.scroller} onDragOver={dropOnRoot} onDrop={dropOnRoot}>
				<FilesTree
					actions={actions}
					current={current}
					selected={selected?.id}
					uploads={uploads.states}
					expanded={expanded}
					machine={machine}
					naming={refused}
					nodes={tree.nodes}
					onExpanded={setExpanded}
					workspace={workspace}
				/>
			</div>
		</section>
	);
}

/** Whether row `id` is among `nodes`, at any depth. */
function drawn(nodes: readonly FilesNode[], id: string): boolean {
	return nodes.some((node) => node.id === id || (node.kind === "entry" && drawn(node.children ?? [], id)));
}
