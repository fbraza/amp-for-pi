// The switches in Cmd+K, through the real menu: each part's command opens Off and On, the current one checked, and a
// pick writes the person's switch.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { MOD } from "../../../test-kit/page.ts";

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
	page.render(<main />);
	await page.loaded();
});

/** Opens Cmd+K, the last pick's menu gone, and types `query` once its field takes the keys. */
async function searched(query: string): Promise<void> {
	await waitFor(() => assert.ok(page.screen.queryByRole("combobox") === null, "no menu open"));
	await page.user.keyboard(`${MOD.down}k${MOD.up}`);
	await waitFor(() => assert.ok(document.activeElement?.matches("[role=combobox]"), "the menu's field focused"));
	await page.user.keyboard(query);
}

const look = (): string | undefined => document.documentElement.dataset.ampLook;

it("turns each part on and off from Cmd+K", async () => {
	const { screen, user } = page;
	for (const [title, word] of [
		["Amp shapes", "shapes icons"],
		["Amp colors and type", "skin shapes icons"],
	] as const) {
		await searched(title);
		await user.click(await screen.findByRole("option", { name: title }));
		await user.click(await screen.findByRole("option", { name: "On" }));
		await waitFor(() => assert.equal(look(), word));
	}
	for (const [title, word] of [
		["Amp shapes", "skin icons"],
		["Amp icons", "skin"],
	] as const) {
		await searched("Amp look");
		await user.click(await screen.findByRole("option", { name: title }));
		await user.click(await screen.findByRole("option", { name: "Off" }));
		await waitFor(() => assert.equal(look(), word));
	}
	assert.deepEqual(page.errors, []);
});
