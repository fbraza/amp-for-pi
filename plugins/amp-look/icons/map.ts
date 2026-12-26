// Which Lucide icon stands for each of Pi Roam's. Pi Roam's are Material Symbols, as `@earendil-works/elanor-icons-react`
// names its modules; Lucide's names are `lucide-static`'s. After a change here, `npm run icons`.

export type Drawing = {
	/** Lucide's name (`lucide-static/icons/<lucide>.svg`). */
	readonly lucide: string;
	/** Draw it smaller in its box: this much room added round its 24 units, the lines kept as wide. */
	readonly inset?: number;
	/** Only its first this many shapes. */
	readonly only?: number;
	/** Move it down by this much of its 24 units (negative: up). */
	readonly down?: number;
};

export const ELANOR_ICONS: Readonly<Record<string, string | Drawing>> = {
	add: "plus",
	apps: "grip",
	archive: "archive",
	"arrow-back": "arrow-left",
	"arrow-downward": "arrow-down",
	"arrow-upward": "arrow-up",
	"auto-awesome": "sparkles",
	bolt: "zap",
	"broken-image": "image-off",
	build: "wrench",
	"calendar-month": "calendar-days",
	"call-split": "split",
	"chat-bubble": "message-square",
	check: "check",
	"chevron-left": "chevron-left",
	"chevron-right": "chevron-right",
	close: "x",
	"close-small": { lucide: "x", inset: 4 },
	cloud: "cloud",
	"cloud-off": "cloud-off",
	"cloud-sync": "cloud-sync",
	code: "code",
	compress: "fold-vertical",
	computer: "laptop",
	"content-copy": "copy",
	"data-object": "braces",
	delete: "trash-2",
	description: "file-text",
	"dock-to-left": "panel-right",
	"dock-to-right": "panel-left",
	download: "download",
	draft: "file",
	draw: "pencil-line",
	edit: "pencil",
	"edit-square": "square-pen",
	error: "circle-alert",
	"expand-less": "chevron-up",
	"expand-more": "chevron-down",
	"filter-list": "list-filter",
	"fit-screen": "scan",
	folder: "folder",
	"folder-open": "folder-open",
	forum: "messages-square",
	group: "users",
	history: "history",
	home: "house",
	"how-to-vote": "vote",
	image: "image",
	inbox: "inbox",
	info: "info",
	"ink-eraser": "eraser",
	keep: "pin",
	"keep-off": "pin-off",
	key: "key-round",
	keyboard: "keyboard",
	"keyboard-arrow-down": "chevron-down",
	"keyboard-arrow-left": "chevron-left",
	"keyboard-arrow-right": "chevron-right",
	"keyboard-arrow-up": "chevron-up",
	"keyboard-command-key": "command",
	lan: "network",
	layers: "layers",
	link: "link",
	lock: "lock",
	logout: "log-out",
	memory: "cpu",
	menu: "menu",
	"menu-book": "book-open",
	monitoring: "chart-line",
	"more-horiz": "ellipsis",
	"move-up": "arrow-up-from-line",
	neurology: "brain",
	"open-in-full": "maximize-2",
	"open-in-new": "external-link",
	person: "user",
	"person-add": "user-plus",
	"person-remove": "user-minus",
	"plug-connect": "plug",
	policy: "shield-check",
	public: "globe",
	"published-with-changes": "refresh-ccw-dot",
	redo: "redo-2",
	refresh: "rotate-cw",
	reply: "reply",
	"restart-alt": "rotate-ccw",
	search: "search",
	settings: "settings",
	"settings-ethernet": "chevrons-left-right-ellipsis",
	shapes: "shapes",
	"smart-toy": "bot",
	steps: "footprints",
	stop: { lucide: "square", inset: 4 },
	"stop-circle": "circle-stop",
	"subdirectory-arrow-right": "corner-down-right",
	"task-alt": "circle-check-big",
	terminal: "square-terminal",
	title: "type",
	unarchive: "archive-restore",
	undo: "undo-2",
	"upload-file": "file-up",
	"view-agenda": "rows-2",
	"view-column-2": "columns-2",
	visibility: "eye",
	"visibility-off": "eye-off",
	warning: "triangle-alert",
	"zoom-in": "zoom-in",
	"zoom-out": "zoom-out",
};

/** A drawing of Pi Roam's own, outside Elanor's set: where its path is written, and what finds it there. */
export type OwnDrawing = Drawing & {
	readonly name: string;
	/** The file, within Pi Roam's `plugins/`. */
	readonly file: string;
	/** Its first group is the path. */
	readonly path: RegExp;
};

export const PI_ROAM_ICONS: readonly OwnDrawing[] = [
	{ name: "share", file: "coding/share-glyph.tsx", path: /const BODY = "([^"]+)"/, lucide: "user-round-plus" },
	{
		name: "rail: no things",
		file: "coding/rail-things-icons.tsx",
		path: /none: layers\(\s*"([^"]+)"/,
		lucide: "layers",
		only: 1,
		down: 5,
	},
	{
		name: "rail: content",
		file: "coding/rail-things-icons.tsx",
		path: /content: layers\(\s*"([^"]+)"/,
		lucide: "layers-2",
	},
	{
		name: "rail: all things",
		file: "coding/rail-things-icons.tsx",
		path: /all: layers\(\s*"([^"]+)"/,
		lucide: "layers",
	},
];
