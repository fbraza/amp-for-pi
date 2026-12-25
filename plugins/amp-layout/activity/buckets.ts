// The activity index's arithmetic (pure, tested alone): a batch's rows summed into hourly buckets (one per
// conversation, hour, provider and model), and a window of buckets summed back per session (its hours, its subagents'
// with its own) and per model, the person's answer built from the sessions they may read.
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import type { ActivityHour, ActivityRead, ModelSpent, UsageRow } from "../contract.ts";

const HOUR = 60 * 60 * 1000;

/** The start of the hour `at` falls in. */
export const hourOf = (at: number): EpochMs => (Math.floor(at / HOUR) * HOUR) as EpochMs;

/** What a bucket sums: tokens by kind, dollars, and how many answers. */
export type Sums = {
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
	readonly cost: number;
	readonly answers: number;
};

/** A bucket's key within a session's conversation: its hour, provider and model. */
export type BucketKey = { readonly hour: EpochMs; readonly provider: string; readonly model: string };

/** A bucket as the index stores it. */
export type Bucket = BucketKey &
	Sums & { readonly session: SessionId; readonly conversation: ConversationKey | (string & {}) };

export const NO_SUMS: Sums = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, answers: 0 };

/** `a` and `b` summed. */
export function plus(a: Sums, b: Sums): Sums {
	return {
		input: a.input + b.input,
		output: a.output + b.output,
		cacheRead: a.cacheRead + b.cacheRead,
		cacheWrite: a.cacheWrite + b.cacheWrite,
		cost: a.cost + b.cost,
		answers: a.answers + b.answers,
	};
}

/** Every kind of token a bucket counts. */
export const tokensOf = (sums: Sums): number => sums.input + sums.output + sums.cacheRead + sums.cacheWrite;

/** `rows` summed by hour, provider and model, each bucket once, in the order its first row came. */
export function bucketed(rows: readonly UsageRow[]): (BucketKey & Sums)[] {
	const found = new Map<string, BucketKey & Sums>();
	for (const row of rows) {
		const key: BucketKey = { hour: hourOf(row.at), provider: row.provider, model: row.model };
		const id = JSON.stringify([key.hour, key.provider, key.model]);
		const one: Sums = { ...row, answers: 1 };
		const before = found.get(id);
		found.set(id, { ...key, ...plus(before ?? NO_SUMS, one) });
	}
	return [...found.values()];
}

/** One session's window: its hours, oldest first, and its models' usage. */
export type SessionWindow = {
	readonly session: SessionId;
	readonly hours: readonly ActivityHour[];
	readonly models: readonly ModelSpent[];
};

/** `buckets` (any order) summed per session: each one's hours over its conversations and models, and its models. */
export function windowsOf(buckets: Iterable<Bucket>): SessionWindow[] {
	const sessions = new Map<SessionId, { hours: Map<number, Sums>; models: Map<string, ModelSpent> }>();
	for (const bucket of buckets) {
		let one = sessions.get(bucket.session);
		if (one === undefined) {
			one = { hours: new Map(), models: new Map() };
			sessions.set(bucket.session, one);
		}
		one.hours.set(bucket.hour, plus(one.hours.get(bucket.hour) ?? NO_SUMS, bucket));
		addModel(one.models, {
			provider: bucket.provider,
			model: bucket.model,
			tokens: tokensOf(bucket),
			cost: bucket.cost,
		});
	}
	return [...sessions].map(([session, { hours, models }]) => ({
		session,
		hours: [...hours]
			.sort(([a], [b]) => a - b)
			.map(([hour, sums]) => ({ hour: hour as EpochMs, tokens: tokensOf(sums), cost: sums.cost })),
		models: [...models.values()],
	}));
}

/** Adds `spent` to its model's row of `models`. */
function addModel(models: Map<string, ModelSpent>, spent: ModelSpent): void {
	const id = JSON.stringify([spent.provider, spent.model]);
	const before = models.get(id);
	models.set(
		id,
		before === undefined
			? spent
			: { ...before, tokens: before.tokens + spent.tokens, cost: before.cost + spent.cost },
	);
}

/**
 * The person's answer: the sessions of `windows` that `names` names (those they may read, by their names now), in the
 * windows' order, and the models' usage over them, the most tokens first.
 */
export function activityOf(windows: readonly SessionWindow[], names: ReadonlyMap<SessionId, string>): ActivityRead {
	const models = new Map<string, ModelSpent>();
	const sessions: ActivityRead["sessions"] = [];
	for (const window of windows) {
		const name = names.get(window.session);
		if (name === undefined) continue;
		sessions.push({ session: window.session, name, hours: [...window.hours] });
		for (const model of window.models) addModel(models, model);
	}
	return {
		sessions,
		models: [...models.values()].sort((a, b) => b.tokens - a.tokens || a.model.localeCompare(b.model)),
	};
}
