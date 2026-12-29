// The Activity page the icon strip's Activity opens, over the pictures' made-up 90 days
// (`activity-preview.pictures.ts`), beside the Amp look: the week in tokens and in dollars, the 90 days in both, a
// session's tip under the pointer, the gathering's line, the page in light, and the totals below the chart.

import { it } from "node:test";
import { BROWSER_SKIP, type Browser } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, send, settle, shown } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { GATHERING_KEY } from "../activity-preview.pictures.ts";
import { LOADED, noPageErrors, seed, shot, still, withLook } from "../kit.ts";

/** A selector for the second dot of the first session of three dots or more in the chart's left half, else of two. */
async function busiest(browser: Browser): Promise<string> {
	const session = (await browser.evaluate(
		`(() => { const width = document.querySelector("[data-amp-activity-chart]").getBoundingClientRect().width; const lanes = [...document.querySelectorAll("[data-amp-activity-session]")]; const found = [3, 2].map((least) => lanes.find((lane) => { const dots = lane.querySelectorAll("circle"); return dots.length >= least && dots[0].getBoundingClientRect().left < width / 2; })).find((lane) => lane !== undefined); return found?.getAttribute("data-amp-activity-session"); })()`,
	)) as string;
	return `[data-amp-activity-session="${session}"] circle:nth-of-type(2)`;
}

it("takes pictures of the Activity page", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');

	const pick = async (value: string) => {
		await browser.click(`[data-amp-activity-pick="${value}"]`);
		await browser.wait(
			`document.querySelector('[data-amp-activity-pick="${value}"]').getAttribute("aria-pressed") === "true"`,
		);
	};
	await browser.click("[data-amp-activity-entry]");
	await shown(browser, "[data-coding-app] > main > [data-amp-activity] [data-amp-activity-session]");
	await still(browser, "activity-7d-tokens-dark");
	await pick("cost");
	await still(browser, "activity-7d-cost-dark");
	await pick("90");
	await shown(browser, '[data-amp-activity-range="90"] [data-amp-activity-session]');
	await still(browser, "activity-90d-cost-dark");
	await pick("tokens");
	await still(browser, "activity-90d-tokens-dark");

	// A session under the pointer: its dots lit, the others back, its tip.
	await hover(browser, await busiest(browser));
	await shown(browser, "[data-amp-activity-tip]");
	await pause(300);
	await browser.screenshot(shot("activity-tip-dark"));

	// The totals below the chart.
	await browser.evaluate(`document.querySelector("[data-amp-activity-totals]").scrollIntoView({ block: "end" })`);
	await still(browser, "activity-90d-totals-dark");
	await browser.evaluate(`document.querySelector("[data-amp-activity]").scrollTo(0, 0)`);

	// The gathering under way.
	await browser.evaluate(`localStorage.setItem(${JSON.stringify(GATHERING_KEY)}, '{"done":12,"total":80}')`);
	await pick("14");
	await shown(browser, "[data-amp-activity-gathering]");
	await still(browser, "activity-14d-gathering-dark");
	await browser.evaluate(`localStorage.removeItem(${JSON.stringify(GATHERING_KEY)})`);

	await browser.colorScheme("light");
	await pick("7");
	await settle();
	await still(browser, "activity-7d-tokens-light");
	await pick("90");
	await still(browser, "activity-90d-tokens-light");
	await hover(browser, await busiest(browser));
	await shown(browser, "[data-amp-activity-tip]");
	await pause(300);
	await browser.screenshot(shot("activity-tip-light"));

	noPageErrors(browser);
});
