// A row's pull requests on page stand-ins, over a stand-in of `SessionPulls` holding one that is due: the page asks
// for a read once it shows it, and again when the page shows again; once the server answers `refused` (a Viewer, whose
// machine rule forbids `gh` there) it asks no more while the pull requests stay as they are.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import {
	allow,
	constant,
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	ordered,
	type SessionId,
} from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns, type StandIn, standInRows } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { Pull, SessionPulls } from "../contract.ts";
import { PullLinks } from "../threads/pull-links.tsx";

const SESSION = "s1" as SessionId;

/** One open pull request, never read yet: due. */
const rows = standInRows("pulls", ordered(Pull, { key: ["url"] }), [
	{
		url: "https://github.com/fbraza/amp-for-pi/pull/7",
		repo: "fbraza/amp-for-pi",
		number: 7,
		title: "",
		state: "open" as const,
		syncedAt: 0 as EpochMs,
	},
]);

/** `SessionPulls` for the session: its rows, `refresh` answered as the test says. */
const pulls: StandIn = {
	serve: (host, calls) => {
		rows.serve(host);
		host.serve(
			SessionPulls,
			(params, _principal, _admitted, self) => ({
				pulls: rows.list(self, "pulls").value,
				found: () => Promise.reject(new Error("not served")),
				refresh: (args, ctx) => calls.answer({ contract: SessionPulls.name, params, method: "refresh", args }, ctx),
			}),
			{ admit: () => constant(allow({})) },
		);
	},
};

let page: PageStandIns | undefined;
afterEach(() => page?.close(context));

/** The page showing the row's pull requests, each refresh answered `{ refused }`. */
async function shown(refused: boolean): Promise<PageStandIns> {
	page = await pageStandIns(
		{
			serve: [pulls],
			answers: ({ method }) => (method === "refresh" ? { refused } : undefined),
		},
		context,
	);
	page.render(<PullLinks session={SESSION} />);
	return page;
}

const refreshes = (on: PageStandIns): number => on.log.calls.filter((call) => call.method === "refresh").length;

/** The page shown again (as after another tab), which asks for what is due. */
async function showAgain(): Promise<void> {
	document.dispatchEvent(new Event("visibilitychange"));
	await new Promise((resolve) => setTimeout(resolve, 50));
}

it("asks again for a due pull request each time the page shows again", async () => {
	const on = await shown(false);
	await waitFor(() => assert.equal(refreshes(on), 1));
	await showAgain();
	await waitFor(() => assert.equal(refreshes(on), 2));
});

it("asks no more once the server answers refused", async () => {
	const on = await shown(true);
	await waitFor(() => assert.equal(refreshes(on), 1));
	await showAgain();
	await showAgain();
	assert.equal(refreshes(on), 1, "no second ask");
});
