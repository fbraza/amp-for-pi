// `activity/preview.ts` as the pictures' copy of the plugin has it (`kit.ts` has the copy write this file over the
// shipped one, which answers nothing): a test Pi has no history to show, so this makes up a person's last 90 days, the
// same every run on the same day: bursts of sessions over some weeks, quiet ones between, each session a few hours
// over a day or three, on a model or two of three accounts' kinds, a tool's own spend. The gathering's line shows while
// the page's local storage holds `GATHERING_KEY` (`{ done, total }`). Its imports resolve from `screenshots/` and from
// `activity/` alike.
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { ActivityRead, Gathering, ModelSpent } from "../contract.ts";

export const GATHERING_KEY = "fbraza.amplayout.activity-gathering";

/** The activity the page shows in place of the server's: each window's, and the gathering's progress. */
export type ActivityPreview = {
	readonly read: (since: number, now: number) => ActivityRead;
	readonly gathering: Gathering | null;
	readonly rows?: readonly ProviderRows[];
};

const HOUR = 60 * 60 * 1000;

const NAMES = [
	"Subclusters: top gene csv",
	"Checkout first paint",
	"Strip tooltips",
	"Amp look: light theme",
	"Files view git colours",
	"Search palette spacing",
	"Usage contract",
	"Radius budgets parser",
	"Snooze sheet copy",
	"Fold motion FLIP",
	"Model picker card",
	"Session tab menu",
	"Changelog for 0.7",
	"Pull request links",
	"Machine access check",
	"Release workflow",
	"Session row pulse",
	"Palette commands order",
	"Archive restore flow",
	"Title bar regions",
	"Page tests in Chromium",
	"Repo status follower",
	"Upload chips",
	"Keycaps",
	"Week labels",
	"Dot sizes",
	"Cost toggle",
	"Totals columns",
	"Cache hit rate",
	"Context meter",
	"Scratch folders",
	"Plugin check warnings",
	"Notes on layout D",
	"Gene annotation run",
	"Zotero sync",
	"Bioskills manager",
	"Citation styles",
	"CLI nested commands",
	"Laptop shutdown",
	"Look tweaks",
] as const;

/** A model a session works with: its provider (pi-ai's), its id, and its dollars per million tokens. */
const MODELS = [
	{ provider: "anthropic", model: "claude-opus-5-5", rate: 1.4 },
	{ provider: "anthropic", model: "claude-sonnet-5-5", rate: 0.6 },
	{ provider: "radius", model: "gpt-6.1-sol", rate: 0.9 },
	{ provider: "openai", model: "gpt-6-astra", rate: 0.7 },
	{ provider: "anthropic", model: "claude-haiku-5-5", rate: 0.15 },
] as const;

/** Mulberry32: the same numbers every run. */
function random(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** One made-up hour: a session's, on a model, its tokens. */
type Made = { readonly session: number; readonly hour: number; readonly model: number; readonly tokens: number };

/** The made-up history up to today (`today`: its start), oldest first. */
function history(today: number): readonly Made[] {
	const next = random(20261225);
	const made: Made[] = [];
	// Busy weeks and quiet ones, as a person's are: days ago, from 89 down to 0.
	const busy = (daysAgo: number) =>
		(daysAgo >= 80 && daysAgo <= 89) ||
		(daysAgo >= 64 && daysAgo <= 74) ||
		(daysAgo >= 44 && daysAgo <= 48) ||
		daysAgo === 37 ||
		(daysAgo >= 16 && daysAgo <= 19) ||
		(daysAgo >= 2 && daysAgo <= 13) ||
		daysAgo <= 1;
	let session = 0;
	for (let daysAgo = 89; daysAgo >= 0; daysAgo--) {
		if (!busy(daysAgo)) continue;
		const starting = 1 + Math.floor(next() * (daysAgo <= 13 ? 3 : 4));
		for (let n = 0; n < starting; n++) {
			const id = session++;
			const model = Math.floor(next() * 4);
			const days = next() < 0.25 ? 2 + Math.floor(next() * 4) : 1;
			for (let day = 0; day < days && daysAgo - day >= 0; day++) {
				const date = new Date(today);
				const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (daysAgo - day)).getTime();
				const hours = day === 0 || day === days - 1 ? 1 + Math.floor(next() * 4) : 0;
				const from = 8 + Math.floor(next() * 10);
				for (let h = 0; h < hours; h++) {
					const big = next() < 0.12 ? 8 : 1;
					made.push({
						session: id,
						hour: start + (from + h * 2) * HOUR,
						model: next() < 0.2 ? 4 : model,
						tokens: Math.round((0.4 + next() * 5) * big * 1_000_000),
					});
				}
			}
		}
	}
	return made;
}

const COST = { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6 };

/** The accounts the page names providers and models by: one of Anthropic's kind, Radius, two of OpenAI's. */
const ROWS = [
	{
		provider: "p-claude",
		name: "Claude Max",
		providerName: "Anthropic",
		models: [
			{ model: "claude-opus-5-5", name: "Opus 5.5" },
			{ model: "claude-sonnet-5-5", name: "Sonnet 5.5" },
			{ model: "claude-haiku-5-5", name: "Haiku 5.5" },
		],
	},
	{
		provider: "p-radius",
		name: "Radius",
		providerName: "Radius",
		models: [{ model: "gpt-6.1-sol", name: "GPT-6.1 Sol" }],
	},
	{
		provider: "p-chatgpt",
		name: "ChatGPT Pro",
		providerName: "OpenAI",
		models: [{ model: "gpt-6-astra", name: "GPT-6 Astra" }],
	},
	{ provider: "p-openai", name: "Work key", providerName: "OpenAI", models: [] },
].map((row) => ({
	...row,
	models: row.models.map((info) => ({ ...info, reasoning: true, contextWindow: 200_000, cost: COST })),
})) as unknown as readonly ProviderRows[];

/** The last preview made, by the day and the gathering's text: one object while neither changes. */
let last: { readonly key: string; readonly preview: ActivityPreview } | undefined;

/** The preview (see the file's head). */
export function activityPreview(): ActivityPreview | undefined {
	const date = new Date();
	const today = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
	let gathering: string | null = null;
	try {
		gathering = localStorage.getItem(GATHERING_KEY);
	} catch {}
	const key = `${today} ${gathering}`;
	if (last?.key !== key) last = { key, preview: made(today, gathering) };
	return last.preview;
}

function made(today: number, gathering: string | null): ActivityPreview {
	const all = history(today);
	return {
		gathering: gathering === null ? null : (JSON.parse(gathering) as Gathering),
		rows: ROWS,
		read: (since) => {
			const sessions = new Map<number, Map<number, { tokens: number; cost: number }>>();
			const models = new Map<number, ModelSpent>();
			for (const each of all) {
				if (each.hour < since) continue;
				const { provider, model, rate } = MODELS[each.model]!;
				const cost = (each.tokens / 1_000_000) * rate;
				const hours = sessions.get(each.session) ?? new Map();
				sessions.set(each.session, hours);
				const before = hours.get(each.hour) ?? { tokens: 0, cost: 0 };
				hours.set(each.hour, { tokens: before.tokens + each.tokens, cost: before.cost + cost });
				const spent = models.get(each.model) ?? { provider, model, tokens: 0, cost: 0 };
				models.set(each.model, { ...spent, tokens: spent.tokens + each.tokens, cost: spent.cost + cost });
			}
			if (since <= today) {
				// A tool's own spend: an image or two made this week.
				models.set(99, { provider: "tools", model: "generate_images", tokens: 0, cost: 0.36 });
			}
			return {
				sessions: [...sessions].map(([id, hours]) => ({
					session: `s-${id}` as SessionId,
					name: NAMES[id % NAMES.length]!,
					hours: [...hours]
						.sort(([a], [b]) => a - b)
						.map(([hour, spent]) => ({ hour: hour as EpochMs, ...spent })),
				})),
				models: [...models.values()].sort((a, b) => b.tokens - a.tokens),
			};
		},
	};
}
