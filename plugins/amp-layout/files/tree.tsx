// The Files view's tree: Elanor's `FileTree` (its roving focus, arrow keys, type-ahead and the tip for a cut name)
// drawing Amp's rows (`files.module.css`): a chevron for a folder (a spacer for a file), a folder, open folder or file
// icon (Lucide's, the nearest to Amp's), the name, git's letter in a small square at the end, and a ⋮ menu that takes
// the letter's place under the pointer. A row's git state is on it as data (`data-amp-git`: `added`, `deleted`,
// `modified`, `renamed`; `data-amp-ignored`, `data-amp-ghost` for a deleted entry no longer on disk), which the
// stylesheet colours. A tap on a file opens it (the view opens it in Pi's File pane as the pending tab), a double-click
// keeps it, Enter opens it from the keyboard; a tap on a folder opens or folds it. Every row on disk drags as Pi's file
// mention; a folder row takes files dropped from the device where the person may upload. The new entry's name is typed
// in a row of its own, first in its folder; uploads under way are rows too.

import { FileTree, type FileTreeItemState } from "@earendil-works/elanor-react";
import { parentPath, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { mentionPart } from "@earendil-works/pi-roam/v1/mentions";
import { Menu, useAction, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { dragMentions } from "@earendil-works/pi-roam/v1/web/mentions";
import {
	createContext,
	type DragEvent,
	type KeyboardEvent,
	type SyntheticEvent,
	use,
	useCallback,
	useState,
} from "react";
import {
	ChevronRightIcon,
	CopyIcon,
	DownloadIcon,
	EllipsisVerticalIcon,
	FileCodeIcon,
	FolderIcon,
	FolderOpenIcon,
	NewFileIcon,
	NewFolderIcon,
	UploadIcon,
} from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/files.module.css";
import type { ListingCalls } from "./listings.ts";
import { FileMention } from "./mention.ts";
import type { EntryNode, FilesNode, NewEntry } from "./nodes.ts";
import type { GitMark } from "./row-status.ts";
import { type Upload, type UploadState, useFailureWords } from "./uploads.ts";

/** What the rows ask the view for. */
export type TreeActions = {
	/** Opens a file in Pi's File pane: as the pending tab (a tap), or kept (a double-click). */
	readonly open: (node: EntryNode, tab: "pending" | "kept") => void;
	/** The row pressed last: where New File and New Folder make their entry. */
	readonly select: (node: EntryNode) => void;
	readonly expand: (id: string) => void;
	readonly copyPath: (path: string) => void;
	readonly download: (path: string) => void;
	/** None where the person may not write on the machine (Read). */
	readonly write:
		| {
				readonly newEntry: (type: NewEntry["type"], folder: string, root: string) => void;
				readonly pickUpload: (folder: string, root: string) => void;
				readonly upload: (files: readonly File[], folder: string, root: string) => void;
				readonly name: (name: string) => void;
				readonly stopNaming: () => void;
				readonly replace: (id: number) => void;
				readonly cancel: (id: number) => void;
		  }
		| undefined;
};

/** Amp's letter for each kind (`W_`). */
const LETTERS: Readonly<Record<GitMark, string>> = { added: "A", deleted: "D", modified: "M", renamed: "R" };

/** The tree of `nodes` (see the file's head). */
export function FilesTree({
	workspace,
	machine,
	nodes,
	expanded,
	current,
	selected,
	uploads,
	naming,
	onExpanded,
	actions,
}: {
	readonly workspace: WorkspaceId;
	readonly machine: MachineId;
	readonly nodes: readonly FilesNode[];
	readonly expanded: readonly string[];
	/** The open file's row id: the tree's current row. */
	readonly current: string | undefined;
	/** The row picked last, filled as Amp fills its selection. */
	readonly selected: string | undefined;
	/** How the uploads under way stand, by id. */
	readonly uploads: ReadonlyMap<number, UploadState>;
	/** Why the new entry's name was refused, if it was. */
	readonly naming: string | undefined;
	readonly onExpanded: (expanded: string[]) => void;
	readonly actions: TreeActions;
}) {
	const { t } = useMessages(messages);
	// The folder row files from the device are dragged over (`null`: none).
	const [over, setOver] = useState<string | null>(null);
	const upload = actions.write?.upload;
	const dragging = useCallback(
		(node: EntryNode) => (event: DragEvent) => {
			// Nowhere to upload: the drag isn't taken, so the browser offers no drop.
			if (upload === undefined || !event.dataTransfer.types.includes("Files")) return;
			event.preventDefault();
			event.stopPropagation();
			event.dataTransfer.dropEffect = "copy";
			setOver(node.id);
		},
		[upload],
	);
	const dropped = useCallback(
		(node: EntryNode) => (event: DragEvent) => {
			if (upload === undefined || !event.dataTransfer.types.includes("Files")) return;
			event.preventDefault();
			event.stopPropagation();
			setOver(null);
			upload([...event.dataTransfer.files], node.path, node.root);
		},
		[upload],
	);
	const drag = useCallback(
		(node: EntryNode) => (event: DragEvent) => {
			const label = node.type === "directory" ? `${node.name}/` : node.name;
			const mention = mentionPart(FileMention, { machine, path: node.path }, label);
			dragMentions(event.dataTransfer, { from: workspace, mentions: [mention] }, node.path);
		},
		[workspace, machine],
	);
	const row = useCallback(
		({ node, expanded: open }: FileTreeItemState<FilesNode>) => {
			switch (node.kind) {
				case "entry":
					return (
						<EntryRow
							actions={actions}
							node={node}
							onDragOver={dragging}
							onDragStart={drag}
							onDrop={dropped}
							open={open}
							over={over === node.id}
							picked={selected === node.id}
						/>
					);
				case "new":
					return <NewRow actions={actions} entry={node.entry} refused={naming} />;
				case "upload":
					return <UploadRow actions={actions} upload={node.upload} />;
				case "loading":
					return (
						<FileTree.Item aria-busy className={styles.row} data-amp-files-loading="">
							<span className={styles.spacer} />
							<FileTree.ItemLabel className={styles.faded}>{node.name}</FileTree.ItemLabel>
						</FileTree.Item>
					);
				case "failed":
					return <FailedRow calls={node.calls} text={node.text} />;
				case "more":
					return <MoreRow calls={node.calls} name={node.name} />;
			}
		},
		[actions, drag, dragging, dropped, naming, over, selected],
	);
	return (
		<UploadStates value={uploads}>
			<FileTree.Root
				aria-label={t("filesTree")}
				className={styles.tree}
				currentId={current ?? null}
				expanded={expanded}
				items={nodes}
				onDragLeave={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null);
				}}
				onExpandedChange={onExpanded}
			>
				{row}
			</FileTree.Root>
		</UploadStates>
	);
}

/** Stops a press or a plain key on a control inside a row from acting on the row (the tree takes plain keys). */
function inside(event: SyntheticEvent): void {
	event.stopPropagation();
}

/** One entry's row (see the file's head). */
function EntryRow({
	node,
	open,
	over,
	picked,
	actions,
	onDragStart,
	onDragOver,
	onDrop,
}: {
	readonly node: EntryNode;
	readonly open: boolean;
	readonly over: boolean;
	readonly picked: boolean;
	readonly actions: TreeActions;
	readonly onDragStart: (node: EntryNode) => (event: DragEvent) => void;
	readonly onDragOver: (node: EntryNode) => (event: DragEvent) => void;
	readonly onDrop: (node: EntryNode) => (event: DragEvent) => void;
}) {
	const { t } = useMessages(messages);
	const folder = node.type === "directory";
	const { mark, ignored } = node.git;
	const live = !node.ghost;
	const opens = live && !folder;
	return (
		<FileTree.Item
			aria-disabled={node.ghost || undefined}
			className={styles.row}
			data-amp-files-drop={over ? "" : undefined}
			data-amp-files-entry={node.path}
			data-amp-files-name={node.name}
			data-amp-ghost={node.ghost ? "" : undefined}
			data-amp-git={mark}
			data-amp-ignored={ignored ? "" : undefined}
			data-amp-root={node.top ? "" : undefined}
			data-amp-selected={picked ? "" : undefined}
			draggable={live}
			onClick={() => {
				if (!live) return;
				actions.select(node);
				if (opens) actions.open(node, "pending");
			}}
			onDoubleClick={opens ? () => actions.open(node, "kept") : undefined}
			onDragOver={live && folder ? onDragOver(node) : undefined}
			onDragStart={live ? onDragStart(node) : undefined}
			onDrop={live && folder ? onDrop(node) : undefined}
			onKeyDown={
				opens
					? (event: KeyboardEvent) => {
							if (event.key === "Enter") actions.open(node, "pending");
						}
					: undefined
			}
		>
			{folder && live ? (
				<span className={styles.chevron}>
					<ChevronRightIcon />
				</span>
			) : (
				<span className={styles.spacer} />
			)}
			<span className={styles.icon}>{folder ? open ? <FolderOpenIcon /> : <FolderIcon /> : <FileCodeIcon />}</span>
			<FileTree.ItemLabel className={styles.name}>
				{node.segments.map((name, at) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: a compacted row's names, by place.
					<span key={at}>
						{at === 0 ? null : <span className={styles.separator}>/</span>}
						{name}
					</span>
				))}
			</FileTree.ItemLabel>
			{mark === undefined ? null : (
				<span aria-label={t(BADGE_WORDS[mark])} className={styles.badge} data-amp-git-badge="" role="img">
					{LETTERS[mark]}
				</span>
			)}
			{live ? <RowMenu actions={actions} node={node} open={open} /> : null}
		</FileTree.Item>
	);
}

/** A badge's name in words, by kind. */
const BADGE_WORDS: Readonly<Record<GitMark, "gitAdded" | "gitDeleted" | "gitModified" | "gitRenamed">> = {
	added: "gitAdded",
	deleted: "gitDeleted",
	modified: "gitModified",
	renamed: "gitRenamed",
};

/**
 * A row's ⋮ menu, as Amp's row menu over what Pi's `Files` can do: a folder's Expand, New File…, New Folder…,
 * Copy Path, Upload Files…; a file's New File… and New Folder… beside it, Open, Download, Copy Path. Writing only
 * with Use.
 */
function RowMenu({
	node,
	open,
	actions,
}: {
	readonly node: EntryNode;
	readonly open: boolean;
	readonly actions: TreeActions;
}) {
	const { t } = useMessages(messages);
	const popup = usePopup();
	const folder = node.type === "directory";
	const { write } = actions;
	// A file's new entries go beside it, in its folder.
	const parent = folder ? node.path : (parentPath(node.path) ?? node.path);
	return (
		<Menu.Root popup={popup}>
			<Menu.Trigger
				render={
					<button
						aria-label={t("rowMenu", node.name)}
						className={styles.menu}
						data-amp-files-menu={node.path}
						onClick={inside}
						onDoubleClick={inside}
						onKeyDown={(event) => {
							if (!event.altKey && !event.ctrlKey && !event.metaKey) event.stopPropagation();
						}}
						type="button"
					/>
				}
			>
				<EllipsisVerticalIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup data-amp-files-row-menu="">
						{folder && !open ? (
							<Menu.Item icon={<FolderIcon />} onClick={() => actions.expand(node.id)}>
								{t("expand")}
							</Menu.Item>
						) : null}
						{write === undefined ? null : (
							<>
								<Menu.Item
									data-amp-files-new-file=""
									icon={<NewFileIcon />}
									onClick={() => write.newEntry("file", parent, node.root)}
								>
									{t("newFileItem")}
								</Menu.Item>
								<Menu.Item
									data-amp-files-new-folder=""
									icon={<NewFolderIcon />}
									onClick={() => write.newEntry("directory", parent, node.root)}
								>
									{t("newFolderItem")}
								</Menu.Item>
								<Menu.Separator />
							</>
						)}
						{folder ? null : (
							<>
								<Menu.Item icon={<FileCodeIcon />} onClick={() => actions.open(node, "kept")}>
									{t("openFile")}
								</Menu.Item>
								<Menu.Item icon={<DownloadIcon />} onClick={() => actions.download(node.path)}>
									{t("download")}
								</Menu.Item>
							</>
						)}
						<Menu.Item
							data-amp-files-copy-path=""
							icon={<CopyIcon />}
							onClick={() => actions.copyPath(node.path)}
						>
							{t("copyPath")}
						</Menu.Item>
						{folder && write !== undefined ? (
							<Menu.Item icon={<UploadIcon />} onClick={() => write.pickUpload(node.path, node.root)}>
								{t("uploadFiles")}
							</Menu.Item>
						) : null}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/**
 * The new entry's row: its name typed in place (Amp's name editor), made at Enter or when the field loses the focus
 * with a name, dropped at Escape or empty; a refusal (a name taken) under it until the name changes.
 */
function NewRow({
	entry,
	refused,
	actions,
}: {
	readonly entry: NewEntry;
	readonly refused: string | undefined;
	readonly actions: TreeActions;
}) {
	const { t } = useMessages(messages);
	const [name, setName] = useState("");
	const write = actions.write;
	if (write === undefined) return null;
	const done = () => {
		const trimmed = name.trim();
		if (trimmed === "") write.stopNaming();
		else write.name(trimmed);
	};
	return (
		<FileTree.Item className={styles.row} data-amp-files-new={entry.type}>
			<span className={styles.spacer} />
			<span className={styles.icon}>{entry.type === "directory" ? <FolderIcon /> : <FileCodeIcon />}</span>
			<input
				aria-invalid={refused === undefined ? undefined : true}
				aria-label={t(entry.type === "directory" ? "folderName" : "fileName")}
				// biome-ignore lint/a11y/noAutofocus: the name is typed at once, as in Amp's tree.
				autoFocus
				className={styles.nameField}
				onBlur={done}
				onChange={(event) => setName(event.target.value)}
				onClick={inside}
				onKeyDown={(event) => {
					event.stopPropagation();
					if (event.key === "Enter") done();
					else if (event.key === "Escape") write.stopNaming();
				}}
				spellCheck={false}
				value={name}
			/>
			{refused === undefined ? null : (
				<span className={styles.refused} role="alert">
					{refused}
				</span>
			)}
		</FileTree.Item>
	);
}

/** How the uploads stand, by id: read by each upload's row alone, so a byte sent renders no other row. */
const UploadStates = createContext<ReadonlyMap<number, UploadState>>(new Map());

/** An upload under way: its name and how it stands; Replace or Cancel while it asks, Dismiss once it failed. */
function UploadRow({ upload, actions }: { readonly upload: Upload; readonly actions: TreeActions }) {
	const { t } = useMessages(messages);
	const state = use(UploadStates).get(upload.id);
	const failure = useFailureWords();
	const write = actions.write;
	if (write === undefined || state === undefined) return null;
	return (
		<FileTree.Item className={styles.row} data-amp-files-upload={state.kind}>
			<span className={styles.spacer} />
			<span className={styles.icon}>
				<UploadIcon />
			</span>
			<FileTree.ItemLabel className={styles.name}>
				{state.kind === "asking" ? t("replaceFile", upload.name) : upload.name}
			</FileTree.ItemLabel>
			{state.kind === "sending" ? (
				<span className={styles.faded}>
					{t("uploading", upload.size === 0 ? 100 : Math.round((state.sent / upload.size) * 100))}
				</span>
			) : null}
			{state.kind === "failed" ? (
				<span className={styles.refused} role="alert">
					{failure(state.why)}
				</span>
			) : null}
			{state.kind === "asking" ? (
				<button
					className={styles.textButton}
					onClick={(event) => {
						inside(event);
						write.replace(upload.id);
					}}
					type="button"
				>
					{t("replace")}
				</button>
			) : null}
			<button
				className={styles.textButton}
				onClick={(event) => {
					inside(event);
					write.cancel(upload.id);
				}}
				type="button"
			>
				{t(state.kind === "failed" ? "dismiss" : "cancel")}
			</button>
		</FileTree.Item>
	);
}

/** A folder whose listing failed: its words, and a tap reads it again where that can help. */
function FailedRow({ calls, text }: { readonly calls: ListingCalls | undefined; readonly text: string }) {
	const { t } = useMessages(messages);
	const action = useAction(calls);
	return (
		<FileTree.Item
			className={styles.row}
			data-amp-files-failed=""
			onClick={calls === undefined ? undefined : () => void action.run((ctx) => calls.refresh({}, ctx))}
		>
			<span className={styles.spacer} />
			<FileTree.ItemLabel className={styles.refusedText} role="alert">
				{action.error ?? (calls === undefined ? text : t("retryFailed", text))}
			</FileTree.ItemLabel>
		</FileTree.Item>
	);
}

/** A folder's More: widens its list by a page. */
function MoreRow({ calls, name }: { readonly calls: ListingCalls; readonly name: string }) {
	const { t } = useMessages(messages);
	const action = useAction(calls);
	return (
		<FileTree.Item
			aria-disabled={action.pending || undefined}
			className={styles.row}
			data-amp-files-more=""
			onClick={() => void action.run((ctx) => calls.more({}, ctx))}
		>
			<span className={styles.spacer} />
			<FileTree.ItemLabel className={styles.faded}>
				{action.error ?? (action.pending ? t("loadingFiles") : name)}
			</FileTree.ItemLabel>
		</FileTree.Item>
	);
}
