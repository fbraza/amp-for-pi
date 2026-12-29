// Which group a session is in: snoozed (drawn in its own group by where it works, marked with its wake time), pinned,
// working, else the rest (`"rest"`: the list's main body; Pi's Inbox is the requests'). Settled is gone: a session
// settled before stands with the rest again, and Archive puts one away.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { FailedBefore, Filed, FiledAt, Pinned, SnoozedUntil } from "../contract.ts";

export type Group = "pinned" | "rest" | "working" | "snoozed";

/** What a row's group is read from; a `SelectionRow` and a present `RailRow` both are one. */
export type SessionFacts = Pick<SelectionRow, "touchedAt" | "attention" | "marks">;

/** The sessions waiting on the person, each with its newest open request's time. */
export type Waiting = ReadonlyMap<WorkspaceId, number>;

/** How the person filed a session. A row holds only stored marks: a missing one is at its fallback. */
export function filingOf({ marks }: Pick<SessionFacts, "marks">) {
	const number = (name: string) => {
		const value = marks[name];
		return typeof value === "number" ? value : 0;
	};
	return {
		filed: marks[Filed.name] ?? "",
		at: number(FiledAt.name),
		until: number(SnoozedUntil.name),
		failedBefore: marks[FailedBefore.name] === true,
		pinned: marks[Pinned.name] === true,
	};
}

/**
 * Whether a snoozed session needs the person before its time: it asked something, or failed, since it was snoozed. An
 * answer alone never wakes it, and what was already open then was put off with it.
 */
function raisedHand(facts: SessionFacts, requestAt: number | undefined): boolean {
	const { at, failedBefore } = filingOf(facts);
	if (requestAt !== undefined && requestAt > at) return true;
	return facts.attention === "failed" && (!failedBefore || facts.touchedAt > at);
}

export function groupOf(facts: SessionFacts, requestAt: number | undefined, now: number): Group {
	const { filed, until, pinned } = filingOf(facts);
	if (filed === "snoozed" && until > now && !raisedHand(facts, requestAt)) return "snoozed";
	if (pinned) return "pinned";
	return facts.attention === "working" && requestAt === undefined ? "working" : "rest";
}

/**
 * When a snoozed session came back, for one whose snooze is over but still stored; `undefined`: nothing to store.
 * `until` 0 is a snooze another page is still writing.
 */
export function returnedAt(facts: SessionFacts, requestAt: number | undefined, now: number): number | undefined {
	const { filed, until } = filingOf(facts);
	if (filed !== "snoozed" || until === 0 || groupOf(facts, requestAt, now) === "snoozed") return undefined;
	return Math.min(now, until);
}

/**
 * When a snoozed session came back as a wait of its agent was over (`ended`: when its last one was); `undefined`: it
 * stays, as that was before the snooze or one is still being written (see `returnedAt`).
 */
export function wokenAt(facts: SessionFacts, ended: number | undefined): number | undefined {
	const { filed, at, until } = filingOf(facts);
	return ended !== undefined && filed === "snoozed" && until !== 0 && ended > at ? ended : undefined;
}

/** When the next snooze of `rows` ends after `now`. */
export function nextWake(rows: readonly SessionFacts[], now: number): number | undefined {
	const times = rows.map((row) => filingOf(row).until).filter((until) => until > now);
	return times.length === 0 ? undefined : Math.min(...times);
}

/** `rows` (a session may be in several lists) by group, each in its group's order. */
export function grouped<R extends SessionFacts & { readonly row: WorkspaceId }>(
	rows: Iterable<R>,
	waiting: Waiting,
	now: number,
): Readonly<Record<Group, readonly R[]>> {
	const groups: Record<Group, R[]> = { pinned: [], rest: [], working: [], snoozed: [] };
	const seen = new Set<WorkspaceId>();
	for (const row of rows) {
		if (seen.has(row.row)) continue;
		seen.add(row.row);
		groups[groupOf(row, waiting.get(row.row), now)].push(row);
	}
	const newest = (time: (row: R) => number) => (a: R, b: R) => time(b) - time(a);
	groups.pinned.sort(newest((row) => row.touchedAt));
	groups.working.sort(newest((row) => row.touchedAt));
	groups.rest.sort(newest(restTime));
	groups.snoozed.sort(newest(restTime));
	return groups;
}

/**
 * A returned or just woken session stands where it came back, any other (one still snoozed too) at its newest message.
 */
export function restTime(facts: SessionFacts): number {
	const { filed, at, until } = filingOf(facts);
	if (filed === "returned") return Math.max(at, facts.touchedAt);
	return filed === "snoozed" && until <= Date.now() ? Math.max(until, facts.touchedAt) : facts.touchedAt;
}
