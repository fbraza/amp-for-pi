// The readings kept on the server, per provider and source: a good one for a few minutes, a failed one for a minute,
// so a picker opened again and again, or open on several pages, asks the account's service at most that often. Kept
// by the server facet (one `Readings` per facet generation, dropped with it at a reload), never in a module.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { UsageReading } from "./contract.server.ts";
import type { Usage, UsageWindow } from "./contract.ts";

/** How long a good reading answers before the service is asked again. */
export const FRESH_MS = 5 * 60_000;

/** How long a failed reading answers: a service that failed is asked again sooner. */
export const RETRY_MS = 60_000;

/** The windows a reading keeps, and the words of a failure: `Usage`'s bounds. */
const MAX_WINDOWS = 50;
const MAX_LABEL = 200;
const MAX_MODEL = 100;
const MAX_ERROR = 500;

export class Readings {
	readonly #now: () => number;
	readonly #kept = new Map<string, Usage>();
	readonly #reading = new Map<string, Promise<Usage>>();

	constructor(now: () => number = Date.now) {
		this.#now = now;
	}

	/**
	 * The usage kept under `key` while it is fresh, else `read`'s, kept from then on. Callers asking while a read runs
	 * share it. A read that fails answers the last good windows and credits with its error; one that failed because
	 * its caller went away (`abandoned`) is not kept, so the next caller reads again rather than see that failure.
	 */
	usage(key: string, read: () => Promise<UsageReading>, abandoned: () => boolean = () => false): Promise<Usage> {
		const kept = this.#kept.get(key);
		if (kept !== undefined && this.#now() - kept.readAt < (kept.error === null ? FRESH_MS : RETRY_MS)) {
			return Promise.resolve(kept);
		}
		const running = this.#reading.get(key);
		if (running !== undefined) return running;
		const reading = this.#read(read, kept).then((usage) => {
			if (usage.error === null || !abandoned()) this.#kept.set(key, usage);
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
			return {
				windows: kept?.windows ?? [],
				credits: kept?.credits ?? null,
				readAt: this.#now() as EpochMs,
				error: words.slice(0, MAX_ERROR) || "the usage could not be read",
			};
		}
	}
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
