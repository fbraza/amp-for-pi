// `RepoStatus`' follower (`files/repo-follow.ts`) with reads and a machine's watch of the test's own, on a quick clock:
// a read is sent only when it says something new or a change was seen on disk; a change below a quiet path reads
// nothing; a long burst of changes is read before it ends; without a watch (none made, a failed one, a failed read) the status is polled, a folder in no repository is
// not, a refresh then sent whatever it says; a watch that failed is tried again later and later, from the first once
// one is made, one that failed while it ran after the longest wait; one too big to watch is never tried again; a watch
// made reads once more, for what changed before it.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { FileError } from "@earendil-works/pi-roam/v1/server";
import type { RepoRead } from "../contract.ts";
import { type Follower, type FollowTiming, follow, type Read, type WatchPlan } from "../files/repo-follow.ts";

const TIMING: FollowTiming = { settleMs: 5, settleMaxMs: 20, pollMs: 25, watchRetryMs: 40, watchRetryMaxMs: 80 };

/** The machine's watch as the test sets it: each call's outcome, and the change handler of the one made last. */
class FakeWatch {
	made = 0;
	stopped = 0;
	/** What the next calls answer: a watch, or a failure of that code. */
	answers: ("made" | "unknown" | "invalid")[] = [];
	/** Runs as a watch is being made. */
	whileMade: () => void = () => {};
	onChange: ((change: Parameters<Parameters<WatchPlan["env"]["watch"]>[1]>[0]) => void) | undefined;
	readonly env: WatchPlan["env"] = {
		watch: async (_targets, onChange) => {
			const answer = this.answers.shift() ?? "made";
			if (answer !== "made") return { ok: false, error: new FileError(answer, `watch: ${answer}`) };
			this.whileMade();
			this.made++;
			this.onChange = onChange;
			return { ok: true, value: { mode: "native", stop: async () => void this.stopped++ } };
		},
	};
}

const REPOSITORY: RepoRead = {
	kind: "repository",
	root: "/r" as never,
	entries: [],
	nested: [],
	cut: false,
};

/** Reads as the test says, counted: what the next read says (`same` its JSON) and whether it names `fake` to watch. */
function source(fake: FakeWatch, read: () => RepoRead) {
	const counted = { reads: 0 };
	const plan = (): WatchPlan => ({ env: fake.env, targets: [{ path: "/r" }], quiet: ["/r/build"], key: "plan" });
	return {
		counted,
		source: {
			folders: undefined,
			read: async (): Promise<Read> => {
				counted.reads++;
				const now = read();
				return { read: now, same: JSON.stringify(now), watch: now.kind === "repository" ? plan() : undefined };
			},
		},
	};
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let follower: Follower | undefined;
afterEach(() => {
	follower?.stop();
	follower = undefined;
});

describe("follow", () => {
	it("sends a read only when it says something new or a change was seen", async () => {
		const fake = new FakeWatch();
		let now = REPOSITORY;
		const { source: from, counted } = source(fake, () => now);
		const sent: RepoRead[] = [];
		follower = await follow(from, context, (read) => sent.push(read), TIMING);
		assert.equal(fake.made, 1);
		await pause(30);
		assert.equal(counted.reads, 2, "read again once the watch is made");
		follower.readNow();
		await pause(10);
		assert.equal(counted.reads, 3);
		assert.equal(sent.length, 0, "a refresh finding nothing new sends nothing");
		fake.onChange?.({ kind: "paths", paths: ["/r/src/a.ts"] });
		await pause(30);
		assert.equal(sent.length, 1, "a change seen on disk sends, the status the same or not");
		now = { ...REPOSITORY, entries: [{ path: "a.ts", change: "modified", staged: false }] };
		follower.readNow();
		await pause(10);
		assert.equal(sent.length, 2, "something new sends");
		const reads = counted.reads;
		fake.onChange?.({ kind: "paths", paths: ["/r/build", "/r/build/out/x.js"] });
		await pause(30);
		assert.equal(counted.reads, reads, "a change below a quiet path reads nothing");
		assert.equal(fake.made, 1, "one watch while the plan is the same");
	});

	it("reads again during a long burst of changes, never later than the burst's wait allows", async () => {
		const fake = new FakeWatch();
		const { source: from } = source(fake, () => REPOSITORY);
		const sent: RepoRead[] = [];
		follower = await follow(from, context, (read) => sent.push(read), TIMING);
		await pause(30);
		assert.equal(sent.length, 0, "the read for the watch made says nothing new");
		// A change every 2 ms for 80 ms at least: a trailing wait of 5 ms alone would read only after the last.
		for (let at = 0; at < 40; at++) {
			fake.onChange?.({ kind: "paths", paths: ["/r/src/a.ts"] });
			await pause(2);
		}
		assert.ok(sent.length >= 1, "read, and sent, while the burst went on");
	});

	it("reads again once a watch is made: a change between the read and the watch is seen by neither", async () => {
		const fake = new FakeWatch();
		const changed: RepoRead = { ...REPOSITORY, entries: [{ path: "a.ts", change: "modified", staged: false }] };
		let now = REPOSITORY;
		const { source: from, counted } = source(fake, () => now);
		fake.whileMade = () => {
			now = changed;
		};
		const sent: RepoRead[] = [];
		follower = await follow(from, context, (read) => sent.push(read), TIMING);
		assert.deepEqual(follower.first, REPOSITORY);
		await pause(30);
		assert.deepEqual(sent, [changed]);
		assert.equal(counted.reads, 2, "once for a watch made");
		assert.equal(fake.made, 1);
	});

	it("polls while no watch can be made, sending only a refresh asked, tries again later and later, and stops polling once one is made", async () => {
		const fake = new FakeWatch();
		fake.answers = ["unknown", "unknown", "made"];
		const { source: from, counted } = source(fake, () => REPOSITORY);
		const sent: RepoRead[] = [];
		follower = await follow(from, context, (read) => sent.push(read), TIMING);
		assert.equal(fake.made, 0);
		await pause(30);
		assert.ok(counted.reads >= 2, "polled");
		assert.equal(sent.length, 0, "a poll finding nothing new sends nothing");
		follower.readNow();
		await pause(10);
		assert.equal(sent.length, 1, "no change can be seen: the refresh sends, the page lists its folders again");
		await pause(180);
		assert.equal(fake.made, 1, "made at the third try");
		assert.equal(fake.answers.length, 0);
		const reads = counted.reads;
		await pause(60);
		assert.equal(counted.reads, reads, "no poll while watched");
	});

	it("reads on a watch that fails while it ran and polls: one too big is never tried again, another after the longest wait", async () => {
		const fake = new FakeWatch();
		const { source: from, counted } = source(fake, () => REPOSITORY);
		follower = await follow(from, context, () => {}, TIMING);
		assert.equal(fake.made, 1);
		fake.onChange?.({ kind: "failed", error: new FileError("invalid", "Watched paths exceed 10000 directories") });
		await pause(200);
		assert.equal(fake.made, 1, "never tried again");
		assert.ok(counted.reads >= 5, `polled: ${counted.reads} reads`);
		follower.stop();
		// Failed otherwise than too big (a running watcher says `invalid` for most): tried again.
		const other = new FakeWatch();
		follower = await follow(source(other, () => REPOSITORY).source, context, () => {}, TIMING);
		other.onChange?.({ kind: "failed", error: new FileError("invalid", "watch: the connection ended") });
		await pause(50);
		assert.equal(other.made, 1, "not before the longest wait");
		await pause(120);
		assert.equal(other.made, 2, "tried again, and made");
	});

	it("polls a read that failed, never a folder in no repository", async () => {
		const fake = new FakeWatch();
		let now: RepoRead = { kind: "failed", details: "git is not installed on this machine" };
		const { source: from, counted } = source(fake, () => now);
		follower = await follow(from, context, () => {}, TIMING);
		await pause(70);
		assert.ok(counted.reads >= 3, `polled: ${counted.reads} reads`);
		now = { kind: "none" };
		await pause(40);
		const reads = counted.reads;
		await pause(70);
		assert.equal(counted.reads, reads, "none: a refresh reads it again, not the clock");
	});
});
