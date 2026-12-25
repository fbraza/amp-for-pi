// The switches in Cmd+K, through the real menu: each part's command opens Off and On, the current one checked, and a
// pick writes the person's switch.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import web from "../web.tsx";

let page: PageStandIns;

beforeEach(async () => {
	localStorage.clear();
	page = await pageStandIns(
		{ builtIns: ["commands", "preferences", "things"], facets: [{ name: "fbraza.amp-look", facet: web }] },
		context,
	);
	page.render(<main />);
});
afterEach(() => page.close(context));

const look = (): string | undefined => document.documentElement.dataset.ampLook;

it("turns each part on and off from Cmd+K", async () => {
	const { screen, user } = page;
	for (const [title, word] of [
		["Amp shapes", "shapes"],
		["Amp colors and type", "skin shapes"],
	] as const) {
		await user.keyboard("{Control>}k{/Control}");
		await user.keyboard(title);
		await user.click(await screen.findByRole("option", { name: title }));
		await user.click(await screen.findByRole("option", { name: "On" }));
		await waitFor(() => assert.equal(look(), word));
	}
	await user.keyboard("{Control>}k{/Control}");
	await user.keyboard("Amp look");
	await user.click(await screen.findByRole("option", { name: "Amp shapes" }));
	await user.click(await screen.findByRole("option", { name: "Off" }));
	await waitFor(() => assert.equal(look(), "skin"));
	assert.deepEqual(page.errors, []);
});
