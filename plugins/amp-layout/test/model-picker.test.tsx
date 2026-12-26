// The picker on a page, placed through Pi's `ModelPicker` token (this plugin replaces it), by the keyboard: the focus
// on the model in use, the arrows with the panel following, a pick with Enter and the focus given back, and Other
// Models' search picked with Enter.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ModelInfo, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { waitFor } from "@testing-library/dom";

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
});

const COST = { input: 5, output: 25, cacheRead: 0, cacheWrite: 0 };
const model = (id: string, name: string, reasoning = true): ModelInfo =>
	({ model: id, name, reasoning, contextWindow: 200_000, cost: COST }) as ModelInfo;

const ROWS = [
	{
		provider: "p-radius",
		name: "Radius",
		providerName: "Radius",
		models: [
			model("deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash 1214"),
			model("mistral-5-flash", "Mistral 5 Flash", false),
			model("gpt-6.3", "GPT-6.3"),
		],
	},
	{
		provider: "p-anthropic",
		name: "Anthropic",
		providerName: "Anthropic",
		models: [
			model("claude-opus-5-5", "Claude Opus 5.5"),
			model("claude-sonnet-5-5", "Claude Sonnet 5.5"),
			model("claude-haiku-5-5", "Claude Haiku 5.5"),
		],
	},
] as unknown as readonly ProviderRows[];

const OPUS = { provider: "p-anthropic", model: "claude-opus-5-5", thinking: "high" } as unknown as ModelChoice;

/** The picker in a composer's footer: the changes it made, and the times it gave the focus back. */
function ghost(value: ModelChoice | null, changes: ModelChoice[], back: { count: number }) {
	return (
		<ModelPicker
			models={ROWS}
			onChange={(next) => changes.push(next)}
			returnFocus={() => back.count++}
			value={value}
			variant="ghost"
		/>
	);
}

const trigger = () => page.screen.findByRole("button", { name: /^Model: / });
const detail = () => document.querySelector("[data-amp-model-detail]")?.getAttribute("data-amp-model-detail");

it("moves with the arrows, the panel following, and picks with Enter, keeping the level", async () => {
	const changes: ModelChoice[] = [];
	const back = { count: 0 };
	page.render(ghost(OPUS, changes, back));
	await page.user.click(await trigger());
	await waitFor(() => assert.equal(document.activeElement?.getAttribute("data-amp-model"), "claude-opus-5-5"));
	await page.user.keyboard("{ArrowDown}");
	await waitFor(() => assert.equal(detail(), "claude-sonnet-5-5"));
	await page.user.keyboard("{End}");
	assert.ok(document.activeElement?.hasAttribute("data-amp-other-models"));
	await page.user.keyboard("{Home}{ArrowDown}{Enter}");
	await waitFor(() => assert.equal(changes.length, 1));
	assert.deepEqual(changes[0], { provider: "p-anthropic", model: "claude-sonnet-5-5", thinking: "high" });
	await waitFor(() => assert.ok(back.count >= 1, "the focus given back"));
});

it("searches Other Models and picks the first found with Enter", async () => {
	const changes: ModelChoice[] = [];
	page.render(ghost(OPUS, changes, { count: 0 }));
	await page.user.click(await trigger());
	await page.user.click(
		await waitFor(() => {
			const row = document.querySelector<HTMLElement>("[data-amp-other-models]");
			assert.ok(row);
			return row;
		}),
	);
	const search = await page.screen.findByRole("combobox", { name: "Search models" });
	await page.user.type(search, "gpt");
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.equal(changes.length, 1));
	assert.deepEqual(changes[0], { provider: "p-radius", model: "gpt-6.3", thinking: "high" });
});
