// The Activity page's chart as data (pure, tested alone), after Amp's Usage page: the window's days in the person's
// own time (one column a day, the day split in slots for the short windows), each session one lane of dots (a dot a
// slot it spent in, its area by tokens or dollars), a session reusing the topmost lane free over its span, as Amp's
// rows do; the header's labels (weekday and date for the short windows, months and weeks for the long ones); and the
// totals below, by provider and by model.
import type { ActivityRead, ActivitySession, ModelSpent } from "../contract.ts";

/** The windows the page offers, in days. */
export const RANGES = [7, 14, 30, 90] as const;
export type Range = (typeof RANGES)[number];

/** What the dots and totals measure. */
export type Measure = "tokens" | "cost";

const DAY = 24 * 60 * 60 * 1000;

/** The longest window, with a day's margin for the person's time zone: how far back the history is gathered. */
export const WINDOW_MS = (90 + 1) * DAY;

/** How many slots a day has in a window: 4 hours each over 7 days, 8 over 14, whole days beyond. */
export function slotsPerDay(range: Range): number {
	return range === 7 ? 6 : range === 14 ? 3 : 1;
}

/** The start of the day `at` falls in, in the page's time. */
export function dayOf(at: number): number {
	const date = new Date(at);
	return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** The start of the day `days` days after the one starting at `day`, in the page's time (one of 23 or 25 hours too). */
export function plusDays(day: number, days: number): number {
	const date = new Date(day);
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}

/** The first day of a window of `range` days ending today (`now`'s day). */
export function windowStart(now: number, range: Range): number {
	return plusDays(dayOf(now), 1 - range);
}

/** How many whole days from the day starting at `from` to the one `at` falls in. */
export function daysBetween(from: number, at: number): number {
	return Math.round((dayOf(at) - from) / DAY);
}

/** A column: its day's start and the labels over it. */
export type Day = {
	readonly start: number;
	/** The weekday's short name: `Sat`. */
	readonly weekday: string;
	/** The month's short name and the day: `Dec 19`. */
	readonly date: string;
	/** The day of the month: `19`. */
	readonly dayOfMonth: number;
	/** The month's short name, on the window's first day and each month's first: `Dec`. */
	readonly month: string | undefined;
	/** Whether a week starts here (a Monday): the long windows' heavier line and their week label. */
	readonly weekStart: boolean;
};

/** The days of a window of `range` days ending at `now`'s, with their labels in `locale`. */
export function daysOf(now: number, range: Range, locale: string): Day[] {
	const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
	const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
	const month = new Intl.DateTimeFormat(locale, { month: "short" });
	const first = windowStart(now, range);
	return Array.from({ length: range }, (_, index) => {
		const start = plusDays(first, index);
		const at = new Date(start);
		return {
			start,
			weekday: weekday.format(at),
			date: date.format(at),
			dayOfMonth: at.getDate(),
			month: index === 0 || at.getDate() === 1 ? month.format(at) : undefined,
			weekStart: at.getDay() === 1,
		};
	});
}

/** A dot: its slot in the window (`slot`, from 0) and what the session spent in it. */
export type Dot = { readonly slot: number; readonly tokens: number; readonly cost: number };

/** A session as the chart draws it: its lane, its dots, its totals and its span in the window. */
export type Lane = {
	readonly session: ActivitySession["session"];
	readonly name: string;
	readonly lane: number;
	readonly dots: readonly Dot[];
	readonly tokens: number;
	readonly cost: number;
	/** The first and the last hour it spent in the window. */
	readonly from: number;
	readonly to: number;
};

/** The chart of `read`'s sessions over a window of `range` days ending at `now`'s. */
export type Chart = {
	readonly slots: number;
	readonly lanes: readonly Lane[];
	/** How many lanes there are. */
	readonly height: number;
	/** The largest dot's value in either measure: dots are sized against it. */
	readonly most: { readonly tokens: number; readonly cost: number };
};

/** The chart (see `Chart`): each session's hours within the window in slots, laid out in lanes. */
export function chartOf(read: ActivityRead, now: number, range: Range): Chart {
	const start = windowStart(now, range);
	const perDay = slotsPerDay(range);
	const slots = range * perDay;
	const sessions: Omit<Lane, "lane">[] = [];
	for (const { session, name, hours } of read.sessions) {
		const dots = new Map<number, { tokens: number; cost: number }>();
		let tokens = 0;
		let cost = 0;
		let from = Number.POSITIVE_INFINITY;
		let to = Number.NEGATIVE_INFINITY;
		for (const hour of hours) {
			const day = daysBetween(start, hour.hour);
			if (day < 0 || day >= range) continue;
			const slot = day * perDay + Math.floor((new Date(hour.hour).getHours() * perDay) / 24);
			const before = dots.get(slot) ?? { tokens: 0, cost: 0 };
			dots.set(slot, { tokens: before.tokens + hour.tokens, cost: before.cost + hour.cost });
			tokens += hour.tokens;
			cost += hour.cost;
			from = Math.min(from, hour.hour);
			to = Math.max(to, hour.hour);
		}
		if (dots.size === 0) continue;
		sessions.push({
			session,
			name,
			dots: [...dots].sort(([a], [b]) => a - b).map(([slot, spent]) => ({ slot, ...spent })),
			tokens,
			cost,
			from,
			to,
		});
	}
	const lanes = lanesOf(sessions);
	let mostTokens = 0;
	let mostCost = 0;
	for (const lane of lanes)
		for (const dot of lane.dots) {
			mostTokens = Math.max(mostTokens, dot.tokens);
			mostCost = Math.max(mostCost, dot.cost);
		}
	return {
		slots,
		lanes,
		height: lanes.reduce((most, { lane }) => Math.max(most, lane + 1), 0),
		most: { tokens: mostTokens, cost: mostCost },
	};
}

/**
 * Lanes for `sessions`: by their first dot (then their name), each in the topmost lane whose last dot is a slot or more
 * before its first, so a lane holds sessions one after another, never two at once.
 */
export function lanesOf(sessions: readonly Omit<Lane, "lane">[]): Lane[] {
	const ordered = [...sessions].sort(
		(a, b) => (a.dots[0]?.slot ?? 0) - (b.dots[0]?.slot ?? 0) || a.name.localeCompare(b.name),
	);
	/** Each lane's last slot taken. */
	const ends: number[] = [];
	return ordered.map((session) => {
		const first = session.dots[0]?.slot ?? 0;
		const last = session.dots.at(-1)?.slot ?? first;
		let lane = ends.findIndex((end) => end < first - 1);
		if (lane === -1) lane = ends.length;
		ends[lane] = last;
		return { ...session, lane };
	});
}

/** The smallest and largest dot's radius, in pixels. */
export const RADIUS = { least: 2.5, most: 7.5 } as const;

/** A dot's radius for `value` of `most`: its area grows with the value, never below the least. */
export function radiusOf(value: number, most: number): number {
	if (most <= 0 || value <= 0) return RADIUS.least;
	return RADIUS.least + (RADIUS.most - RADIUS.least) * Math.sqrt(Math.min(1, value / most));
}

/** A line of the totals: a name and what it spent. */
export type Total = {
	readonly key: string;
	readonly provider: string;
	readonly model?: string;
	readonly spent: number;
};

/** `models`' usage in `measure`, by provider and by model, the most first (none spent left out). */
export function totalsOf(
	models: readonly ModelSpent[],
	measure: Measure,
): { readonly total: number; readonly providers: readonly Total[]; readonly models: readonly Total[] } {
	const providers = new Map<string, number>();
	const byModel = new Map<string, Total>();
	let total = 0;
	for (const each of models) {
		const spent = measure === "tokens" ? each.tokens : each.cost;
		if (spent <= 0) continue;
		total += spent;
		providers.set(each.provider, (providers.get(each.provider) ?? 0) + spent);
		const key = JSON.stringify([each.provider, each.model]);
		const before = byModel.get(key);
		byModel.set(key, { key, provider: each.provider, model: each.model, spent: (before?.spent ?? 0) + spent });
	}
	const most = (a: Total, b: Total) => b.spent - a.spent || a.key.localeCompare(b.key);
	return {
		total,
		providers: [...providers].map(([provider, spent]) => ({ key: provider, provider, spent })).sort(most),
		models: [...byModel.values()].sort(most),
	};
}
