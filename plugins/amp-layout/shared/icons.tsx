// Icons Pi Roam has none for, drawn as its own are: the text's colour, the size of their box.
import type { ReactNode } from "react";

const icon = (paths: ReactNode) =>
	function Icon() {
		return (
			<svg
				aria-hidden="true"
				fill="none"
				height="1em"
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="1.8"
				viewBox="0 0 24 24"
				width="1em"
			>
				{paths}
			</svg>
		);
	};

export const PullIcon = icon(
	<>
		<circle cx="6" cy="5.5" r="2.5" />
		<circle cx="18" cy="18.5" r="2.5" />
		<path d="M6 8v13M6 9c0 6 4 9.5 9.5 9.5" />
	</>,
);

export const ClockIcon = icon(
	<>
		<circle cx="12" cy="12" r="9" />
		<path d="M12 7v5l3 2" />
	</>,
);

// Amp's icons: Lucide's (ISC licence, THIRD_PARTY_LICENSES.txt), as Amp draws them, 1.75 wide. Their box sizes them.
const lucide = (paths: ReactNode) =>
	function Icon() {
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
				{paths}
			</svg>
		);
	};

/** Threads: `message-square-text`. */
export const ThreadsIcon = lucide(
	<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2zM7 11h10M7 15h6M7 7h8" />,
);

/** Activity: `newspaper`. */
export const ActivityIcon = lucide(
	<>
		<path d="M15 18h-5m8-4h-8m-6 8h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2" />
		<rect height="4" rx="1" width="8" x="10" y="6" />
	</>,
);

/** Projects: `folders`. */
export const ProjectsIcon = lucide(
	<>
		<path d="M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z" />
		<path d="M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1" />
	</>,
);

/** More: `ellipsis`. */
export const EllipsisIcon = lucide(
	<>
		<circle cx="12" cy="12" r="1" />
		<circle cx="19" cy="12" r="1" />
		<circle cx="5" cy="12" r="1" />
	</>,
);

/** The sidebar's toggle: `panel-left`. */
export const PanelLeftIcon = lucide(
	<>
		<rect height="18" rx="2" width="18" x="3" y="3" />
		<path d="M9 3v18" />
	</>,
);

/** Back: `arrow-left`. */
export const ArrowLeftIcon = lucide(<path d="m12 19-7-7 7-7m7 7H5" />);

/** Forward: `arrow-right`. */
export const ArrowRightIcon = lucide(<path d="M5 12h14m-7-7 7 7-7 7" />);

/** New thread: `square-pen`. */
export const SquarePenIcon = lucide(
	<>
		<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
		<path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
	</>,
);

/** Settings: `settings`. */
export const SettingsIcon = lucide(
	<>
		<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
		<circle cx="12" cy="12" r="3" />
	</>,
);

/** Search: `search`. */
export const SearchIcon = lucide(
	<>
		<path d="m21 21-4.34-4.34" />
		<circle cx="11" cy="11" r="8" />
	</>,
);

/** A project's folder: Lucide's `folder`, as Amp heads a directory's threads. */
export const FolderIcon = lucide(
	<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />,
);

/** A git repository's folder: Lucide's `folder-git`, as Amp heads the threads of a directory that is one. */
export const GitFolderIcon = lucide(
	<>
		<circle cx="12" cy="13" r="2" />
		<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Zm-6-7h3M7 13h3" />
	</>,
);

/** No Project: the folder dashed, as Amp's. */
export const NoProjectIcon = lucide(
	<path
		d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
		strokeDasharray="3 2.75"
	/>,
);

/** A remote machine (an SSH host): a runner, a box under two arcs, drawn after Amp's. */
export const RunnerIcon = lucide(
	<>
		<rect height="7" rx="3" width="18" x="3" y="13" />
		<path d="M7.5 16.5h3" />
		<path d="M9 9.6a4.2 4.2 0 0 1 6 0" />
		<path d="M6.2 6.8a8.2 8.2 0 0 1 11.6 0" />
	</>,
);

/** A machine of any other kind (a VM, a cloud machine): an orb, drawn after Amp's Orb executor. */
export const OrbIcon = lucide(
	<>
		<circle cx="12" cy="12" r="9" />
		<path d="M6.4 5c4.4 1.7 7.6 6.2 8.1 14.3" />
	</>,
);

/** This device: Lucide's `laptop`. */
export const DeviceIcon = lucide(
	<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2zM20.054 15.987H3.946" />,
);

/** New thread in a project: Lucide's `plus`. */
export const PlusIcon = lucide(<path d="M5 12h14M12 5v14" />);

/** A fold: Lucide's `chevron-up`, turned down while folded. */
export const ChevronUpIcon = lucide(<path d="m18 15-6-6-6 6" />);

/** `chevron-down`: a group's fold, turned right while folded. */
export const ChevronDownIcon = lucide(<path d="m6 9 6 6 6-6" />);

/** `chevron-right`: the picker's Effort and Other Models, each opening a panel beside it. */
export const ChevronRightIcon = lucide(<path d="m9 18 6-6-6-6" />);

/** `archive`: a thread's Archive under the pointer. */
export const ArchiveIcon = lucide(
	<>
		<rect height="5" rx="1" width="20" x="2" y="3" />
		<path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" />
	</>,
);

/** `check`: a thread's Settle under the pointer. */
export const CheckLineIcon = lucide(<path d="M20 6 9 17l-5-5" />);

/** `clock`: a thread's Snooze under the pointer. */
export const ClockLineIcon = lucide(
	<>
		<circle cx="12" cy="12" r="10" />
		<path d="M12 6v6l4 2" />
	</>,
);

// Amp's own icons, drawn as its app draws them (1.75 wide on a 24 grid, as the Lucide ones above): the Files view's.
const FILE_OUTLINE =
	"M6.313 2.43H13.994A2.219 2.219 0 0 1 15.563 3.08L20.088 7.605A2.219 2.219 0 0 1 20.738 9.174V18.519A3.051 3.051 0 0 1 17.687 21.57H6.313A3.051 3.051 0 0 1 3.262 18.519V5.481A3.051 3.051 0 0 1 6.313 2.43Z";
const FILE_FOLD = "M14.913 2.628V6.924A1.332 1.332 0 0 0 16.244 8.255H20.539";
const FOLDER_OUTLINE =
	"M4.815 2.985H8.81A1.997 1.997 0 0 1 10.222 3.569L12.382 5.729A1.997 1.997 0 0 0 13.794 6.313H19.185A2.94 2.94 0 0 1 22.125 9.254V18.075A2.94 2.94 0 0 1 19.185 21.015H4.815A2.94 2.94 0 0 1 1.875 18.075V5.925A2.94 2.94 0 0 1 4.815 2.985Z";

/** A file in the Files view: Amp's file with a code mark, whatever its type. */
export const TreeFileIcon = lucide(
	<>
		<path d={FILE_OUTLINE} />
		<path d={FILE_FOLD} />
		<path d="M9.9 11.8L7.6 14.4 9.9 17M14.1 11.8L16.4 14.4 14.1 17" />
	</>,
);

/** A closed folder in the Files view: Amp's folder. */
export const TreeFolderIcon = lucide(<path d={FOLDER_OUTLINE} />);

/** An open folder in the Files view: Amp's folder-open. */
export const TreeFolderOpenIcon = lucide(
	<>
		<path d="M3 17.6V6.3a2.8 2.8 0 0 1 2.8-2.8h2.9c.75 0 1.4.3 1.9.85l.9 1c.5.55 1.15.85 1.9.85h4.2a2.8 2.8 0 0 1 2.8 2.8v.8" />
		<path d="M3.2 18.3l1.9-6a2.6 2.6 0 0 1 2.5-1.8h12.2a1.8 1.8 0 0 1 1.7 2.35l-1.75 5.6a2.8 2.8 0 0 1-2.65 1.95H5.6a2.6 2.6 0 0 1-2.4-2.1Z" />
	</>,
);

/** A folder row's chevron: Amp's, turned down while open. */
export const TreeChevronIcon = lucide(<path d="M9.25 5.5 15.75 12l-6.5 6.5" />);

/** New File: Amp's file with a plus. */
export const NewFileIcon = lucide(
	<>
		<path d={FILE_OUTLINE} />
		<path d={FILE_FOLD} />
		<path d="M12 11V17.6M8.7 14.3H15.3" />
	</>,
);

/** New Folder: Amp's folder with a plus. */
export const NewFolderIcon = lucide(
	<>
		<path d={FOLDER_OUTLINE} />
		<path d="M12 10.4V17M8.7 13.7H15.3" />
	</>,
);

/** Upload File: Amp's arrow into a tray. */
export const UploadIcon = lucide(
	<>
		<path d="M12 14.6V2.2M7 7L12 2 17 7" />
		<path d="M3.2 14.4V15.8A4.2 4.2 0 0 0 7.4 20H16.6A4.2 4.2 0 0 0 20.8 15.8V14.4" />
	</>,
);

/** Show Ignored Files: Amp's file with a ring. */
export const ShowIgnoredIcon = lucide(
	<>
		<path d={FILE_OUTLINE} />
		<path d={FILE_FOLD} />
		<path d="M9.8 14.6a2.2 2.2 0 1 1 4.4 0a2.2 2.2 0 1 1 -4.4 0Z" />
		<path d="M7.2 14.6H9.8M14.2 14.6H16.8" />
	</>,
);

/** Hide Ignored Files: Amp's file with an asterisk. */
export const HideIgnoredIcon = lucide(
	<>
		<path d={FILE_OUTLINE} />
		<path d={FILE_FOLD} />
		<path d="M12 10.6V18.2M8.7 12.5L15.3 16.3M8.7 16.3L15.3 12.5" />
	</>,
);

/** Collapse All: Amp's two chevrons closing on a line. */
export const CollapseAllIcon = lucide(<path d="M7 2.4L12 7.4 17 2.4M7 21.6L12 16.6 17 21.6M3 12H21" />);

/** A row's menu: Amp's three dots upright. */
export const MoreVerticalIcon = lucide(
	<>
		<path d="M12 5h.01" strokeWidth="3" />
		<path d="M12 12h.01" strokeWidth="3" />
		<path d="M12 19h.01" strokeWidth="3" />
	</>,
);

/** The Files tab: Lucide's `list-tree`, as Amp's tab draws it. */
export const FilesTabIcon = lucide(<path d="M21 12h-8M21 6H8M21 18h-8M3 6v4c0 1.1.9 2 2 2h3M3 10v6c0 1.1.9 2 2 2h3" />);

/** Copy Path: Lucide's `copy`. */
export const CopyIcon = lucide(
	<>
		<rect height="14" rx="2" ry="2" width="14" x="8" y="8" />
		<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
	</>,
);

/** Download: Lucide's `download`. */
export const DownloadIcon = lucide(<path d="M12 15V3M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5" />);

/** The Terminal tab: Lucide's `square-terminal`, as Amp's "+" menu draws it. */
export const SquareTerminalIcon = lucide(
	<>
		<path d="m7 11 2-2-2-2M11 13h4" />
		<rect height="18" rx="2" width="18" x="3" y="3" />
	</>,
);

/** The Changes tab: Amp's plus, slash and minus (its `alt-changes` pane's icon, drawn from its "+" menu). */
export const ChangesIcon = lucide(<path d="M4 7h6M7 4v6M14 18h6M19 4 5 20" />);

/** A tab's close: Lucide's `x`. */
export const XIcon = lucide(<path d="M18 6 6 18M6 6l12 12" />);
