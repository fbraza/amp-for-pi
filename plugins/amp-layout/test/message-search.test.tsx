// "Search Messages…"' message search (`palette/message-search.ts`) on page stand-ins, over a stand-in of Pi's
// `SessionSearch`: idle with no words, the hits of a query once its debounce passed, only the last of quick queries
// asked, a failure as failed.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { allow, constant, BACKGROUND_CONTEXT as context, type PersonId } from "@earendil-works/pi-roam/v1";
import { type SearchHit, SessionSearch } from "@earendil-works/pi-roam/v1/search";
import { type PageStandIns, pageStandIns, type StandIn } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { useMessageHits } from "../palette/message-search.ts";

/** A hit whose session is titled by `query`. */
const hitOf = (query: string): SearchHit =>
	({
		session: "01s",
		conversation: "main",
		entry: 1,
		role: "user",
		messageAt: 0,
		snippet: `about ${query}`,
		place: { title: `Session on ${query}`, path: [], placement: { kind: "live" } },
	}) as unknown as SearchHit;

/** `SessionSearch`, answering through the stand-ins' `answers` (each call recorded). */
const search: StandIn = {
	serve: (host, calls) => {
		host.serve(
			SessionSearch,
			(params) => ({
				search: (args, ctx) => calls.answer({ contract: SessionSearch.name, params, method: "search", args }, ctx),
			}),
			{ admit: () => constant(allow({ person: "anna" as PersonId })) },
		);
	},
};

let page: PageStandIns;

beforeEach(async () => {
	page = await pageStandIns(
		{
			serve: [search],
			answers: ({ method, args }) => {
				if (method !== "search") return undefined;
				const { query } = args as { query: string };
				if (query === "boom") throw new Error("the index is gone");
				return [hitOf(query)];
			},
		},
		context,
	);
});
afterEach(() => page.close(context));

/** The hook's state as text: its kind, and its hits' titles. */
function Probe({ query }: { readonly query: string }) {
	const hits = useMessageHits(query);
	const titles = hits.kind === "ready" ? hits.hits.map((hit) => hit.place.title).join("|") : "";
	return <output data-hits={hits.kind}>{titles}</output>;
}

const state = () => {
	const output = document.querySelector("[data-hits]");
	return `${output?.getAttribute("data-hits")}:${output?.textContent ?? ""}`;
};
const asked = () =>
	page.log.calls.flatMap(({ method, args }) => (method === "search" ? [(args as { query: string }).query] : []));

it("is idle with no words, asking nothing", async () => {
	page.render(<Probe query="  " />);
	await waitFor(() => assert.equal(state(), "idle:"));
	assert.deepEqual(asked(), []);
});

it("answers a query's hits once typing paused, asking only the last of quick queries", async () => {
	page.render(<Probe query="che" />);
	page.render(<Probe query="check" />);
	page.render(<Probe query="checkout" />);
	await waitFor(() => assert.equal(state(), "loading:"));
	await waitFor(() => assert.equal(state(), "ready:Session on checkout"));
	assert.deepEqual(asked(), ["checkout"]);
	page.render(<Probe query="" />);
	await waitFor(() => assert.equal(state(), "idle:"));
});

it("says a failed search failed", async () => {
	page.render(<Probe query="boom" />);
	await waitFor(() => assert.equal(state(), "failed:"));
});
