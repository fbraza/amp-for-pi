// The picker's short list, as Amp's card opens on a few models chosen for their use rather than every model a model
// provider offers: the owner's five, in this order, each from the model provider it is billed by (Claude's three from
// an Anthropic model provider, the two quick ones from Radius), with a tagline and a description written for it here. A
// model is matched by its model provider's pi-ai provider name (`ProviderRows.providerName`, the same whatever the
// model provider is called) and by the words of its name or id ("Claude Opus 5.5", "claude-opus-5-5"), the shortest
// name winning ("Opus 5.5" over "Opus 5.5 (1M)"). One missing from the model providers is left out; the model in use is
// always there (added last when it is none of them); with none of the five offered, the list is every model, so the
// card is never empty.
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ModelInfo, ProviderId, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { folded } from "./makers.ts";

/** One of the short list's models, as written here. */
export type ShortModel = {
	/** The pi-ai provider name of the model provider it comes from. */
	readonly providerName: string;
	/** The words its name or id holds, in order, as `folded` writes them. */
	readonly words: string;
	/** Its name in the list and on the trigger. */
	readonly label: string;
	/** Its full name, over the detail panel. */
	readonly full: string;
	/** The model family a usage window may be for (`useWeeklyUsage`). */
	readonly family?: string;
	readonly tagline: string;
	readonly description: string;
};

/** The owner's five, in the list's order. */
export const SHORT_MODELS: readonly ShortModel[] = [
	{
		providerName: "Anthropic",
		words: "opus 5 5",
		label: "Opus 5.5",
		full: "Claude Opus 5.5",
		family: "opus",
		tagline: "Long builds that ship, best UI taste",
		description: "Runs long tasks without babysitting and writes the simplest code that works.",
	},
	{
		providerName: "Anthropic",
		words: "sonnet 5 5",
		label: "Sonnet 5.5",
		full: "Claude Sonnet 5.5",
		family: "sonnet",
		tagline: "Fast, capable everyday coding",
		description: "Balanced speed and quality for most coding work.",
	},
	{
		providerName: "Anthropic",
		words: "haiku 5 5",
		label: "Haiku 5.5",
		full: "Claude Haiku 5.5",
		family: "haiku",
		tagline: "Quick answers and small edits",
		description: "The fastest and cheapest Claude, for small, well-defined changes.",
	},
	{
		providerName: "Radius",
		words: "mistral 5 flash",
		label: "Mistral 5 Flash",
		full: "Mistral 5 Flash",
		tagline: "Fast and cheap for simple tasks",
		description: "Quick turns for lookups, scripts and small refactors.",
	},
	{
		providerName: "Radius",
		words: "deepseek v4 1 flash 1214",
		label: "DeepSeek V4.1 Flash 1214",
		full: "DeepSeek V4.1 Flash 1214",
		tagline: "Long coding sessions",
		description: "Holds long sessions at a low price.",
	},
];

/**
 * A model the card lists: its model provider (the thing, its name as people know it, `providerTitle`, its pi-ai
 * provider's name), the model, and what the short list writes of it (none for any other model). `key`: the model
 * provider and the model's id, one model of one model provider.
 */
export type ListedModel = {
	readonly key: string;
	readonly provider: ProviderId;
	readonly providerTitle: string;
	readonly providerName: string;
	readonly info: ModelInfo;
	readonly short: ShortModel | undefined;
};

/** The card's list: the short list's models found, or every model (`all`) when none of them is offered. */
export type ShortList = { readonly models: readonly ListedModel[]; readonly all: boolean };

/**
 * The short list among `rows` (nearest last, as the hooks answer them), with the model `value` names (see the head).
 */
export function shortListOf(rows: readonly ProviderRows[], value: ModelChoice | null): ShortList {
	const found: ListedModel[] = [];
	for (const short of SHORT_MODELS) {
		const listed = findShort(rows, short);
		if (listed !== undefined) found.push(listed);
	}
	if (found.length === 0) return { models: everyModel(rows), all: true };
	const current = value === null ? undefined : listedOf(rows, value);
	if (current !== undefined && !found.some((each) => each.key === current.key)) found.push(current);
	return { models: found, all: false };
}

/** `short` among `rows`: the first model provider of its kind offering a model of its words, the shortest name of them. */
export function findShort(rows: readonly ProviderRows[], short: ShortModel): ListedModel | undefined {
	const kind = folded(short.providerName);
	for (const row of rows) {
		if (folded(row.providerName) !== kind) continue;
		const matches = row.models.filter(
			(info) => holds(folded(info.name), short.words) || holds(folded(info.model), short.words),
		);
		if (matches.length === 0) continue;
		const best = matches.reduce((a, b) => (b.name.length < a.name.length ? b : a));
		return listed(row, best, short);
	}
	return undefined;
}

/**
 * Whether folded `text` holds the folded `words` as whole words in a row: "opus 5 5" in "claude opus 5 5", not
 * "opus 5 50".
 */
function holds(text: string, words: string): boolean {
	return ` ${text} `.includes(` ${words} `);
}

/** Every model of `rows`, nearest model provider first, each one's by name. */
export function everyModel(rows: readonly ProviderRows[]): readonly ListedModel[] {
	return rows
		.slice()
		.reverse()
		.flatMap((row) =>
			row.models
				.slice()
				.sort((a, b) => a.name.localeCompare(b.name) || a.model.localeCompare(b.model))
				.map((info) => listed(row, info, shortOf(row, info))),
		);
}

/** The model `choice` names among `rows`, listed; `undefined` when it is not offered there. */
export function listedOf(rows: readonly ProviderRows[], choice: ModelChoice): ListedModel | undefined {
	const row = rows.find(({ provider }) => provider === choice.provider);
	const info = row?.models.find(({ model }) => model === choice.model);
	return row === undefined || info === undefined ? undefined : listed(row, info, shortOf(row, info));
}

/** What the short list writes of `info` of `row`'s model provider, if it is one of the five there. */
function shortOf(row: ProviderRows, info: ModelInfo): ShortModel | undefined {
	const short = SHORT_MODELS.find(
		(each) =>
			folded(each.providerName) === folded(row.providerName) &&
			(holds(folded(info.name), each.words) || holds(folded(info.model), each.words)),
	);
	// Only the model the short list would pick: "Opus 5.5 (1M)" beside "Opus 5.5" is any other model.
	return short !== undefined && findShort([row], short)?.info === info ? short : undefined;
}

function listed(row: ProviderRows, info: ModelInfo, short: ShortModel | undefined): ListedModel {
	return {
		// A provider id holds no line break.
		key: `${row.provider}\n${info.model}`,
		provider: row.provider,
		providerTitle: row.name,
		providerName: row.providerName,
		info,
		short,
	};
}

/** A listed model's name in the list and on the trigger: the short list's, else its own. */
export function labelOf(model: ListedModel): string {
	return model.short?.label ?? model.info.name;
}

/** A context window as the card writes it: "200K", "1M", "1.5M". */
export function contextWords(tokens: number): string {
	if (tokens >= 1_000_000) return `${trimmed(tokens / 1_000_000)}M`;
	return `${Math.round(tokens / 1000)}K`;
}

function trimmed(value: number): string {
	return String(Math.round(value * 10) / 10);
}

/** The model family a usage window may be for: the short list's, else Claude's family in its name. */
export function familyOf(model: ListedModel): string | undefined {
	if (model.short !== undefined) return model.short.family;
	return /\b(opus|sonnet|haiku)\b/.exec(folded(model.info.name))?.[1];
}
