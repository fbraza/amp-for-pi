// "Search Messages… <query>": the person's message search (`SessionSearch`, `@earendil-works/pi-roam/v1/search`), held
// only while the palette shows its hits for a query, as Pi's own message search holds it: a newer query supersedes one
// on its way (200 ms after the last keystroke), a cleared query lets the hold go.
import { withAbortSignal } from "@earendil-works/pi-roam/v1";
import { type SearchHit, SessionSearch } from "@earendil-works/pi-roam/v1/search";
import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";

const PARAMS = {};
const NO_READ = [] as const;
/** At most this many hits, Pi's own. */
const LIMIT = 36;
const DEBOUNCE_MS = 200;

/** The search's state for one query: idle (none), on its way, failed, or its hits. */
export type Hits =
	| { readonly kind: "idle" | "loading" | "failed" }
	| { readonly kind: "ready"; readonly hits: readonly SearchHit[] };

/** The hits of `query` (trimmed); idle for none. */
export function useMessageHits(query: string): Hits {
	const wanted = query.trim();
	const hold = useHeld(SessionSearch, wanted === "" ? undefined : PARAMS, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const search = held?.plain.search;
	const { overlap } = useAction(held);
	const run = useEffectEvent(overlap);
	const [answer, setAnswer] = useState<{ readonly query: string; readonly hits: Hits }>();
	useEffect(() => {
		if (wanted === "" || search === undefined) return;
		const abort = new AbortController();
		const timer = setTimeout(() => {
			void run((ctx) => search({ query: wanted, limit: LIMIT }, withAbortSignal(abort.signal, ctx))).then((done) => {
				if (abort.signal.aborted) return;
				setAnswer({
					query: wanted,
					hits: done.kind === "done" ? { kind: "ready", hits: done.value } : { kind: "failed" },
				});
			});
		}, DEBOUNCE_MS);
		return () => {
			clearTimeout(timer);
			abort.abort();
		};
	}, [wanted, search]);
	if (wanted === "") return { kind: "idle" };
	if (hold.kind === "loading") return { kind: "loading" };
	if (hold.kind !== "ready") return { kind: "failed" };
	return answer?.query === wanted ? answer.hits : { kind: "loading" };
}
