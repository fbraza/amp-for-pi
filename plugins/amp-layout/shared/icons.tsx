// Amp's icons: Lucide's (ISC licence, THIRD_PARTY_LICENSES.txt), as Amp draws them, 1.75 wide. Their box sizes them,
// but the few drawn in a line of text or in Pi's own rows, which are the size of that text.
import type { ReactNode } from "react";

const lucide = (paths: ReactNode, size?: "1em") =>
	function Icon() {
		return (
			<svg
				aria-hidden="true"
				fill="none"
				height={size}
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="1.75"
				viewBox="0 0 24 24"
				width={size}
			>
				{paths}
			</svg>
		);
	};

/** A pull request: `git-pull-request`, the size of its text. */
export const PullIcon = lucide(
	<>
		<circle cx="18" cy="18" r="3" />
		<circle cx="6" cy="6" r="3" />
		<path d="M13 6h3a2 2 0 0 1 2 2v7M6 9v12" />
	</>,
	"1em",
);

/** Lucide's `clock`. */
const CLOCK = (
	<>
		<circle cx="12" cy="12" r="10" />
		<path d="M12 6v6l4 2" />
	</>
);

/** A snoozed thread, and Snooze: `clock`, the size of its text. */
export const ClockIcon = lucide(CLOCK, "1em");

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

/** New session: `square-pen`. */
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

/** Lucide's `folder` outline, which its folder icons draw. */
const FOLDER =
	"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z";

/** A folder: Lucide's `folder`, as Amp heads a directory's threads. */
export const FolderIcon = lucide(<path d={FOLDER} />);

/** Lucide's `box` outline and its lid, which the project icons draw. */
const BOX_LID = "m3.3 7 8.7 5 8.7-5M12 22V12";

/** A project, wherever one is drawn (its group, its card fact, its row in the folder picker): Lucide's `box`. */
export const ProjectIcon = lucide(
	<path
		d={`M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z${BOX_LID}`}
	/>,
);

/** A git repository's folder: Lucide's `folder-git`, as Amp heads the threads of a directory that is one. */
export const GitFolderIcon = lucide(
	<>
		<circle cx="12" cy="13" r="2" />
		<path d={`${FOLDER}m-6-7h3M7 13h3`} />
	</>,
);

/** No project: the folder dashed, as Amp's. */
export const NoProjectIcon = lucide(<path d={FOLDER} strokeDasharray="3 2.75" />);

/** A remote machine (an SSH host): Lucide's `server`. */
export const ServerIcon = lucide(
	<>
		<rect height="8" rx="2" ry="2" width="20" x="2" y="2" />
		<rect height="8" rx="2" ry="2" width="20" x="2" y="14" />
		<path d="M6 6h.01M6 18h.01" />
	</>,
);

/** A machine of any other kind (a VM, a cloud machine): Lucide's `cloud`. */
export const CloudIcon = lucide(<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />);

/** This device: Lucide's `laptop`. */
export const DeviceIcon = lucide(
	<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2zM20.054 15.987H3.946" />,
);

/** New session in a project: Lucide's `plus`. */
export const PlusIcon = lucide(<path d="M5 12h14M12 5v14" />);

/** A fold: Lucide's `chevron-up`, turned down while folded. */
export const ChevronUpIcon = lucide(<path d="m18 15-6-6-6 6" />);

/** `chevron-down`: a group's fold, turned right while folded. */
export const ChevronDownIcon = lucide(<path d="m6 9 6 6 6-6" />);

/** `chevron-right`: the picker's Effort and Other models, each opening a panel beside it. */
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
export const ClockLineIcon = lucide(CLOCK);

// The Files view's icons: Lucide's, the nearest to Amp's own (whose artwork stays Amp's), drawn as the ones above. Its
// closed folder and its chevron are `FolderIcon` and `ChevronRightIcon`.

/** Lucide's `file` outline, which its file icons draw. */
const FILE =
	"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z";

/** A file in the Files view, whatever its type: Lucide's `file-code`. */
export const FileCodeIcon = lucide(
	<>
		<path d={FILE} />
		<path d="M14 2v5a1 1 0 0 0 1 1h5M10 12.5 8 15l2 2.5m4-5 2 2.5-2 2.5" />
	</>,
);

/** An open folder in the Files view: Lucide's `folder-open`. */
export const FolderOpenIcon = lucide(
	<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />,
);

/** New file: Lucide's `file-plus`. */
export const NewFileIcon = lucide(
	<>
		<path d={FILE} />
		<path d="M14 2v5a1 1 0 0 0 1 1h5M9 15h6M12 18v-6" />
	</>,
);

/** New folder: Lucide's `folder-plus`. */
export const NewFolderIcon = lucide(<path d={`M12 10v6M9 13h6${FOLDER}`} />);

/** Upload file: Lucide's `upload`. */
export const UploadIcon = lucide(<path d="M12 3v12m5-7-5-5-5 5M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />);

/** Show Ignored Files: Lucide's `eye`. */
export const EyeIcon = lucide(
	<>
		<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
		<circle cx="12" cy="12" r="3" />
	</>,
);

/** Hide Ignored Files: Lucide's `eye-off`. */
export const EyeOffIcon = lucide(
	<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49M14.084 14.158a3 3 0 0 1-4.242-4.242M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143M2 2l20 20" />,
);

/** Collapse all: Lucide's `chevrons-down-up`. */
export const ChevronsDownUpIcon = lucide(<path d="m7 20 5-5 5 5M7 4l5 5 5-5" />);

/** A row's menu: Lucide's `ellipsis-vertical`. */
export const EllipsisVerticalIcon = lucide(
	<>
		<circle cx="12" cy="12" r="1" />
		<circle cx="12" cy="5" r="1" />
		<circle cx="12" cy="19" r="1" />
	</>,
);

/** The Files tab: Lucide's `list-tree`, as Amp's tab shows a tree. */
export const FilesTabIcon = lucide(<path d="M8 5h13M13 12h8M13 19h8M3 10a2 2 0 0 0 2 2h3M3 5v12a2 2 0 0 0 2 2h3" />);

/** Lucide's `copy`. */
const COPY = (
	<>
		<rect height="14" rx="2" ry="2" width="14" x="8" y="8" />
		<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
	</>
);

/** Copy path, and Copy ID in the thread tab's ⋯: `copy`. */
export const CopyIcon = lucide(COPY);

/** Copy ID in a row's menu: `copy`, the size of its text. */
export const CopyIdIcon = lucide(COPY, "1em");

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

/** The palette's All filter: Lucide's `grip`, nine dots. */
export const GripIcon = lucide(
	<>
		<circle cx="12" cy="5" r="1" />
		<circle cx="19" cy="5" r="1" />
		<circle cx="5" cy="5" r="1" />
		<circle cx="12" cy="12" r="1" />
		<circle cx="19" cy="12" r="1" />
		<circle cx="5" cy="12" r="1" />
		<circle cx="12" cy="19" r="1" />
		<circle cx="19" cy="19" r="1" />
		<circle cx="5" cy="19" r="1" />
	</>,
);

/** The palette's Commands filter: Lucide's `command`. */
export const CommandIcon = lucide(<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />);

/** The palette's Sessions filter: Lucide's `messages-square`. */
export const MessagesIcon = lucide(
	<>
		<path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
		<path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1" />
	</>,
);

/** The thread tab's Rename: Lucide's `pencil`. */
export const PencilIcon = lucide(
	<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4" />,
);

/** The thread tab's Move to project: Lucide's `folder-input`. */
export const FolderInputIcon = lucide(
	<path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1M2 13h10m-3 3 3-3-3-3" />,
);

/** The thread tab's Change location: Lucide's `map-pin`. */
export const MapPinIcon = lucide(
	<>
		<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
		<circle cx="12" cy="10" r="3" />
	</>,
);

/** The thread tab's Delete: Lucide's `trash-2`. */
export const TrashIcon = lucide(
	<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6" />,
);

/** The thread tab's Wake and Unsettle, back to the list: Lucide's `inbox`. */
export const InboxLineIcon = lucide(
	<path d="M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11" />,
);

/** The thread tab's Pin: Lucide's `pin`. */
export const PinIcon = lucide(
	<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />,
);

/** The thread tab's Unpin: Lucide's `pin-off`. */
export const PinOffIcon = lucide(
	<path d="M12 17v5M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89M2 2l20 20M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11" />,
);

/** An archived thread's Restore: Lucide's `archive-restore`. */
export const ArchiveRestoreIcon = lucide(
	<>
		<rect height="5" rx="1" width="20" x="2" y="3" />
		<path d="M4 8v11a2 2 0 0 0 2 2h2M20 8v11a2 2 0 0 1-2 2h-2m-7-6 3-3 3 3m-3-3v9" />
	</>,
);

// The start screen's machine and folder pickers' icons (`start/`). The Steam Deck and the Raspberry Pi have no Lucide
// icon (Lucide draws no brands): both are this plugin's own, drawn on Lucide's grid in its stroke (a handheld with its
// screen and its two sticks; a raspberry, the fruit, under its leaves), never a maker's logo.

/** A Steam Deck (a machine named with "steam"): a handheld console, this plugin's own on Lucide's grid. */
export const SteamDeckIcon = lucide(
	<>
		<rect height="12" rx="4" width="22" x="1" y="6" />
		<rect height="6" rx="1" width="10" x="7" y="9" />
		<path d="M4 10.5h.01M20 10.5h.01M4 13.5h.01M20 13.5h.01" />
	</>,
);

/** A Raspberry Pi (a machine named with "raspberry"): a raspberry, this plugin's own on Lucide's grid. */
export const RaspberryIcon = lucide(
	<>
		<path d="M12 7c-1-2.3-3.3-3.4-6-3 .7 2.3 3 3.4 6 3zM12 7c1-2.3 3.3-3.4 6-3-.7 2.3-3 3.4-6 3z" />
		<circle cx="9.5" cy="10.5" r="2.5" />
		<circle cx="14.5" cy="10.5" r="2.5" />
		<circle cx="7.5" cy="15" r="2.5" />
		<circle cx="12" cy="15" r="2.5" />
		<circle cx="16.5" cy="15" r="2.5" />
		<circle cx="12" cy="19.5" r="2.5" />
	</>,
);

/** A machine's home folder: Lucide's `house`. */
export const HouseIcon = lucide(
	<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
);

/** Another folder, found on the machine: Lucide's `folder-search`. */
export const FolderSearchIcon = lucide(
	<>
		<path d="M10.7 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v4.1M21 21l-1.9-1.9" />
		<circle cx="17" cy="17" r="3" />
	</>,
);

/** A new project: the project's `box` with a plus, Lucide's `package-plus` without its strap. */
export const NewProjectIcon = lucide(
	<path
		d={`M21 10.535V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.675-.955M16 17h6M19 14v6${BOX_LID}`}
	/>,
);
