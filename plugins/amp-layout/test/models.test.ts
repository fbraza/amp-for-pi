// The picker's lists: the short list found among the accounts' models, every model when none of it is, Other Models'
// groups and search, and a model's maker and an account's mark from their words.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { builtInKindOf, type ModelInfo, type ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { accountKind, makerOf } from "../picker/makers.ts";
import { groupsOf, searched } from "../picker/other-models.ts";
import { contextWords, familyOf, labelOf, shortListOf } from "../picker/short-list.ts";
import { untilWords } from "../picker/usage.ts";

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
	// Claude through Radius is not the short list's: its Claude is the Anthropic account's.
	model("anthropic/claude-sonnet-5-5", "Claude Sonnet 5.5"),
]);

const choice = (provider: string, id: string): ModelChoice =>
	({ provider, model: id, thinking: "high" }) as unknown as ModelChoice;

const labels = (list: ReturnType<typeof shortListOf>) => list.models.map((each) => `${labelOf(each)} @${each.account}`);

it("lists the owner's five in order, each from its own account, the shortest name of a family's", () => {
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
});

it("leaves out one missing and adds the model in use last", () => {
	const noHaiku = rows("p-anthropic", "Claude Max", "Anthropic", anthropic.models.slice(1));
	const list = shortListOf([radius, noHaiku], choice("p-radius", "openai/gpt-6.3"));
	assert.deepEqual(labels(list), [
		"Opus 5.5 @Claude Max",
		"Sonnet 5.5 @Claude Max",
		"Mistral 5 Flash @Radius",
		"DeepSeek V4.1 Flash 1214 @Radius",
		"GPT-6.3 @Radius",
	]);
	assert.equal(list.models.at(-1)!.short, undefined, "any other model has no words of the short list's");
	// The model in use among the five is not listed twice.
	assert.equal(shortListOf([radius, anthropic], choice("p-anthropic", "claude-opus-5-5")).models.length, 5);
	// A variant beside a short list model is any other model, even in use.
	const variant = shortListOf([radius, anthropic], choice("p-anthropic", "claude-opus-5-5-1m")).models.at(-1)!;
	assert.equal(variant.info.model, "claude-opus-5-5-1m");
	assert.equal(variant.short, undefined);
});

it("matches by the account's provider, not its name, and by the model's id when its name differs", () => {
	const renamed = rows("p-work", "Work", "anthropic", [model("claude-opus-5.5", "Opus (latest)")]);
	assert.deepEqual(labels(shortListOf([renamed], null)), ["Opus 5.5 @Work"]);
	// Claude through another account is not the short list's.
	assert.equal(shortListOf([rows("p-or", "OpenRouter", "OpenRouter", anthropic.models)], null).all, true);
	// Whole words: Opus 5.50 is not Opus 5.5.
	assert.equal(shortListOf([rows("p-a", "A", "Anthropic", [model("claude-opus-5-50", "Opus 5.50")])], null).all, true);
});

it("lists every model, nearest account first, when none of the five is offered", () => {
	const faux = rows("p-faux", "Faux", "Faux", [model("faux-thinking", "faux-thinking"), model("faux-1", "faux-1")]);
	const other = rows("p-other", "Other", "OpenAI", [model("gpt-6", "GPT-6")]);
	const list = shortListOf([other, faux], null);
	assert.equal(list.all, true);
	assert.deepEqual(labels(list), ["faux-1 @Faux", "faux-thinking @Faux", "GPT-6 @Other"]);
	assert.deepEqual(shortListOf([], null), { models: [], all: true });
});

it("groups Other Models by account, the account in use first, and searches every field", () => {
	const groups = groupsOf([anthropic, radius], "p-anthropic" as ProviderRows["provider"]);
	assert.deepEqual(
		groups.map((group) => group.account),
		["Claude Max", "Radius"],
	);
	const all = groups.flatMap((group) => group.models);
	assert.equal(searched(all, "  "), undefined, "no words: the groups");
	assert.deepEqual(
		searched(all, "sonnet 5.5")?.map((each) => each.account),
		["Claude Max", "Radius"],
	);
	assert.deepEqual(
		searched(all, "radius flash")?.map((each) => each.info.name),
		["DeepSeek V4.1 Flash 1214", "Mistral 5 Flash"],
	);
	assert.deepEqual(
		searched(all, "gpt")?.map((each) => each.info.model),
		["openai/gpt-6.3"],
	);
});

it("infers a model's maker from its id or name", () => {
	const maker = (id: string, name = id) => makerOf(id, name)?.name;
	assert.equal(maker("claude-opus-5-5"), "Anthropic");
	assert.equal(maker("x", "Sonnet 5.5"), "Anthropic");
	assert.equal(maker("gpt-6.3"), "OpenAI");
	assert.equal(maker("gpt4o"), "OpenAI");
	assert.equal(maker("o3-mini"), "OpenAI");
	assert.equal(maker("o4"), "OpenAI");
	assert.equal(maker("gpt-5.1-codex-max"), "OpenAI");
	assert.equal(maker("gemini-3-pro"), "Google");
	assert.equal(maker("deepseek/deepseek-v4.1-flash-1214"), "DeepSeek");
	assert.equal(maker("deepseek-r1-distill-qwen-32b"), "DeepSeek", "a distilled model is its own maker's");
	assert.equal(maker("devstral-2"), "Mistral");
	assert.equal(maker("x", "Mistral 5 Flash"), "Mistral");
	assert.equal(maker("magistral-medium"), "Mistral");
	assert.equal(maker("grok-5"), "xAI");
	assert.equal(maker("qwen3-coder"), "Alibaba");
	assert.equal(maker("kimi-k3"), "Moonshot AI");
	assert.equal(maker("glm-5"), "Z.AI");
	assert.equal(maker("llama-4-maverick"), "Meta");
	assert.equal(maker("faux-1"), undefined);
	assert.equal(maker("photo-3"), undefined, "o3 only as a word of its own");
	// Every maker draws a built-in kind's logo.
	for (const id of ["claude", "gpt", "gemini", "deepseek", "mistral", "grok", "qwen", "kimi", "glm", "llama"]) {
		const found = makerOf(id, id);
		assert.ok(found !== undefined && builtInKindOf(found.providerType) !== undefined, id);
	}
});

it("draws an account by its provider's built-in kind, else by its first letter", () => {
	assert.equal(accountKind("Anthropic"), builtInKindOf("anthropic")?.name);
	assert.equal(accountKind("Radius"), builtInKindOf("radius")?.name);
	assert.equal(accountKind("Z.AI"), builtInKindOf("zai")?.name);
	assert.equal(accountKind("Faux"), "fbraza.amplayout.letter");
});

it("writes a context window, a model's family and the time to a reset as Amp does", () => {
	assert.equal(contextWords(200_000), "200K");
	assert.equal(contextWords(1_000_000), "1M");
	assert.equal(contextWords(1_048_576), "1M");
	assert.equal(contextWords(1_500_000), "1.5M");
	const [opus] = shortListOf([anthropic], null).models;
	assert.equal(familyOf(opus!), "opus");
	assert.equal(familyOf(shortListOf([radius], null).models[0]!), undefined);
	const hour = 3_600_000;
	assert.equal(untilWords(5 * 24 * hour + 19 * hour + 59_000, 0), "5d 19h");
	assert.equal(untilWords(3 * hour + 20 * 60_000, 0), "3h 20m");
	assert.equal(untilWords(12 * 60_000, 0), "12m");
	assert.equal(untilWords(30_000, 0), undefined);
});
