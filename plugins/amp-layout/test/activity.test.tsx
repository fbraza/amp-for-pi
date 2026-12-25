// The Activity page on a page: the week's days and a lane a session, Tokens and the windows pressed, the totals by
// provider and model, the most first; Cost in dollars; a session's tip under the pointer and the focus; the long
// windows' months and weeks, each window asked from its first day; the gathering's line from the server's own state;
// the page in the coding app's main area, Escape closing it; and how providers and models are named. The usage is the
// test's (`UsageActivity.read` answered: the server has none to give in a page test).
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { setGathering } from "../../../test-kit/activity.node.ts";
import { answered } from "../../../test-kit/page.ts";
import { ActivityModal, ActivityPage, namesOf } from "../activity/activity-page.tsx";
import { daysOf, windowStart } from "../activity/chart.ts";
import type { ActivityView } from "../activity/route.ts";
import { type ActivityRead, UsageActivity } from "../contract.ts";

/** Today at `hour`, `days` days ago. */
const ago = (days: number, hour: number) => {
	const date = new Date();
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days, hour).getTime() as EpochMs;
};

/** Two sessions this week, one forty days ago; Opus most, then Haiku, then a tool's own. */
const READ: ActivityRead = {
	sessions: [
		{
			session: "s-checkout" as SessionId,
			name: "Checkout speed",
			hours: [
				{ hour: ago(2, 11), tokens: 40_000_000, cost: 2.5 },
				{ hour: ago(1, 11), tokens: 16_000_000, cost: 0.65 },
			],
		},
		{
			session: "s-fonts" as SessionId,
			name: "Web fonts",
			hours: [{ hour: ago(0, 9), tokens: 3_000_000, cost: 0.2 }],
		},
		{
			session: "s-old" as SessionId,
			name: "Old migration",
			hours: [{ hour: ago(40, 9), tokens: 1_000_000, cost: 0.1 }],
		},
	],
	models: [
		{ provider: "anthropic", model: "claude-opus-5-5", tokens: 52_000_000, cost: 3.0 },
		{ provider: "anthropic", model: "claude-haiku-5-5", tokens: 8_000_000, cost: 0.4 },
		{ provider: "tools", model: "generate_images", tokens: 0, cost: 0.05 },
	],
};

/** The page in a view of its own, the reads it asked for kept. */
async function opened(start: ActivityView = { range: 7, measure: "tokens" }) {
	const page = await componentPage({ as: "owner" });
	const asked = answered<{ since: number }, ActivityRead>(page, UsageActivity, "read", () => READ);
	function Harness() {
		const [view, setView] = useState(start);
		return <ActivityPage onView={setView} view={view} />;
	}
	page.render(<Harness />);
	await waitFor(() => assert.ok(document.querySelector("[data-amp-activity-session]"), "the lanes"));
	return { page, asked };
}

const texts = (selector: string) => [...document.querySelectorAll(selector)].map((each) => each.textContent ?? "");
const pressed = () => texts("[data-amp-activity-pick][aria-pressed='true']");

it("draws the week: its days, a lane a session in it, Tokens and 7d pressed, the totals the most first", async () => {
	const { page, asked } = await opened();
	assert.equal(document.querySelectorAll("[data-amp-activity-chart] [data-amp-activity-session]").length, 2);
	assert.deepEqual(pressed(), ["Tokens", "7d"]);
	assert.equal(asked[0]?.since, windowStart(Date.now(), 7));
	assert.equal(texts("[data-amp-activity-total]")[0], "60M Total Tokens");
	assert.match(document.querySelector("[data-amp-activity-totals]")?.textContent ?? "", /in the last 7 days/);
	// No usable account in the page's Pi: the provider by its kind, the models by their ids; a tool's dollars only.
	assert.deepEqual(texts("[data-amp-activity-totals] dt"), ["Anthropic", "claude-opus-5-5", "claude-haiku-5-5"]);
	assert.deepEqual(texts("[data-amp-activity-totals] dd"), ["60.00M tokens", "52.00M tokens", "8.00M tokens"]);
	assert.deepEqual(page.errors, []);
});

it("measures in dollars with Cost, the dots and the totals alike", async () => {
	const { page } = await opened();
	await page.user.click(page.screen.getByRole("button", { name: "Cost" }));
	await waitFor(() => assert.deepEqual(pressed(), ["Cost", "7d"]));
	assert.equal(texts("[data-amp-activity-total]")[0], "$3.45 Total Cost");
	assert.deepEqual(texts("[data-amp-activity-totals] dt"), [
		"Anthropic",
		"Tools",
		"claude-opus-5-5",
		"claude-haiku-5-5",
		"generate_images",
	]);
	assert.deepEqual(texts("[data-amp-activity-totals] dd"), ["$3.40", "$0.05", "$3.00", "$0.40", "$0.05"]);
});

it("names a session under the pointer, with what it spent and when, the others stepping back", async () => {
	const { page } = await opened();
	await page.loaded();
	const lane = document.querySelector<SVGGElement>('[data-amp-activity-session="s-checkout"] circle');
	assert.ok(lane !== null, "the session's dot");
	await page.user.hover(lane);
	const tip = await waitFor(() => {
		const found = document.querySelector("[data-amp-activity-tip]");
		assert.ok(found !== null, "the tip");
		return found;
	});
	const text = tip.textContent ?? "";
	assert.match(text, /^Checkout speed56M tokens · \$3\.15/);
	assert.match(text, / at 11 AM – .* at 12 PM$/);
	assert.equal(document.querySelector('[data-amp-activity-session="s-checkout"]')?.hasAttribute("data-lit"), true);
	await page.user.hover(page.screen.getByRole("heading", { name: "Activity" }));
	await waitFor(() => assert.equal(document.querySelector("[data-amp-activity-tip]"), null));
});

it("names a session reached by the keyboard too", async () => {
	const { page } = await opened();
	await page.loaded();
	const lane = document.querySelector<SVGGElement>('[data-amp-activity-session="s-fonts"]');
	assert.match(lane?.getAttribute("aria-label") ?? "", /^Web fonts, 3M tokens · \$0\.20, /);
	lane?.focus();
	await waitFor(() => assert.match(texts("[data-amp-activity-tip]")[0] ?? "", /^Web fonts/));
});

it("shows the long windows by months and weeks, each window asked from its first day", async () => {
	const { page, asked } = await opened();
	await page.user.click(page.screen.getByRole("button", { name: "Last 90 days" }));
	await waitFor(() => assert.deepEqual(pressed(), ["Tokens", "90d"]));
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-activity-session]").length, 3));
	assert.equal(asked.at(-1)?.since, windowStart(Date.now(), 90));
	const months = texts("[data-amp-activity-chart] [class*='month']").filter((each) => each.trim().length > 0);
	assert.ok(months.length >= 3 && months.length <= 4, `three or four months named: ${months.join(", ")}`);
	// Each Monday's header and day line.
	const mondays = daysOf(Date.now(), 90, "en-US").filter(({ weekStart }) => weekStart).length;
	assert.equal(document.querySelectorAll("[data-amp-activity-chart] [data-week]").length, 2 * mondays);
	assert.match(document.querySelector("[data-amp-activity-totals]")?.textContent ?? "", /in the last 90 days/);
});

it("says how far the history's gathering is, as the server reports it", async () => {
	const { page } = await opened();
	await setGathering({ done: 12, total: 80 });
	const line = await page.screen.findByText("Gathering history… 12 of 80 sessions");
	assert.ok(line.closest("[data-amp-activity-gathering]") !== null, "the gathering's line");
	await setGathering(null);
	await waitFor(() => assert.equal(document.querySelector("[data-amp-activity-gathering]"), null));
});

it("draws in the coding app's main area where there is one, and closes with Escape", async () => {
	const page = await componentPage({ as: "owner" });
	answered<{ since: number }, ActivityRead>(page, UsageActivity, "read", () => READ);
	const route = { value: { range: 7, measure: "tokens" } as const, inner: [], go: () => {}, replace: () => {} };
	let closed = 0;
	page.render(
		<div data-coding-app="desktop">
			<main />
			<ActivityModal close={() => closed++} route={route} />
		</div>,
	);
	await waitFor(() => assert.ok(document.querySelector("[data-coding-app] > main > [data-amp-activity]"), "in main"));
	await page.loaded();
	await page.user.click(page.screen.getByRole("button", { name: "Cost" }));
	await page.user.keyboard("{Escape}");
	assert.equal(closed, 1);
});

it("names a provider by its one account of the kind, else the kind, and a model by its name", async () => {
	const model = (id: string, name: string) => ({ model: id, name }) as ProviderRows["models"][number];
	const account = (provider: string, name: string, providerName: string, models: ProviderRows["models"]) =>
		({ provider, name, providerName, models }) as unknown as ProviderRows;
	const one = namesOf(
		[
			account("p1", "Claude Max", "Anthropic", [model("claude-opus-5-5", "Claude Opus 5.5")]),
			account("p2", "Radius (Earendil)", "Radius", []),
		],
		"Tools",
	);
	assert.equal(one.provider("anthropic"), "Claude Max");
	assert.equal(one.provider("radius"), "Radius (Earendil)");
	assert.equal(one.provider("openai"), "OpenAI");
	assert.equal(one.provider("tools"), "Tools");
	assert.equal(one.model("anthropic", "claude-opus-5-5"), "Claude Opus 5.5");
	// Billed by Radius, named by any account listing it.
	assert.equal(one.model("radius", "claude-opus-5-5"), "Claude Opus 5.5");
	assert.equal(one.model("anthropic", "claude-unknown"), "claude-unknown");
	const two = namesOf(
		[account("p1", "Claude Max", "Anthropic", []), account("p3", "Work key", "Anthropic", [])],
		"Tools",
	);
	assert.equal(two.provider("anthropic"), "Anthropic");
});
