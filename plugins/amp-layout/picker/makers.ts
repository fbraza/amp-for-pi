// Who made a model, and which kind's mark stands for a model provider. The picker draws a model's maker beside its name
// (an OpenAI model billed by Radius still shows OpenAI's mark, as Amp does) and the billing model provider's mark at
// the row's end. Both are drawn with the providers plugin's `ProviderMark`, which takes a model provider kind: a maker
// becomes the built-in kind of the pi-ai provider that sells its models (Qwen is Alibaba's, sold as `qwen-token-plan`),
// an model provider the built-in kind its pi-ai provider's name names (`ProviderRows.providerName`). Anything else
// draws the first letter of its name, as `ProviderMark` does for a kind it has no mark for.
import type { KindName } from "@earendil-works/pi-roam/v1";
import { BUILT_IN_PROVIDERS, builtInKindOf } from "@earendil-works/pi-roam/v1/providers";

/** A model's maker: its name as people read it, and the pi-ai provider whose logo is its mark. */
export type Maker = { readonly name: string; readonly providerType: string };

/**
 * The makers, each with the words of its models' ids and names, tried in this order: a distilled model names its
 * teacher after its own maker ("deepseek-r1-distill-qwen" is DeepSeek's), so the more specific makers come first. A
 * word matches at the start of a word of the folded text: "gpt" finds "gpt-5" and "gpt4o", "o3" only a word of its own.
 */
const MAKERS: readonly { readonly maker: Maker; readonly words: RegExp }[] = [
	{ maker: { name: "Anthropic", providerType: "anthropic" }, words: /\b(claude|opus|sonnet|haiku)/ },
	{ maker: { name: "DeepSeek", providerType: "deepseek" }, words: /\bdeepseek/ },
	{
		maker: { name: "Mistral", providerType: "mistral" },
		words: /\b(mistral|devstral|codestral|magistral|ministral|pixtral|voxtral|mixtral)/,
	},
	{ maker: { name: "OpenAI", providerType: "openai" }, words: /\b(gpt|chatgpt|codex|o[134](\b|mini|pro))/ },
	{ maker: { name: "Google", providerType: "google" }, words: /\b(gemini|gemma)/ },
	{ maker: { name: "xAI", providerType: "xai" }, words: /\bgrok/ },
	{ maker: { name: "Moonshot AI", providerType: "moonshotai" }, words: /\b(kimi|moonshot)/ },
	{ maker: { name: "Z.AI", providerType: "zai" }, words: /\bglm/ },
	{ maker: { name: "Alibaba", providerType: "qwen-token-plan" }, words: /\b(qwen|qwq)/ },
	{ maker: { name: "MiniMax", providerType: "minimax" }, words: /\bminimax/ },
	{ maker: { name: "Meta", providerType: "meta" }, words: /\bllama/ },
	{ maker: { name: "Xiaomi", providerType: "xiaomi" }, words: /\bmimo/ },
];

/** The maker of the model with id `model` and name `name`, from the words in either; `undefined` for none known. */
export function makerOf(model: string, name: string): Maker | undefined {
	const text = folded(`${model} ${name}`);
	return MAKERS.find(({ words }) => words.test(text))?.maker;
}

/** A kind no plugin declares: `ProviderMark` draws the first letter of the name it is given. */
const LETTER = "fbraza.amplayout.letter" as KindName;

/** The kind whose mark is a maker's logo. */
export function makerKind(maker: Maker): KindName {
	return builtInKindOf(maker.providerType)?.name ?? LETTER;
}

/**
 * The kind whose mark stands for a model provider whose pi-ai provider is named `providerName` ("Anthropic", "Radius"): the
 * built-in kind of that name (Radius's draws Radius's symbol, as the Radius plugin's models provider does); else none,
 * the model provider's first letter (a compatible endpoint's, a test provider's).
 */
export function providerKind(providerName: string): KindName {
	const name = folded(providerName);
	const provider = BUILT_IN_PROVIDERS.find((each) => folded(each.name) === name);
	return provider === undefined ? LETTER : (builtInKindOf(provider.providerType)?.name ?? LETTER);
}

/** Lower case, accents folded, every run of other characters one space: "Claude Opus 5.5" is "claude opus 5 5". */
export function folded(text: string): string {
	return text
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}
