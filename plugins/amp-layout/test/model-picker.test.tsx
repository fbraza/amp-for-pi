// The picker on page stand-ins, placed through Pi's `ModelPicker` token (this plugin replaces it): the trigger's words,
// the card's rows and panel, the keyboard, a pick, a re-pick that writes nothing, Effort, Other Models, the read-only
// and empty pickers.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ModelInfo, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { RowList } from "@earendil-works/pi-roam/v1/web";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { waitFor } from "@testing-library/dom";
import web from "../web.tsx";

let page: PageStandIns;

beforeEach(async () => {
	localStorage.clear();
	page = await pageStandIns(
		{ builtIns: ["coding", "things", "providers"], facets: [{ name: "fbraza.amplayout", facet: web }] },
		context,
	);
});
afterEach(() => page.close(context));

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
const rows = () =>
	[...document.querySelectorAll("[data-amp-model-card] [role='menuitemradio']")].map(
		(row) => row.querySelector("[class*='itemName']")?.textContent ?? row.textContent,
	);
const detail = () => document.querySelector("[data-amp-model-detail]")?.getAttribute("data-amp-model-detail");

it("shows the model's name and level, and opens the short list with the model in use checked", async () => {
	page.render(ghost(OPUS, [], { count: 0 }));
	const button = await trigger();
	assert.equal(button.getAttribute("aria-label"), "Model: Opus 5.5, high");
	assert.match(button.textContent ?? "", /Opus 5\.5·high/);
	await page.user.click(button);
	await waitFor(() =>
		assert.deepEqual(rows(), ["Opus 5.5", "Sonnet 5.5", "Haiku 5.5", "Mistral 5 Flash", "DeepSeek V4.1 Flash 1214"]),
	);
	const checked = document.querySelector("[role='menuitemradio'][aria-checked='true']");
	assert.equal(checked?.getAttribute("data-amp-model"), "claude-opus-5-5");
	assert.ok(document.activeElement === checked, "the focus on the model in use");
	assert.equal(detail(), "claude-opus-5-5");
	assert.match(document.querySelector("[data-amp-model-detail]")?.textContent ?? "", /Claude Opus 5\.5/);
	assert.ok(document.querySelector("[data-amp-effort]"));
	assert.ok(document.querySelector("[data-amp-other-models]"));
	// The stand-ins load some built-ins without the plugins whose registries they contribute to.
	assert.deepEqual(
		page.errors.filter((error) => (error as { kind?: string }).kind !== "registry_undeclared"),
		[],
	);
});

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

it("writes nothing when the model in use is picked again", async () => {
	const changes: ModelChoice[] = [];
	page.render(ghost(OPUS, changes, { count: 0 }));
	await page.user.click(await trigger());
	const opus = await waitFor(() => {
		const row = document.querySelector<HTMLElement>("[data-amp-model='claude-opus-5-5']");
		assert.ok(row);
		return row;
	});
	await page.user.click(opus);
	await waitFor(async () => assert.equal((await trigger()).getAttribute("aria-expanded"), "false"));
	assert.deepEqual(changes, []);
});

it("starts a first pick at medium", async () => {
	const changes: ModelChoice[] = [];
	page.render(ghost(null, changes, { count: 0 }));
	const button = await trigger();
	assert.equal(button.getAttribute("aria-label"), "Model: Choose a model");
	await page.user.click(button);
	await page.user.click(
		await waitFor(() => {
			const row = document.querySelector<HTMLElement>("[data-amp-model='mistral-5-flash']");
			assert.ok(row);
			return row;
		}),
	);
	assert.deepEqual(changes, [{ provider: "p-radius", model: "mistral-5-flash", thinking: "medium" }]);
});

it("changes the level from Effort, and offers none for a model that doesn't think", async () => {
	const changes: ModelChoice[] = [];
	page.render(ghost(OPUS, changes, { count: 0 }));
	await page.user.click(await trigger());
	const effort = await waitFor(() => {
		const row = document.querySelector<HTMLElement>("[data-amp-effort]");
		assert.ok(row);
		return row;
	});
	assert.match(effort.textContent ?? "", /Efforthigh/);
	await page.user.click(effort);
	const max = await page.screen.findByRole("menuitemradio", { name: "max" });
	await page.user.click(max);
	assert.deepEqual(changes, [{ ...OPUS, thinking: "max" }]);

	const mistral = { provider: "p-radius", model: "mistral-5-flash", thinking: "high" } as unknown as ModelChoice;
	page.render(ghost(mistral, [], { count: 0 }));
	// No level for a model that doesn't think.
	const button = await page.screen.findByRole("button", { name: "Model: Mistral 5 Flash" });
	await page.user.click(button);
	await waitFor(() =>
		assert.equal(document.querySelector("[data-amp-effort]")?.getAttribute("aria-disabled"), "true"),
	);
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
	await page.user.type(search, "gpt{Enter}");
	await waitFor(() => assert.equal(changes.length, 1));
	assert.deepEqual(changes[0], { provider: "p-radius", model: "gpt-6.3", thinking: "high" });
});

it("shows a read-only choice as text, and nothing in a toolbar with no models", async () => {
	page.render(<ModelPicker models={ROWS} value={OPUS} variant="ghost" />);
	const read = await waitFor(() => {
		const text = document.querySelector("[data-providers-picker='read']");
		assert.ok(text);
		return text;
	});
	assert.match(read.textContent ?? "", /Opus 5\.5·high/);
	assert.ok(document.querySelector("button") === null, "no trigger");
	page.render(
		<div data-empty="">
			<ModelPicker models={[]} value={null} variant="ghost" />
		</div>,
	);
	await waitFor(() => assert.equal(document.querySelector("[data-empty]")?.childElementCount, 0));
});

it("draws Settings' rows: Model opening the card, Thinking while the model thinks, No model first", async () => {
	const changes: ModelChoice[] = [];
	const nones: number[] = [];
	page.render(
		<RowList>
			<ModelPicker
				models={ROWS}
				onChange={(next) => changes.push(next)}
				onNone={() => nones.push(1)}
				value={OPUS}
				variant="rows"
			/>
		</RowList>,
	);
	const model = await page.screen.findByRole("button", { name: "Model: Opus 5.5, high" });
	assert.match(model.textContent ?? "", /Opus 5\.5\(Anthropic\)/);
	await page.screen.findByRole("combobox", { name: "Thinking level" });
	await page.user.click(model);
	const none = await waitFor(() => {
		const row = document.querySelector<HTMLElement>("[data-amp-model-card] [data-providers-no-model]");
		assert.ok(row !== null, "No model in the card");
		return row;
	});
	assert.equal(none.getAttribute("aria-checked"), "false");
	await page.user.click(none);
	assert.deepEqual(nones, [1]);
	assert.deepEqual(changes, []);

	page.render(
		<RowList>
			<ModelPicker models={ROWS} value={OPUS} variant="rows" />
		</RowList>,
	);
	await waitFor(() => assert.ok(document.querySelector("[data-providers-model-trigger]") === null, "read only"));
});
