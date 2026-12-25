// Every model, for the card's Other Models (and the phone's list in Settings): grouped by account before anything is
// typed, the account in use first and then the nearest, each account's models by name; while searching, the models
// whose name, id or account hold every word typed, those whose name starts with the words first.
import type { ProviderId, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { folded } from "./makers.ts";
import { everyModel, type ListedModel, labelOf } from "./short-list.ts";

/** One account's models, under its name. */
export type AccountGroup = {
	readonly provider: ProviderId;
	readonly account: string;
	readonly providerName: string;
	readonly models: readonly ListedModel[];
};

/** The accounts of `rows` offering a model, `current` first, then nearest first (the rows come nearest last). */
export function groupsOf(rows: readonly ProviderRows[], current: ProviderId | undefined): readonly AccountGroup[] {
	const groups = new Map<ProviderId, AccountGroup>();
	for (const model of everyModel(rows)) {
		const group = groups.get(model.provider);
		if (group === undefined)
			groups.set(model.provider, {
				provider: model.provider,
				account: model.account,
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
		const fields = [name, folded(model.info.model), folded(`${model.account} ${model.providerName}`)];
		if (!words.every((word) => fields.some((field) => field.includes(word)))) continue;
		found.push({ model, rank: name.startsWith(phrase) || name.includes(` ${phrase}`) ? 0 : 1 });
	}
	// A stable sort keeps the accounts' order and each one's names among equals.
	return found.sort((a, b) => a.rank - b.rank).map(({ model }) => model);
}
