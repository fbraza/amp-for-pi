// "Search Messages…"' message search (`palette/message-search.ts`) on a page, Pi's
// `SessionSearch` answered by the test (an index of messages is a worker's to fill): idle with no words, the hits of a query once its debounce passed, only the last of quick queries
// asked, a failure as failed.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type SearchHit, SessionSearch } from "@earendil-works/pi-roam/v1/search";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { answered } from "../../../test-kit/page.ts";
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

let page: ComponentPage;
/** The queries the page asked. */
let searched: readonly { readonly query: string }[];

beforeEach(async () => {
	page = await componentPage();
	searched = answered(page, SessionSearch, "search", ({ query }: { readonly query: string }) => {
		if (query === "boom") throw new Error("the index is gone");
		return [hitOf(query)];
	});
});

/** The hook's state as text: its kind, and its hits' titles. */
function Probe({ query }: { readonly query: string }) {
	const hits = useMessageHits(query);
	const titles = hits.kind === "ready" ? hits.hits.map((hit) => hit.place.title).join("|") : "";
	return (
		<output data-hits={hits.kind} data-query={query}>
			{titles}
		</output>
	);
}

const state = () => {
	const output = document.querySelector("[data-hits]");
	return `${output?.getAttribute("data-hits")}:${output?.textContent ?? ""}`;
};
const asked = () => searched.map(({ query }) => query);

it("is idle with no words, asking nothing", async () => {
	page.render(<Probe query="  " />);
	await waitFor(() => assert.equal(state(), "idle:"));
	assert.deepEqual(asked(), []);
});

it("answers a query's hits once typing paused, asking only the last of quick queries", async () => {
	// The search held: from here on each query starts its wait as it is drawn.
	page.render(<Probe query="cart" />);
	await waitFor(() => assert.equal(state(), "ready:Session on cart"));
	// Each one drawn before the next, as a person types: renders in a row would be one.
	for (const query of ["che", "check", "checkout"]) {
		page.render(<Probe query={query} />);
		await waitFor(() => assert.ok(document.querySelector(`[data-query="${query}"]`) !== null, query));
	}
	await waitFor(() => assert.equal(state(), "loading:"));
	await waitFor(() => assert.equal(state(), "ready:Session on checkout"));
	assert.deepEqual(asked(), ["cart", "checkout"]);
	page.render(<Probe query="" />);
	await waitFor(() => assert.equal(state(), "idle:"));
});

it("says a failed search failed", async () => {
	page.render(<Probe query="boom" />);
	await waitFor(() => assert.equal(state(), "failed:"));
});
