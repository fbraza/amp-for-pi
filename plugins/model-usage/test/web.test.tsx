// The page's hooks (`contract.web.ts`) on a page: `useWeeklyUsage` shows the line `weeklyUsage` picks from the provider's
// usage as the server serves it, follows it live, shows none for an account no source knows, and none for a reader the
// server refuses; `useProviderUsage` tells a failed read's words. The usage is a test source's (`test-kit/usage-source/`), the accounts test model providers'.
// roam-test: plugins test-kit/usage-source node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider

import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { failUsage, madeProvider, setUsage } from "../../../test-kit/usage.node.ts";
import type { UsageReading } from "../contract.server.ts";
import { ProviderUsage } from "../contract.ts";
import { useProviderUsage, useWeeklyUsage } from "../contract.web.ts";

const USAGE: UsageReading = {
	windows: [
		{ label: "Weekly limit", period: "week", used: 0.05, resetsAt: 1_000 as EpochMs },
		{ label: "Weekly limit · Opus", period: "week", used: 0.3, resetsAt: 1_000 as EpochMs, model: "opus" },
	],
	credits: null,
};

/** The line as text: the window's label and share, the credits, or "none". */
function Line({ provider, family }: { readonly provider: ProviderId; readonly family?: string }) {
	const line = useWeeklyUsage(provider, family);
	const text =
		line === undefined
			? "none"
			: line.kind === "window"
				? `${line.window.label} ${Math.round(line.window.used * 100)}%`
				: `${line.credits.remaining} ${line.credits.currency}`;
	return <p data-line={family ?? "account"}>{text}</p>;
}

/** The usage as the hook answers it: not there (loading, off, refused), no source, or read. */
function Raw({ provider }: { readonly provider: ProviderId }) {
	const usage = useProviderUsage(provider);
	const read = usage?.error ?? "read";
	return <p data-line="raw">{usage === undefined ? "not there" : usage === null ? "no source" : read}</p>;
}

/** A page of a Viewer of Team, and a model provider there. */
async function opened(): Promise<{ readonly page: ComponentPage; readonly claude: ProviderId }> {
	const page = await componentPage({ as: "viewer" });
	return { page, claude: (await madeProvider(page.team)) as ProviderId };
}

/** The text of the line for `family` once it reads `text`. */
async function shows(at: ComponentPage, family: string, text: string) {
	await waitFor(() =>
		assert.equal(at.screen.getByText(text, { selector: `[data-line="${family}"]` }).textContent, text),
	);
}

it("shows the family's weekly window, else the account's, and follows the usage live", async () => {
	const { page: at, claude } = await opened();
	await setUsage(USAGE);
	at.render(
		<>
			<Line provider={claude} family="opus" />
			<Line provider={claude} family="sonnet" />
		</>,
	);
	await shows(at, "opus", "Weekly limit · Opus 30%");
	await shows(at, "sonnet", "Weekly limit 5%");
	await setUsage({ windows: [], credits: { remaining: 12.4, currency: "USD" } });
	await shows(at, "opus", "12.4 USD");
});

it("shows no line for an account no source knows", async () => {
	const { page: at, claude } = await opened();
	at.render(
		<>
			<Raw provider={claude} />
			<Line provider={claude} />
		</>,
	);
	await shows(at, "raw", "no source");
	await shows(at, "account", "none");
	// The line and the raw usage share the page's one hold.
	assert.equal(at.frames.holds().filter(({ contract }) => contract === ProviderUsage.name).length, 1);
});

it("tells a failed read's words, with no figures and no line", async () => {
	const { page: at, claude } = await opened();
	await failUsage("Anthropic refused the sign-in: sign in to the Anthropic provider again");
	at.render(
		<>
			<Raw provider={claude} />
			<Line provider={claude} />
		</>,
	);
	await shows(at, "raw", "Anthropic refused the sign-in: sign in to the Anthropic provider again");
	await shows(at, "account", "none");
	await setUsage(USAGE);
	await shows(at, "raw", "read");
	await shows(at, "account", "Weekly limit 5%");
});

it("shows no line to a reader the server refuses", async () => {
	const { page: at, claude } = await opened();
	await setUsage(USAGE);
	// In Pi, where a Viewer of Team has no role.
	const refused = (await madeProvider(at.pi)) as ProviderId;
	at.render(
		<>
			<Line provider={refused} family="refused" />
			<Line provider={claude} family="opus" />
		</>,
	);
	await shows(at, "opus", "Weekly limit · Opus 30%");
	await shows(at, "refused", "none");
});
