// The model picker: the test Pi's faux models, then the owner's accounts as the pictures' preview gives them (the short
// list, its panel and the week's usage, the keyboard, Thinking and Other models, light, credits), Settings' rows in a new
// project's sheet, the phone's sheet.

import { it } from "node:test";
import { BROWSER_SKIP, type Browser } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, pick, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, LOADED, noPageErrors, shot, still, withLook } from "../kit.ts";
import { PREVIEW_KEY } from "../preview.pictures.ts";

/** The models the picker's pictures show (`preview.ts`): the owner's two accounts, the five and a few others. */
const PICKER_PREVIEW = (() => {
	const cost = (input: number, output: number) => ({ input, output, cacheRead: 0, cacheWrite: 0 });
	const model = (
		id: string,
		name: string,
		contextWindow: number,
		input: number,
		output: number,
		reasoning = true,
	) => ({
		model: id,
		name,
		reasoning,
		contextWindow,
		cost: cost(input, output),
	});
	const rows = [
		{
			provider: "preview-radius",
			name: "Radius",
			providerName: "Radius",
			models: [
				model("deepseek/deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash 1214", 1_000_000, 0.28, 0.42),
				model("mistral/mistral-5-flash", "Mistral 5 Flash", 256_000, 0.1, 0.3, false),
				model("openai/gpt-6.3-astra", "GPT-6.3 Astra", 400_000, 2.5, 15),
				model("google/gemini-4-neon", "Gemini 4 Neon", 1_000_000, 1.25, 10),
				model("moonshot/kimi-k3", "Kimi K3", 256_000, 0.6, 2.5),
			],
		},
		{
			provider: "preview-anthropic",
			name: "Anthropic",
			providerName: "Anthropic",
			models: [
				model("claude-opus-5-5", "Claude Opus 5.5", 1_000_000, 5, 25),
				model("claude-sonnet-5-5", "Claude Sonnet 5.5", 1_000_000, 3, 15),
				model("claude-haiku-5-5", "Claude Haiku 5.5", 200_000, 1, 5),
			],
		},
	];
	const value = { provider: "preview-radius", model: "deepseek/deepseek-v4.1-flash-1214", thinking: "max" };
	const day = 86_400_000;
	return (usage: "window" | "credits") =>
		JSON.stringify({
			rows,
			value,
			usage:
				usage === "window"
					? { kind: "window", used: 0.05, resetsAt: Date.now() + 5 * day + 19.5 * 3_600_000 }
					: { kind: "credits", remaining: 12.4, currency: "USD" },
		});
})();

/** The picker's models and usage line (`PICKER_PREVIEW`) written where the pictures' preview reads them. */
async function previewOn(browser: Browser, usage: "window" | "credits"): Promise<void> {
	await browser.evaluate(
		`localStorage.setItem(${JSON.stringify(PREVIEW_KEY)}, ${JSON.stringify(PICKER_PREVIEW(usage))})`,
	);
}

it("takes pictures of the model picker", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	const trigger = "[data-composer] [data-providers-model-trigger]";
	const card = "[data-amp-model-card]";

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);

	// The test Pi's faux models: none of the short list, so every model is listed, and nothing says what is left.
	await shown(browser, trigger);
	await still(browser, "picker-trigger-faux-dark", ["[data-composer]"]);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await pause(400);
	await closeUpOf(browser, "picker-card-faux-dark", [card, trigger]);
	await browser.click(trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(card)}) === null`);

	// The owner's accounts (`preview.ts`): the short list, its panel with the week's usage.
	await previewOn(browser, "window");
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(trigger)}).textContent.includes("DeepSeek")`);
	await still(browser, "picker-trigger-dark", ["[data-composer]"]);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await hover(browser, `${card} [data-amp-model="claude-opus-5-5"]`);
	await pause(400);
	await browser.screenshot(shot("picker-open-dark"));
	await closeUpOf(browser, "picker-card-dark", [card, trigger]);
	// The keyboard: the focus moved down a row, the panel following it.
	await unhover(browser);
	await browser.evaluate(`document.querySelector('${card} [data-amp-model="claude-sonnet-5-5"]').focus()`);
	await pause(200);
	await closeUpOf(browser, "picker-card-keys-dark", [card, trigger]);
	// Thinking's panel, then Other models', beside the card.
	await browser.click(`${card} [data-amp-thinking]`);
	await shown(browser, "[data-amp-levels]");
	await pause(400);
	await closeUpOf(browser, "picker-thinking-dark", [card, "[data-amp-levels]", trigger]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await browser.wait(`document.querySelector("[data-amp-levels]") === null`);
	await browser.click(`${card} [data-amp-other-models]`);
	await shown(browser, "[data-amp-others] [data-providers-search]");
	await pause(400);
	// The search takes the focus as the panel opens.
	await browser.wait(`document.activeElement?.matches("[data-providers-search]") === true`);
	await closeUpOf(browser, "picker-others-dark", [card, "[data-amp-others]", trigger]);
	await browser.type("[data-amp-others] [data-providers-search]", "flash");
	await pause(300);
	await closeUpOf(browser, "picker-others-search-dark", [card, "[data-amp-others]", trigger]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await pause(300);

	await browser.colorScheme("light");
	await settle();
	await closeUpOf(browser, "picker-card-light", [card, trigger]);
	await browser.colorScheme("dark");

	// Credits in place of a weekly limit.
	await previewOn(browser, "credits");
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.wait(`document.querySelector(${JSON.stringify(trigger)}).textContent.includes("DeepSeek")`);
	await browser.click(trigger);
	await shown(browser, `${card} [data-amp-model-detail]`);
	await unhover(browser);
	await pause(400);
	await closeUpOf(browser, "picker-card-credits-dark", [card, trigger]);

	// Settings' rows (a new project's sheet, from the sidebar's More to make): Model opening the same card, Thinking its
	// short list.
	await previewOn(browser, "window");
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.click("[data-amp-more]");
	await pick(browser, "^New thing");
	// The add sheet's kinds are buttons, a kind's name before its plugin's.
	await browser.wait(
		`[...document.querySelectorAll("[role='dialog'] button")].some((button) => /^Project/.test(button.textContent ?? ""))`,
	);
	await browser.evaluate(
		`[...document.querySelectorAll("[role='dialog'] button")].find((button) => /^Project/.test(button.textContent ?? "")).click()`,
	);
	const row = "[role='dialog'] [data-providers-model-trigger]";
	await shown(browser, row);
	await still(browser, "picker-rows-dark", ["[role='dialog']"]);
	await browser.click(row);
	await shown(browser, card);
	await pause(400);
	await closeUpOf(browser, "picker-rows-card-dark", ["[role='dialog']", card]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);

	// A phone: one column, the usage under the list.
	await previewOn(browser, "window");
	await browser.size({ width: 390, height: 844, phone: true });
	await pi.page.open("/?app=pi.coding.app");
	await shown(browser, trigger);
	await browser.click(trigger);
	await shown(browser, card);
	await pause(400);
	await browser.screenshot(shot("picker-phone-dark"));

	noPageErrors(browser);
});
