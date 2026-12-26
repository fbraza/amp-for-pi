// The Activity page on a page: the week's lanes, a session each, Tokens and 7d pressed and the total, from a read asked
// from the window's first day; a session's tip at the keyboard's focus; the 90 days read again from their first day;
// and how providers and models are named. The usage is the test's (`UsageActivity.read` answered: the server has none
// to give in a page test). The pictures show the rest (Cost, the tip under the pointer, the long windows' header, the
// gathering's line, the page in the coding app's main area).
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { answered } from "../../../test-kit/page.ts";
import { ActivityPage, namesOf } from "../activity/activity-page.tsx";
import { windowStart } from "../activity/chart.ts";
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

it("reads each window from its first day, and names a session at the keyboard's focus", async () => {
	const { page, asked } = await opened();
	assert.equal(document.querySelectorAll("[data-amp-activity-chart] [data-amp-activity-session]").length, 2);
	assert.deepEqual(pressed(), ["Tokens", "7d"]);
	assert.equal(asked[0]?.since, windowStart(Date.now(), 7));
	assert.equal(texts("[data-amp-activity-total]")[0], "60M Total Tokens");
	assert.match(document.querySelector("[data-amp-activity-totals]")?.textContent ?? "", /in the last 7 days/);
	await page.loaded();
	const lane = document.querySelector<SVGGElement>('[data-amp-activity-session="s-fonts"]');
	assert.match(lane?.getAttribute("aria-label") ?? "", /^Web fonts, 3M tokens · \$0\.20, /);
	lane?.focus();
	await waitFor(() => assert.match(texts("[data-amp-activity-tip]")[0] ?? "", /^Web fonts/));
	await page.user.click(page.screen.getByRole("button", { name: "Last 90 days" }));
	await waitFor(() => assert.deepEqual(pressed(), ["Tokens", "90d"]));
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-activity-session]").length, 3));
	assert.equal(asked.at(-1)?.since, windowStart(Date.now(), 90));
	assert.deepEqual(page.errors, []);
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
	assert.equal(one.provider("tools"), "Tools");
	// Billed by Radius, named by any account listing it.
	assert.equal(one.model("radius", "claude-opus-5-5"), "Claude Opus 5.5");
	const two = namesOf(
		[account("p1", "Claude Max", "Anthropic", []), account("p3", "Work key", "Anthropic", [])],
		"Tools",
	);
	assert.equal(two.provider("anthropic"), "Anthropic");
});
