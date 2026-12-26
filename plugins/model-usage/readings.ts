// The readings kept on the server, per provider and source: a good one for a few minutes, a failed one for a minute,
// so a picker opened again and again, or open on several pages, asks the account's service at most that often. A
// failure answers the last good read's figures at that read's time, for a quarter of an hour at most and a window
// only until it starts again: figures the service no longer vouches for are never told as the account's now. Kept by
// the server facet (one `Readings` per facet generation, dropped with it at a reload), never in a module.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { UsageReading } from "./contract.server.ts";
import type { Usage, UsageWindow } from "./contract.ts";

/** How long a good reading answers before the service is asked again. */
export const FRESH_MS = 5 * 60_000;

/** How long a failed reading answers: a service that failed is asked again sooner. */
export const RETRY_MS = 60_000;

/** How long a good read's figures answer beside the failures after it: older ones say nothing of the account now. */
export const KEPT_MS = 15 * 60_000;

/** The windows a reading keeps, and the words of a failure: `Usage`'s bounds. */
const MAX_WINDOWS = 50;
const MAX_LABEL = 200;
const MAX_MODEL = 100;
const MAX_ERROR = 500;

/** A reading and when its service was last asked for it: a failure's `readAt` is its figures' time, not the ask's. */
type Kept = { readonly usage: Usage; readonly askedAt: number };

export class Readings {
	readonly #now: () => number;
	readonly #kept = new Map<string, Kept>();
	readonly #reading = new Map<string, Promise<Usage>>();

	constructor(now: () => number = Date.now) {
		this.#now = now;
	}

	/**
	 * The usage kept under `key` while it is fresh, else `read`'s, kept from then on. Callers asking while a read runs
	 * share it. A read that fails answers its error, kept a minute, with the last good read's windows and credits at
	 * that read's `readAt`: those not older than `KEPT_MS`, a window only until it starts again (`resetsAt`). With
	 * none of them left, `readAt` is when the read failed.
	 */
	usage(key: string, read: () => Promise<UsageReading>): Promise<Usage> {
		const kept = this.#kept.get(key);
		if (kept !== undefined && this.#now() - kept.askedAt < (kept.usage.error === null ? FRESH_MS : RETRY_MS)) {
			return Promise.resolve(kept.usage);
		}
		const running = this.#reading.get(key);
		if (running !== undefined) return running;
		const reading = this.#read(read, kept?.usage).then((usage) => {
			this.#kept.set(key, { usage, askedAt: this.#now() });
			return usage;
		});
		this.#reading.set(key, reading);
		void reading.finally(() => this.#reading.delete(key));
		return reading;
	}

	async #read(read: () => Promise<UsageReading>, kept: Usage | undefined): Promise<Usage> {
		try {
			const { windows, credits } = await read();
			return { windows: checkedWindows(windows), credits, readAt: this.#now() as EpochMs, error: null };
		} catch (error) {
			const words = error instanceof Error ? error.message : String(error);
			const now = this.#now();
			// `kept` is the last good read's, or a failure's carrying that read's figures and time on.
			const { windows, credits } = stillTold(kept, now);
			return {
				windows,
				credits,
				readAt: (kept !== undefined && (windows.length > 0 || credits !== null) ? kept.readAt : now) as EpochMs,
				error: words.slice(0, MAX_ERROR) || "the usage could not be read",
			};
		}
	}
}

/**
 * What of `kept`'s figures, read at its `readAt`, may still be told at `now`: nothing once they are older than
 * `KEPT_MS`; before that the credits, and each window that hasn't started again since (one that has is at nothing
 * used, or at whatever was spent since: not at what it was).
 */
function stillTold(kept: Usage | undefined, now: number): Pick<Usage, "windows" | "credits"> {
	if (kept === undefined || now - kept.readAt >= KEPT_MS) return { windows: [], credits: null };
	return {
		windows: kept.windows.filter((window) => window.resetsAt === null || window.resetsAt > now),
		credits: kept.credits,
	};
}

/**
 * `windows` within `Usage`'s bounds: a source's parse of a service's answer may give a share past 1 (a limit gone
 * over), a long label or a reset time with a fraction, and one value off the schema would fail the whole object's
 * state.
 */
export function checkedWindows(windows: readonly UsageWindow[]): UsageWindow[] {
	return windows
		.filter((window) => Number.isFinite(window.used))
		.slice(0, MAX_WINDOWS)
		.map(({ model, ...window }) => ({
			...window,
			label: window.label.slice(0, MAX_LABEL),
			used: Math.min(1, Math.max(0, window.used)),
			resetsAt:
				window.resetsAt === null || !Number.isFinite(window.resetsAt)
					? null
					: (Math.round(window.resetsAt) as EpochMs),
			...(model === undefined ? {} : { model: model.slice(0, MAX_MODEL) }),
		}));
}
