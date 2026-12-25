// Plan limits on a page, over Model usage's real hold: a Claude account's five-hour and weekly windows as rows (when
// each starts again, the share used), following the reading live, kept while the page is hidden; no section without
// those windows. The usage is a test source's (`test-kit/usage-source/`), the account a test model provider's.
// roam-test: plugins plugins/amp-layout plugins/model-usage test-kit/usage-source node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { madeProvider, setUsage } from "../../../test-kit/usage.node.ts";
import { AccountLimits } from "../side/plan-limits.tsx";

const HOUR = 3_600_000;

/** A reading: the five-hour window resetting in 2h 14m, the week in 4d 14h, and a model family's week. */
const reading = (fiveHours: number) => {
	const now = Date.now();
	return {
		windows: [
			{
				label: "5-hour limit",
				period: "five_hours" as const,
				used: fiveHours,
				resetsAt: (now + 2.25 * HOUR) as EpochMs,
			},
			{ label: "Weekly limit", period: "week" as const, used: 0.07, resetsAt: (now + 110.5 * HOUR) as EpochMs },
			{ label: "Weekly limit · Opus", period: "week" as const, used: 0.5, resetsAt: null, model: "opus" },
		],
		credits: null,
	};
};

const rows = () =>
	[...document.querySelectorAll("[data-amp-home-limit]")].map((row) => [
		row.getAttribute("data-amp-home-limit"),
		row.textContent ?? "",
	]);

it("shows the account's five-hour and weekly limits, and follows the reading", async () => {
	const page = await componentPage({ as: "owner" });
	const provider = (await madeProvider(page.pi)) as ProviderId;
	await setUsage(reading(0.31));
	page.render(<AccountLimits provider={provider} />);
	await waitFor(() => assert.equal(rows().length, 2));
	assert.match(page.screen.getByRole("heading").textContent ?? "", /^Plan limits$/);
	assert.deepEqual(rows(), [
		["five_hours", "Claude5-hour · resets in 2h 14m31%"],
		["week", "ClaudeWeekly · resets in 4d 14h7%"],
	]);
	await setUsage(reading(0.62));
	await waitFor(() => assert.match(rows()[0]?.[1] ?? "", /62%$/));
});

it("keeps the last reading while the page is hidden", async () => {
	const page = await componentPage({ as: "owner" });
	const provider = (await madeProvider(page.pi)) as ProviderId;
	await setUsage(reading(0.31));
	page.render(<AccountLimits provider={provider} />);
	await waitFor(() => assert.equal(rows().length, 2));
	Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
	document.dispatchEvent(new Event("visibilitychange"));
	await page.loaded();
	assert.equal(rows().length, 2, "still shown");
	Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
	document.dispatchEvent(new Event("visibilitychange"));
	await page.loaded();
	assert.equal(rows().length, 2);
});

it("shows no section without the account's windows", async () => {
	const page = await componentPage({ as: "owner" });
	const provider = (await madeProvider(page.pi)) as ProviderId;
	await setUsage({ windows: [], credits: { remaining: 12, currency: "USD" } });
	page.render(<AccountLimits provider={provider} />);
	await page.loaded();
	assert.equal(document.querySelector('[data-amp-home-section="limits"]'), null);
});
