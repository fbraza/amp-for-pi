// The picker's usage line on a page (`UsageShown`): a window's label by its period, the credits, and a read that
// failed: its words alone, or under an earlier read's figures with their time, marked as not the account's now.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { UsageShown } from "../picker/model-card.tsx";
import { timeWords, type WeeklyUsage } from "../picker/usage.ts";

const ERROR = "Anthropic refused the sign-in: sign in to the Anthropic provider again";
const DAY = 86_400_000;

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
});

/** The lines drawn for `usages`, each under its name: their elements once all are there. */
async function drawn<Name extends string>(
	usages: Readonly<Record<Name, WeeklyUsage>>,
): Promise<Record<Name, HTMLElement>> {
	const names = Object.keys(usages) as Name[];
	page.render(
		<div>
			{names.map((name) => (
				<div data-case={name} key={name}>
					<UsageShown usage={usages[name]} />
				</div>
			))}
		</div>,
	);
	const line = (name: Name) => document.querySelector<HTMLElement>(`[data-case="${name}"] [data-amp-usage]`);
	await waitFor(() =>
		assert.deepEqual(
			names.filter((name) => line(name) === null),
			[],
			"every line drawn",
		),
	);
	return Object.fromEntries(names.map((name) => [name, line(name)])) as Record<Name, HTMLElement>;
}

it("names a window by its period, a week's without one", async () => {
	const lines = await drawn({
		amp: { kind: "window", used: 0.05, resetsAt: Date.now() + 5 * DAY + 19.5 * 3_600_000 },
		week: { kind: "window", used: 0.25, resetsAt: null, period: "week" },
		month: { kind: "window", used: 0.25, resetsAt: null, period: "month" },
		day: { kind: "window", used: 0.25, resetsAt: null, period: "day" },
		five: { kind: "window", used: 0.25, resetsAt: null, period: "five_hours" },
	});
	// The label and the figures: the line's head, over its bar.
	const head = (line: HTMLElement) => line.firstElementChild?.textContent;
	assert.equal(lines.amp.getAttribute("data-amp-usage"), "window");
	assert.equal(head(lines.amp), "Weekly limit95% left · resets in 5d 19h");
	assert.equal(lines.amp.hasAttribute("data-stale"), false);
	assert.equal(lines.amp.querySelector("[data-amp-usage-stale]") === null, true, "no stale note");
	assert.equal(head(lines.week), "Weekly limit75% left");
	assert.equal(head(lines.month), "Monthly limit75% left");
	assert.equal(head(lines.day), "Daily limit75% left");
	assert.equal(head(lines.five), "5-hour limit75% left");
});

it("shows an earlier read's figures as of its time, beside the failure's words", async () => {
	const readAt = Date.now() - 6 * 60_000;
	const stale = { error: ERROR, readAt };
	const words = `As of ${timeWords(readAt)} · ${ERROR}`;
	const lines = await drawn({
		window: { kind: "window", used: 0.05, resetsAt: null, period: "week", stale },
		credits: { kind: "credits", remaining: 12.4, currency: "USD", stale },
		fresh: { kind: "credits", remaining: 12.4, currency: "USD" },
	});
	assert.equal(lines.window.hasAttribute("data-stale"), true);
	assert.equal(lines.window.querySelector("[data-amp-usage-stale]")?.textContent, words);
	// A meter's children are presentational: its value's words say it too.
	assert.equal(lines.window.getAttribute("aria-valuetext"), `95% left · ${words}`);
	assert.equal(lines.credits.getAttribute("data-amp-usage"), "credits");
	assert.equal(lines.credits.querySelector("[data-amp-usage-stale]")?.textContent, words);
	assert.match(lines.fresh.textContent ?? "", /12\.40.* credits left$/);
	assert.equal(lines.fresh.querySelector("[data-amp-usage-stale]") === null, true, "no stale note");
});

it("shows a failure's words alone when there are no figures", async () => {
	const { failed } = await drawn({ failed: { kind: "failed", error: ERROR } });
	assert.equal(failed.getAttribute("data-amp-usage"), "failed");
	assert.equal(failed.textContent, `Usage not read: ${ERROR}`);
});
