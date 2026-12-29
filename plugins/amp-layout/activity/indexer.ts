// The activity index's feed on a session's worker, as Pi's search indexer feeds its index: while the session's harness
// is open, each conversation's entries after its bookmark (the server's, `ActivityFeed`) are read a page at a time and
// sent as usage rows (`usage-rows.ts`). Committed entries wake it, a new conversation reads them all again; the
// bookmarks, not the wakes, say what is left. Every conversation counts (the main one, subagents, a task's own), a
// fork's inherited entries once (its parent's). Once a pass read every conversation through, it tells the server
// (`caughtUp`), which the history's gathering waits for (`gathering-server.ts`). It changes nothing the agents see, and
// its failures never fail the session's work: a wake tries again a second later, then waits for the next commit.
import { setTimeout as delay } from "node:timers/promises";
import {
	awaitWithContext,
	type Context,
	contribute,
	type FacetHost,
	isChordError,
	type PiRoamPrincipal,
	type Reference,
	type RegistryValue,
	reportError,
	withCancel,
} from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import {
	type ConversationId,
	type ConversationRecord,
	type Cursor,
	type EntryId,
	type Harness,
	WorkerBusy,
	WorkerRuntime,
} from "@earendil-works/pi-roam/v1/worker";
import { type OpenHarness, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { ActivityFeed, FEED_ROWS } from "../contract.ts";
import { ampLayoutPlugin } from "../plugin.ts";
import { usageRows } from "./usage-rows.ts";

/** Contributes the feed to a session's worker (`worker.ts`). */
export function feedActivity(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, ampLayoutPlugin.id("activity"), (self) => {
		const runtime = self.registry(WorkerRuntime);
		const harness = self.registry(SessionHarness);
		const busy = self.writable(0);
		self.contribute(WorkerBusy, busy);
		self.onLive(async (ctx) => {
			// The session's work doesn't wait for the index: a feed missing a while only delays it.
			const feed = runtime.value.host.hold(ActivityFeed, {}, ctx);
			try {
				await follow(feed, harness, (count) => busy.set(count), ctx);
			} finally {
				feed.release();
			}
		});
	});
}

/** A pass cut short: the transcript or the feed changed under it. */
const INTERRUPTED = new Error("amp layout: the transcript or the feed changed during a pass");

async function follow(
	feed: Reference<typeof ActivityFeed>,
	harness: RegistryValue<OpenHarness | undefined>,
	busy: (count: number) => void,
	context: Context,
): Promise<void> {
	const feeder = new Feeder(feed, busy);
	const stops: (() => Promise<unknown>)[] = [];
	try {
		const opened = await harness.watch(context);
		stops.push(() => opened.stop());
		opened.start(async () => feeder.attach(harness.value));
		feeder.attach(harness.value);
		const connected = await feed.state.watch(context);
		stops.push(() => connected.stop());
		connected.start(async (call) => {
			if (call.kind !== "value") return;
			feeder.interrupt();
			if (call.value.kind === "live") feeder.rediscover();
		});
		await feeder.run(harness, context);
	} catch (error) {
		if (!context.abortSignal?.aborted) throw error;
	} finally {
		feeder.close();
		await Promise.all(stops.map((stop) => stop()));
	}
}

type Wake = "change" | "retry";

/** The feed's state: what changed since the last pass, and the pass under way. */
class Feeder {
	readonly #feed: Reference<typeof ActivityFeed>;
	readonly #busy: (count: number) => void;
	#wake = Promise.withResolvers<Wake>();
	/** Every conversation is to be read: none read yet, a new one, the feed back. */
	#discover = false;
	#dirty = new Set<ConversationId>();
	#known = new Map<ConversationId, ConversationRecord>();
	/** Whether the server was told this worker is caught up since the last full pass began. */
	#told = false;
	#observation: { detach(): void } | undefined;
	#pass: ReturnType<typeof withCancel> | undefined;

	constructor(feed: Reference<typeof ActivityFeed>, busy: (count: number) => void) {
		this.#feed = feed;
		this.#busy = busy;
	}

	attach(harness: OpenHarness | undefined): void {
		this.interrupt();
		this.#observation?.detach();
		this.#dirty.clear();
		this.#known.clear();
		this.#observation = harness?.durable.observeCommits({
			advance: ({ changes }) => {
				for (const change of changes) {
					if (change.type === "conversation") this.rediscover();
					if (change.type === "entry") {
						this.#dirty.add(change.value.conversationId);
						this.#wake.resolve("change");
					}
				}
			},
			end: () => this.interrupt(),
		});
		this.rediscover();
	}

	rediscover(): void {
		this.#discover = true;
		this.#told = false;
		this.#wake.resolve("change");
	}

	interrupt(): void {
		this.#pass?.cancel(INTERRUPTED);
	}

	close(): void {
		this.#observation?.detach();
	}

	async run(harness: RegistryValue<OpenHarness | undefined>, context: Context): Promise<void> {
		let next: "wait" | "backoff" = "wait";
		for (;;) {
			const wake = await this.#wait(next, context);
			this.#wake = Promise.withResolvers();
			next = "wait";
			const open = harness.value;
			if (this.#feed.state.value.kind !== "live" || open === undefined || open.closing) continue;
			await this.#attempt(open.durable, context);
			if (wake === "change" && (this.#discover || this.#dirty.size > 0)) next = "backoff";
		}
	}

	async #wait(next: "wait" | "backoff", context: Context): Promise<Wake> {
		if (next === "wait") return awaitWithContext(this.#wake.promise, context);
		const timer = withCancel(context);
		try {
			return await Promise.race([
				this.#wake.promise,
				delay<Wake>(1000, "retry", { signal: timer.context.abortSignal }),
			]);
		} finally {
			timer.cancel();
		}
	}

	async #attempt(harness: Harness, context: Context): Promise<void> {
		const all = this.#discover;
		const changed = this.#dirty;
		this.#discover = false;
		this.#dirty = new Set();
		const pass = withCancel(context);
		this.#pass = pass;
		this.#busy(1);
		let failed = false;
		try {
			if (all) this.#known = await conversations(harness, pass.context);
			for (const id of all ? this.#known.keys() : changed) {
				if (pass.context.abortSignal?.aborted) return;
				const record = this.#known.get(id) ?? (await harness.commit((tx) => tx.conversation(id), pass.context));
				if (record === undefined) continue;
				this.#known.set(id, record);
				try {
					await catchUp(this.#feed, harness, record, pass.context);
				} catch (error) {
					if (pass.context.abortSignal?.aborted) return;
					failed = true;
					this.#dirty.add(id);
					reportFailure(error, context);
				}
			}
			if (all && !failed && !this.#told && !pass.context.abortSignal?.aborted) {
				await this.#feed.caughtUp({}, pass.context);
				this.#told = true;
			}
		} catch (error) {
			if (pass.context.abortSignal?.aborted) return;
			this.#discover = true;
			reportFailure(error, context);
		} finally {
			this.#pass = undefined;
			if (!context.abortSignal?.aborted) this.#busy(0);
		}
	}
}

function reportFailure(error: unknown, context: Context): void {
	// Never a transcript's words in a report: the error's code alone.
	reportError(
		"amp layout: the activity feed failed",
		new Error(isChordError(error) ? error.code : "read failed"),
		context,
	);
}

/** How many conversations a page of the scan reads. */
const SCAN_PAGE = 200;

/** Every conversation of the session. */
async function conversations(harness: Harness, context: Context): Promise<Map<ConversationId, ConversationRecord>> {
	const found = new Map<ConversationId, ConversationRecord>();
	let cursor: Cursor | undefined;
	do {
		const page = await harness.commit((tx) => tx.scanConversations({}, SCAN_PAGE, cursor), context);
		for (const record of page.items) found.set(record.id, record);
		cursor = page.next;
	} while (cursor !== undefined);
	return found;
}

/** How many entries a read takes: Durable reads whole records, tool results and images too. */
const READ_SIZE = 32;

/** Reads `record`'s entries after its bookmark through its newest, and feeds their rows, page by page. */
async function catchUp(
	feed: Reference<typeof ActivityFeed>,
	harness: Harness,
	record: ConversationRecord,
	context: Context,
): Promise<void> {
	const conversation = conversationKey(record.id);
	let through = await feed.bookmark({ conversation }, context);
	// The session is removed for good: nothing more is taken.
	if (through === null) return;
	const transcript = await harness.conversation(record.id, context);
	if (transcript === undefined) return;
	const upper = (await transcript.entries({}, 1, undefined, context)).items[0]?.id ?? 0;
	// A fork's entries through `at` are its parent's: read there.
	const inherited = record.parent?.at ?? 0;
	while (Math.max(through, inherited) < upper) {
		context.abortSignal?.throwIfAborted();
		// Durable's bounds are inclusive: the next id leaves the bookmark out.
		const minEntryId = (Math.max(through, inherited) + 1) as EntryId;
		const page = await transcript.entries(
			{ minEntryId, maxEntryId: upper as EntryId, order: "ascending" },
			READ_SIZE,
			undefined,
			context,
		);
		const last = page.items.at(-1)?.id;
		if (last === undefined) return;
		// A page holds at most `READ_SIZE` rows: one batch, under the feed's bound.
		const rows = usageRows(page.items, record.id).slice(0, FEED_ROWS);
		const ack = await feed.add({ conversation, after: through, through: last, rows }, context);
		if (ack === null) return;
		// Taken, the bookmark is `last`; refused (another worker of the session fed it meanwhile), it is where the server
		// is: either way, on from there.
		through = ack;
	}
}
