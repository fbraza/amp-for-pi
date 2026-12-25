// Your Pi's New sessions value: the chosen model's name and thinking level, "off" for a model that doesn't reason, its
// id while the models load.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { choiceWords } from "../side/choice.ts";

const model = (id: string, name: string, reasoning: boolean) => ({
	model: id,
	name,
	reasoning,
	thinkingLevels: [],
	contextWindow: 200_000,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
});

const ROWS = [
	{
		provider: "claude",
		name: "Anthropic",
		providerName: "Anthropic",
		models: [model("opus", "Claude Opus 5.6", true), model("haiku", "Claude Haiku", false)],
	},
] as unknown as readonly ProviderRows[];

const choice = (id: string) => ({ provider: "claude", model: id, thinking: "medium" }) as unknown as ModelChoice;

it("names the model and its thinking level", () => {
	assert.equal(choiceWords(ROWS, choice("opus")), "Claude Opus 5.6 · medium");
	assert.equal(
		choiceWords(ROWS, choice("haiku")),
		"Claude Haiku · off",
		"no thinking for a model that doesn't reason",
	);
	assert.equal(choiceWords(undefined, choice("opus")), "opus · medium", "its id while the models load");
});
