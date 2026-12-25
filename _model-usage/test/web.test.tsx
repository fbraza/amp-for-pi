// The page's hooks (`contract.web.ts`) on page stand-ins: `useWeeklyUsage` shows the line `weeklyUsage` picks from the
// provider's usage as the server serves it, follows it live, shows none for an account no source knows, and none for
// a reader the server refuses. The server is the test's: a stand-in `ProviderUsage` whose usage the case sets, and
// who it admits.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { allow, constant, BACKGROUND_CONTEXT as context, deny, type EpochMs } from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { ProviderUsage, type Usage } from "../core/contract.ts";
import { useProviderUsage, useWeeklyUsage } from "../core/contract.web.ts";

const pi = ids.workspace("pi");
const CLAUDE = "provider-claude" as ProviderId;
const REFUSED = "provider-refused" as ProviderId;

const USAGE: Usage = {
	windows: [
		{ label: "Weekly limit", period: "week", used: 0.05, resetsAt: 1_000 as EpochMs },
		{ label: "Weekly limit · Opus", period: "week", used: 0.3, resetsAt: 1_000 as EpochMs, model: "opus" },
	],
	credits: null,
	readAt: 0 as EpochMs,
	error: null,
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
	return <p data-line="raw">{usage === undefined ? "not there" : usage === null ? "no source" : "read"}</p>;
}

let page: PageStandIns | undefined;
afterEach(() => page?.close(context));

/** A page on a stand-in server whose `ProviderUsage` answers `usage` for every provider but `REFUSED`. */
async function opened(usage: Usage | null) {
	const value = standInValue<Usage | null>(usage);
	page = await pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Pi" },
			serve: [
				{
					serve: (host) =>
						host.serve(ProviderUsage, (_params, _principal, _admitted, self) => ({ usage: value.watch(self) }), {
							admit: ({ provider }) =>
								constant(
									provider === REFUSED ? deny("model usage: you may not read this model provider") : allow({}),
								),
						}),
				},
			],
		},
		context,
	);
	return { page, value };
}

/** The text of the line for `family` once it reads `text`. */
async function shows(at: PageStandIns, family: string, text: string) {
	await waitFor(() =>
		assert.equal(at.screen.getByText(text, { selector: `[data-line="${family}"]` }).textContent, text),
	);
}

it("shows the family's weekly window, else the account's, and follows the usage live", async () => {
	const { page: at, value } = await opened(USAGE);
	at.render(
		<>
			<Line provider={CLAUDE} family="opus" />
			<Line provider={CLAUDE} family="sonnet" />
		</>,
	);
	await shows(at, "opus", "Weekly limit · Opus 30%");
	await shows(at, "sonnet", "Weekly limit 5%");
	value.set({ ...USAGE, windows: [], credits: { remaining: 12.4, currency: "USD" } });
	await shows(at, "opus", "12.4 USD");
});

it("shows no line for an account no source knows", async () => {
	const { page: at } = await opened(null);
	at.render(
		<>
			<Raw provider={CLAUDE} />
			<Line provider={CLAUDE} />
		</>,
	);
	await shows(at, "raw", "no source");
	await shows(at, "account", "none");
	// The line and the raw usage share the page's one hold.
	assert.equal(at.frames.holds().filter(({ contract }) => contract === ProviderUsage.name).length, 1);
});

it("shows no line to a reader the server refuses", async () => {
	const { page: at } = await opened(USAGE);
	at.render(
		<>
			<Line provider={REFUSED} family="refused" />
			<Line provider={CLAUDE} family="opus" />
		</>,
	);
	await shows(at, "opus", "Weekly limit · Opus 30%");
	await shows(at, "refused", "none");
});
