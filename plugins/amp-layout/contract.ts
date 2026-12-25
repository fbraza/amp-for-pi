// What the plugin stores and lists. A person files a session with four private marks; each Selection is one slice of
// the sessions below the rail's root. The page pools the slices and decides each row's group (`grouping.ts`): a server
// condition can't read the clock, nor the person's open requests. The Files view's git status (`RepoStatus`) is
// served here too.
import {
	allOf,
	arr,
	attention,
	bool,
	EpochMs,
	FolderPath,
	int,
	listOf,
	lit,
	marked,
	method,
	obj,
	oneOf,
	type SelectionDefinition,
	Server,
	SessionId,
	type Static,
	str,
	TypedPath,
	union,
	unread,
	WorkspaceId,
	whileFollowed,
} from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { FilesAdmitted, ReadFailure } from "@earendil-works/pi-roam/v1/files";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { threadsPlugin } from "./plugin.ts";

/**
 * How the person filed a session: not at all, snoozed, settled, or returned (woken or taken out of Settled, so it
 * stands in the Inbox at the time it came back rather than at its last message).
 */
export const Filed = threadsPlugin.mark("filed", oneOf("", "snoozed", "settled", "returned"), "");

/** When it was filed so; a settled session with a newer message is back in play. */
export const FiledAt = threadsPlugin.mark("filed-at", int<EpochMs>({ min: 0 }), 0 as EpochMs);

/** When a snoozed session wakes; 0: not snoozed. */
export const SnoozedUntil = threadsPlugin.mark("snoozed-until", int<EpochMs>({ min: 0 }), 0 as EpochMs);

/** Whether the session had already failed when it was snoozed: that failure doesn't wake it. */
export const FailedBefore = threadsPlugin.mark("failed-before", bool(), false);

/**
 * The coding app's own pin, so a session pinned here is pinned in the project tree too. Named, not imported: Pi Roam
 * keeps the declaration private.
 */
export const Pinned = { name: "pi.coding.pinned" } as const;

const SESSIONS = { kinds: [SessionWorkspace], depth: "below" } as const satisfies Partial<SelectionDefinition>;
const NEWEST = [{ by: "touchedAt", dir: "desc" }] as const;

/** Never filed, not pinned, not at work: most of the Inbox. */
export const UnfiledSessions = threadsPlugin.selection("unfiled", {
	...SESSIONS,
	where: allOf(marked(Filed, ""), marked(Pinned, false), attention("none", "failed", "needs-you")),
	sort: [...NEWEST],
});

/** Woken or unsettled, the latest return first. */
export const ReturnedSessions = threadsPlugin.selection("returned", {
	...SESSIONS,
	where: marked(Filed, "returned"),
	sort: [{ by: "mark", mark: FiledAt.name, dir: "desc" }],
});

/** Settled, then spoken in again. */
export const RevivedSessions = threadsPlugin.selection("revived", {
	...SESSIONS,
	where: allOf(marked(Filed, "settled"), unread(FiledAt, "touchedAt")),
	sort: [...NEWEST],
});

export const PinnedSessions = threadsPlugin.selection("pinned", {
	...SESSIONS,
	where: marked(Pinned, true),
	sort: [...NEWEST],
});

export const WorkingSessions = threadsPlugin.selection("working", {
	...SESSIONS,
	where: attention("working"),
	sort: [...NEWEST],
});

/** Snoozed, the next to wake first. */
export const SnoozedSessions = threadsPlugin.selection("snoozed", {
	...SESSIONS,
	where: marked(Filed, "snoozed"),
	sort: [{ by: "mark", mark: SnoozedUntil.name, dir: "asc" }],
});

/** Settled, the latest first. */
export const SettledSessions = threadsPlugin.selection("settled", {
	...SESSIONS,
	where: marked(Filed, "settled"),
	sort: [{ by: "mark", mark: FiledAt.name, dir: "desc" }],
});

/** Every session, the last made first: whose project "+ New" starts in (`last-project.ts`). */
export const MadeSessions = threadsPlugin.selection("made", {
	...SESSIONS,
	sort: [{ by: "madeAt", dir: "desc" }],
});

export const MARKS = [Filed, FiledAt, SnoozedUntil, FailedBefore] as const;
export const SELECTIONS = [
	UnfiledSessions,
	ReturnedSessions,
	RevivedSessions,
	PinnedSessions,
	WorkingSessions,
	SnoozedSessions,
	SettledSessions,
	MadeSessions,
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
export const SessionPulls = threadsPlugin.remote("pulls", {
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
export const SessionWaits = threadsPlugin.remote("waits", {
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
 * a repository root inside the place's folders. Its status is read while followed, again at `refresh` and when the
 * repository changes on disk.
 */
export const RepoStatus = threadsPlugin.remote("repo-status", {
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
