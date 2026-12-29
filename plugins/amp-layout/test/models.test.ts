// The picker's lists: the short list found among the model providers' models (each from the model provider it is billed
// by, the model in use with it), Other models' groups and search, and a model's maker and a model provider's mark from
// their words.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { builtInKindOf, type ModelInfo, type ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { makerOf, providerKind } from "../picker/makers.ts";
import { groupsOf, searched } from "../picker/other-models.ts";
import { familyOf, labelOf, shortListOf } from "../picker/short-list.ts";

const COST = { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 };

const model = (id: string, name: string, reasoning = true): ModelInfo =>
	({ model: id, name, reasoning, contextWindow: 200_000, cost: COST }) as ModelInfo;

const rows = (provider: string, name: string, providerName: string, models: readonly ModelInfo[]): ProviderRows =>
	({ provider, name, providerName, models }) as ProviderRows;

const anthropic = rows("p-anthropic", "Claude Max", "Anthropic", [
	model("claude-haiku-5-5", "Claude Haiku 5.5"),
	model("claude-opus-5-5-1m", "Claude Opus 5.5 (1M)"),
	model("claude-opus-5-5", "Claude Opus 5.5"),
	model("claude-sonnet-5-5", "Claude Sonnet 5.5"),
	model("claude-opus-4-5", "Claude Opus 4.5"),
]);

const radius = rows("p-radius", "Radius", "Radius", [
	model("deepseek/deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash 1214"),
	model("mistral/mistral-5-flash", "Mistral 5 Flash", false),
	model("openai/gpt-6.3", "GPT-6.3"),
	// Claude through Radius is not the short list's: its Claude is the Anthropic model provider's.
	model("anthropic/claude-sonnet-5-5", "Claude Sonnet 5.5"),
]);

const choice = (provider: string, id: string): ModelChoice =>
	({ provider, model: id, thinking: "high" }) as unknown as ModelChoice;

const labels = (list: ReturnType<typeof shortListOf>) =>
	list.models.map((each) => `${labelOf(each)} @${each.providerTitle}`);

it("lists the owner's five in order, each from its own model provider, with the model in use last", () => {
	const list = shortListOf([radius, anthropic], null);
	assert.equal(list.all, false);
	assert.deepEqual(labels(list), [
		"Opus 5.5 @Claude Max",
		"Sonnet 5.5 @Claude Max",
		"Haiku 5.5 @Claude Max",
		"Mistral 5 Flash @Radius",
		"DeepSeek V4.1 Flash 1214 @Radius",
	]);
	assert.equal(list.models[0]!.info.model, "claude-opus-5-5", "not the 1M variant");
	assert.equal(list.models[0]!.short?.full, "Claude Opus 5.5");
	// The family a usage window may be for: the short list's, none for a model that is not Claude's.
	assert.equal(familyOf(list.models[0]!), "opus");
	assert.equal(familyOf(list.models[3]!), undefined);
	const noHaiku = rows("p-anthropic", "Claude Max", "Anthropic", anthropic.models.slice(1));
	assert.deepEqual(labels(shortListOf([radius, noHaiku], choice("p-radius", "openai/gpt-6.3"))), [
		"Opus 5.5 @Claude Max",
		"Sonnet 5.5 @Claude Max",
		"Mistral 5 Flash @Radius",
		"DeepSeek V4.1 Flash 1214 @Radius",
		"GPT-6.3 @Radius",
	]);
	// The model in use among the five is not listed twice.
	assert.equal(shortListOf([radius, anthropic], choice("p-anthropic", "claude-opus-5-5")).models.length, 5);
});

it("matches by the model provider's provider, not its name, and by the model's id when its name differs", () => {
	const renamed = rows("p-work", "Work", "anthropic", [model("claude-opus-5.5", "Opus (latest)")]);
	assert.deepEqual(labels(shortListOf([renamed], null)), ["Opus 5.5 @Work"]);
	// Claude through another model provider is not the short list's.
	assert.equal(shortListOf([rows("p-or", "OpenRouter", "OpenRouter", anthropic.models)], null).all, true);
	// Whole words: Opus 5.50 is not Opus 5.5.
	assert.equal(shortListOf([rows("p-a", "A", "Anthropic", [model("claude-opus-5-50", "Opus 5.50")])], null).all, true);
});

it("groups Other models by model provider, the model provider in use first, and searches every field", () => {
	const groups = groupsOf([anthropic, radius], "p-anthropic" as ProviderRows["provider"]);
	assert.deepEqual(
		groups.map((group) => group.providerTitle),
		["Claude Max", "Radius"],
	);
	const all = groups.flatMap((group) => group.models);
	// The model provider's name and a word of the models' names.
	assert.deepEqual(
		searched(all, "radius flash")?.map((each) => each.info.name),
		["DeepSeek V4.1 Flash 1214", "Mistral 5 Flash"],
	);
});

it("infers a model's maker from its words, and draws a model provider by its built-in kind or its first letter", () => {
	const maker = (id: string, name = id) => makerOf(id, name)?.name;
	assert.equal(maker("x", "Sonnet 5.5"), "Anthropic");
	assert.equal(maker("deepseek-r1-distill-qwen-32b"), "DeepSeek", "a distilled model is its own maker's");
	assert.equal(maker("o3-mini"), "OpenAI");
	assert.equal(maker("photo-3"), undefined, "o3 only as a word of its own");
	assert.equal(maker("faux-1"), undefined);
	// Every maker draws a built-in kind's logo.
	for (const id of ["claude", "gpt", "gemini", "deepseek", "mistral", "grok", "qwen", "kimi", "glm", "llama"]) {
		const found = makerOf(id, id);
		assert.ok(found !== undefined && builtInKindOf(found.providerType) !== undefined, id);
	}
	assert.equal(providerKind("Radius"), builtInKindOf("radius")?.name);
	assert.equal(providerKind("Faux"), "fbraza.amplayout.letter");
});
