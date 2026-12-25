// The model new sessions start with as Your Pi says it: its model's name among the offered rows (its id while they
// load, and for a model not offered) and its thinking level, "off" for a model that doesn't reason. Pi Roam 1.12's
// `shownChoice` says the same; 1.10 has none. Pure (`test/choice.test.ts`).
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";

/** `choice` as Your Pi's row says it: "Claude Opus 5.6 · medium". */
export function choiceWords(rows: readonly ProviderRows[] | undefined, choice: ModelChoice): string {
	const model = rows
		?.find((row) => row.provider === choice.provider)
		?.models.find((each) => each.model === choice.model);
	const thinking = model !== undefined && !model.reasoning ? "off" : choice.thinking;
	return `${model?.name ?? choice.model} · ${thinking}`;
}
