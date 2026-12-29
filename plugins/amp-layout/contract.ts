// What the plugin stores and lists. A person files a session with four private marks; each Selection is one slice of
// the sessions below the sidebar's root. The page pools the slices and decides each row's group (`grouping.ts`): a
// server condition can't read the clock, nor the person's open requests. The Files view's git status (`RepoStatus`) is
// served here too, and the person's activity: what the sessions' workers feed the server (`ActivityFeed`) and what a
// page reads of it (`UsageActivity`, `activity/`).
import {
	allOf,
	arr,
	attention,
	bool,
	EpochMs,
	FolderPath,
	int,
	type KindName,
	listOf,
	lit,
	marked,
	method,
	nul,
	num,
	obj,
	oneOf,
	PersonId,
	type SelectionDefinition,
	Server,
	SessionId,
	type Static,
	str,
	TypedPath,
	union,
	WorkspaceId,
	whileFollowed,
} from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { FilesAdmitted, ReadFailure } from "@earendil-works/pi-roam/v1/files";
import { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ampLayoutPlugin } from "./plugin.ts";

/**
 * How the person filed a session: not at all, snoozed, or returned (woken, or restored out of a snooze, so it stands
 * with the rest of the list at the time it came back rather than at its last message). "settled" is a stored value
 * only: the Settled group is gone and no code writes it, but sessions filed so before keep it on Fbraza's Pi. It stays
 * declared so a condition can name it (`SettledSessions`) and the mark's values say what is stored; a stored value is
 * read as it is, its schema checking writes alone (Pi Roam's `world-view`'s `#marksOn`, `my-marks`' `set`).
 */
export const Filed = ampLayoutPlugin.mark("filed", oneOf("", "snoozed", "settled", "returned"), "");

/** When it was filed so: when a snooze began, or when a session came back. */
export const FiledAt = ampLayoutPlugin.mark("filed-at", int<EpochMs>({ min: 0 }), 0 as EpochMs);

/** When a snoozed session wakes; 0: not snoozed. */
export const SnoozedUntil = ampLayoutPlugin.mark("snoozed-until", int<EpochMs>({ min: 0 }), 0 as EpochMs);

/** Whether the session had already failed when it was snoozed: that failure doesn't wake it. */
export const FailedBefore = ampLayoutPlugin.mark("failed-before", bool(), false);

/**
 * The coding app's own pin, so a session pinned here is pinned in the project tree too. Named, not imported: Pi Roam
 * keeps the declaration private.
 */
export const Pinned = { name: "pi.coding.pinned" } as const;

const SESSIONS = { kinds: [SessionWorkspace], depth: "below" } as const satisfies Partial<SelectionDefinition>;
const NEWEST = [{ by: "touchedAt", dir: "desc" }] as const;

/** Never filed, not pinned, not at work: most of the list's rest (`grouping.ts`). */
export const UnfiledSessions = ampLayoutPlugin.selection("unfiled", {
	...SESSIONS,
	where: allOf(marked(Filed, ""), marked(Pinned, false), attention("none", "failed", "needs-you")),
	sort: [...NEWEST],
});

/** Woken or restored out of a snooze, the latest return first. */
export const ReturnedSessions = ampLayoutPlugin.selection("returned", {
	...SESSIONS,
	where: marked(Filed, "returned"),
	sort: [{ by: "mark", mark: FiledAt.name, dir: "desc" }],
});

export const PinnedSessions = ampLayoutPlugin.selection("pinned", {
	...SESSIONS,
	where: marked(Pinned, true),
	sort: [...NEWEST],
});

export const WorkingSessions = ampLayoutPlugin.selection("working", {
	...SESSIONS,
	where: attention("working"),
	sort: [...NEWEST],
});

/** Snoozed, the next to wake first. */
export const SnoozedSessions = ampLayoutPlugin.selection("snoozed", {
	...SESSIONS,
	where: marked(Filed, "snoozed"),
	sort: [{ by: "mark", mark: SnoozedUntil.name, dir: "asc" }],
});

/**
 * Filed as settled before the Settled group went (a stored value, see `Filed`): listed as never filed ones are, the
 * newest first, as `UnfiledSessions`, which `marked(Filed, "")` keeps them out of (a Selection's conditions are one level
 * deep, so no `Filed` of either value fits beside its others). Nothing else reads the value.
 */
export const SettledSessions = ampLayoutPlugin.selection("settled", {
	...SESSIONS,
	where: marked(Filed, "settled"),
	sort: [...NEWEST],
});

/** Every session, the last made first: whose project "+ New" starts in (`last-project.ts`). */
export const MadeSessions = ampLayoutPlugin.selection("made", {
	...SESSIONS,
	sort: [{ by: "madeAt", dir: "desc" }],
});

/**
 * Kurowire's grid, by its kind's name: selecting it takes none of Kurowire's code, and where Kurowire isn't installed
 * the list is empty. Its agents are read through Kurowire's own contract (`grids/grids.tsx`).
 */
export const GRID_KIND = "pasevin.kurowire.grid" as KindName;

/** Every grid below the sidebar's root, by name. */
export const Grids = ampLayoutPlugin.selection("grids", {
	kinds: [{ name: GRID_KIND }],
	depth: "below",
	sort: [{ by: "name", dir: "asc" }],
});

export const MARKS = [Filed, FiledAt, SnoozedUntil, FailedBefore] as const;
export const SELECTIONS = [
	UnfiledSessions,
	ReturnedSessions,
	PinnedSessions,
	WorkingSessions,
	SnoozedSessions,
	SettledSessions,
	MadeSessions,
	Grids,
] as const;

export const PullState = oneOf("open", "draft", "merged", "closed");
export type PullState = Static<typeof PullState>;

/** A pull request of a session's as GitHub last told it; `syncedAt` 0 and no title: not asked yet. */
export const Pull = obj({
	url: str(),
	repo: str(),
	number: int({ min: 1 }),
	title: str(),
	state: PullState,
	syncedAt: EpochMs,
});
export type Pull = Static<typeof Pull>;

/**
 * A session's pull requests, for whoever is present in it: its worker adds them (on one of the session's machines), a
 * page showing them keeps them fresh where the machine rule lets its person run `gh`.
 */
export const SessionPulls = ampLayoutPlugin.remote("pulls", {
	version: 2,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { pulls: listOf(Pull) },
	methods: {
		/**
		 * The session's agents, on `machine`, worked on `urls`; `changed`: what is stored may be out of date. Refused for a
		 * machine the session doesn't work on (none of its folders, its subagents' included, are on it).
		 */
		found: method(obj({ urls: arr(str({ max: 300 }), { max: 50 }), machine: MachineId, changed: bool() })),
		/**
		 * Reads the pull requests that are due (`dueAt`) from GitHub again, on the machines the caller may use;
		 * `refused`: some are on a machine they may not, left due for someone who may (asking again changes nothing).
		 */
		refresh: method(obj({}), obj({ refused: bool() })),
	},
});

/** When a wait of a session's agent was over. */
export const WaitEnded = obj({ at: EpochMs });

/** A session's last finished wait (none: no row), for whoever is present in it: its worker tells, the page reads. */
export const SessionWaits = ampLayoutPlugin.remote("waits", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { ended: listOf(WaitEnded) },
	methods: {
		/** One is over now. */
		over: method(obj({})),
	},
});

/**
 * What git says of an entry of a repository (`git status`'s letters, as Amp's diff names them), plus `untracked` and
 * `ignored`. The Files view draws four of them as Amp does (`files/row-status.ts`).
 */
export const GitChange = oneOf(
	"added",
	"modified",
	"deleted",
	"renamed",
	"copied",
	"type_changed",
	"unmerged",
	"untracked",
	"ignored",
);
export type GitChange = Static<typeof GitChange>;

/**
 * One entry git reports: its path relative to the repository's root, `/`-separated on every system (git's form), a
 * folder's ending in `/` (an untracked or ignored folder reported whole, never its files), what changed, and whether
 * the change is staged.
 */
export const GitEntry = obj({ path: str(), change: GitChange, staged: bool() });
export type GitEntry = Static<typeof GitEntry>;

/**
 * A folder's repository as `RepoStatus` follows it: found (its root placed, its entries, the untracked or ignored
 * folders that are repositories of their own (`nested`, relative, no trailing `/`), `cut` when the output bound
 * stopped git before its end), in none, or why the read failed (Files' `ReadFailure`, with Pi's words where it has
 * them).
 */
export const RepoRead = union([
	obj({
		kind: lit("repository"),
		root: FolderPath,
		entries: arr(GitEntry),
		nested: arr(str()),
		cut: bool(),
	}),
	obj({ kind: lit("none") }),
	ReadFailure,
]);
export type RepoRead = Static<typeof RepoRead>;

/**
 * The git repository holding folder `folder` of machine `machine`, as a person reaches it from `workspace`
 * (`files/repo-status.ts`): admitted as Files is (Use or Read on the machine there, live), for Read only a folder and
 * a repository root inside the workspace's folders. Its status is read while followed, again at `refresh` and when the
 * repository changes on disk.
 */
export const RepoStatus = ampLayoutPlugin.remote("repo-status", {
	version: 1,
	params: { workspace: WorkspaceId, machine: MachineId, folder: TypedPath },
	hostAddress: () => Server(),
	admission: FilesAdmitted,
	state: { status: whileFollowed(RepoRead) },
	methods: {
		/** Reads the repository again (a Retry, a folder made a repository). */
		refresh: method(obj({})),
	},
});

/**
 * One answer's usage as a worker reads it off its entry (`activity/usage-rows.ts`): when it was answered, by which
 * provider (pi-ai's id, as the answer names it: `anthropic`, `radius`; a tool's own usage `tools`) and model (a tool's:
 * its name), its tokens by kind and its cost in dollars.
 */
export const UsageRow = obj({
	at: EpochMs,
	provider: str({ max: 200 }),
	model: str({ max: 200 }),
	input: num({ min: 0 }),
	output: num({ min: 0 }),
	cacheRead: num({ min: 0 }),
	cacheWrite: num({ min: 0 }),
	cost: num({ min: 0 }),
});
export type UsageRow = Static<typeof UsageRow>;

/** The most rows one batch of the feed carries. */
export const FEED_ROWS = 200;

/** Where a conversation's feed is: the last entry read (0: none yet), or `null` for a session removed for good. */
export const Bookmark = union([int({ min: 0 }), nul()]);

/**
 * A batch of a conversation's usage: the entries after `after` through `through` were read, and these are their rows.
 * The session comes from the worker's identity, never from the batch.
 */
export const FeedBatch = obj({
	conversation: ConversationKey,
	after: int({ min: 0 }),
	through: int({ min: 0 }),
	rows: arr(UsageRow, { max: FEED_ROWS }),
});
export type FeedBatch = Static<typeof FeedBatch>;

/**
 * A session's worker's write-only way into the activity index (`activity/index-server.ts`): where each conversation's
 * feed is, a batch read since (acknowledged with the new bookmark; another one, the batch was refused: the worker asks
 * again), and that every conversation is read through (`caughtUp`), which the history's gathering waits for.
 */
export const ActivityFeed = ampLayoutPlugin.remote("activity-feed", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: SessionId }),
	methods: {
		bookmark: method(obj({ conversation: ConversationKey }), Bookmark),
		add: method(FeedBatch, Bookmark),
		caughtUp: method(obj({})),
	},
});

/** Usage summed: tokens of every kind, and dollars. */
export const Spent = obj({ tokens: num({ min: 0 }), cost: num({ min: 0 }) });
export type Spent = Static<typeof Spent>;

/** One hour of a session's activity (`hour`: its start), its subagents' with its own. */
export const ActivityHour = obj({ hour: EpochMs, tokens: num({ min: 0 }), cost: num({ min: 0 }) });
export type ActivityHour = Static<typeof ActivityHour>;

/** A session the person may read, its name now, and its hours of activity in the window, oldest first. */
export const ActivitySession = obj({ session: SessionId, name: str(), hours: arr(ActivityHour) });
export type ActivitySession = Static<typeof ActivitySession>;

/** A model's usage in the window, over the sessions the person may read: its provider, its id, what it spent. */
export const ModelSpent = obj({
	provider: str(),
	model: str(),
	tokens: num({ min: 0 }),
	cost: num({ min: 0 }),
});
export type ModelSpent = Static<typeof ModelSpent>;

/** The person's activity since a time: their sessions' hours, and every model's usage. */
export const ActivityRead = obj({ sessions: arr(ActivitySession), models: arr(ModelSpent) });
export type ActivityRead = Static<typeof ActivityRead>;

/** The history's gathering under way: how many of the recent sessions are read through, of how many. */
export const Gathering = obj({ done: int({ min: 0 }), total: int({ min: 0 }) });
export type Gathering = Static<typeof Gathering>;

/**
 * The person's activity (the icon strip's Activity page): `read` answers the usage of the sessions they may read now, from
 * `since` on; `gathering`, while the server still reads older sessions' history (`null`: done).
 */
export const UsageActivity = ampLayoutPlugin.remote("activity", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { gathering: union([Gathering, nul()]) },
	methods: { read: method(obj({ since: EpochMs }), ActivityRead) },
});
