// Every model, for the card's Other models (and the phone's list in Settings): grouped by model provider before
// anything is typed, the model provider in use first and then the nearest, each model provider's models by name; while
// searching, the models whose name, id or model provider hold every word typed, those whose name starts with the words
// first.
import type { ProviderId, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { folded } from "./makers.ts";
import { everyModel, type ListedModel, labelOf } from "./short-list.ts";

/** One model provider's models, under its name. */
export type ProviderGroup = {
	readonly provider: ProviderId;
	readonly providerTitle: string;
	readonly providerName: string;
	readonly models: readonly ListedModel[];
};

/** The model providers of `rows` offering a model, `current` first, then nearest first (the rows come nearest last). */
export function groupsOf(rows: readonly ProviderRows[], current: ProviderId | undefined): readonly ProviderGroup[] {
	const groups = new Map<ProviderId, ProviderGroup>();
	for (const model of everyModel(rows)) {
		const group = groups.get(model.provider);
		if (group === undefined)
			groups.set(model.provider, {
				provider: model.provider,
				providerTitle: model.providerTitle,
				providerName: model.providerName,
				models: [model],
			});
		else groups.set(model.provider, { ...group, models: [...group.models, model] });
	}
	const listed = [...groups.values()];
	const first = listed.findIndex((group) => group.provider === current);
	return first <= 0 ? listed : [listed[first]!, ...listed.slice(0, first), ...listed.slice(first + 1)];
}

/** The models of `all` matching `query` (see the head); `undefined` while it holds no word (the groups show). */
export function searched(all: readonly ListedModel[], query: string): readonly ListedModel[] | undefined {
	const words = folded(query).split(" ").filter(Boolean);
	if (words.length === 0) return undefined;
	const phrase = words.join(" ");
	const found: { model: ListedModel; rank: number }[] = [];
	for (const model of all) {
		const name = folded(`${labelOf(model)} ${model.info.name}`);
		const fields = [name, folded(model.info.model), folded(`${model.providerTitle} ${model.providerName}`)];
		if (!words.every((word) => fields.some((field) => field.includes(word)))) continue;
		found.push({ model, rank: name.startsWith(phrase) || name.includes(` ${phrase}`) ? 0 : 1 });
	}
	// A stable sort keeps the model providers' order and each one's names among equals.
	return found.sort((a, b) => a.rank - b.rank).map(({ model }) => model);
}
