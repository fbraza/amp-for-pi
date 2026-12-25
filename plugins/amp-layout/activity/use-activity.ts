// The Activity page's data: the server's answer for the window shown (`UsageActivity.read`), kept per window while the
// page shows, so switching back is at once; read again every minute while the page is in view, and as the history's
// gathering moves on (so older sessions fill in as they are read), and the gathering's progress (`null`: none).
import { epochOf } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo, useState } from "react";
import { type ActivityRead, type Gathering, UsageActivity } from "../contract.ts";
import { type Range, windowStart } from "./chart.ts";
import { activityPreview } from "./preview.ts";

/** What the page shows of a window: loading, failed (why), or the answer; with `now`, the time it was asked at. */
export type ActivityShown =
	| { readonly kind: "loading" }
	| { readonly kind: "failed"; readonly error: string }
	| { readonly kind: "ready"; readonly read: ActivityRead; readonly now: number };

const READ = ["gathering"] as const;
const MINUTE = 60_000;
const NO_PARAMS = {};

/** The activity of the last `range` days, and the gathering's progress. */
export function useActivity(range: Range): { readonly shown: ActivityShown; readonly gathering: Gathering | null } {
	const preview = activityPreview();
	const hold = useHeld(UsageActivity, preview === undefined ? NO_PARAMS : undefined, READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const gathering = preview?.gathering ?? held?.data.gathering ?? null;
	const { overlap } = useAction(held);
	const [answers, setAnswers] = useState<ReadonlyMap<Range, ActivityShown>>(new Map());
	// The gathering's progress, as a key: each step reads the window again.
	const step = gathering === null ? "" : `${gathering.done}/${gathering.total}`;
	useEffect(() => {
		let gone = false;
		const set = (shown: ActivityShown) => {
			if (!gone) setAnswers((before) => new Map(before).set(range, shown));
		};
		const read = () => {
			if (document.visibilityState !== "visible") return;
			const now = Date.now();
			const since = windowStart(now, range);
			if (preview !== undefined) return set({ kind: "ready", read: preview.read(since, now), now });
			if (held === undefined) return;
			void overlap((ctx) => held.plain.read({ since: epochOf(since) }, ctx)).then((result) => {
				if (result.kind === "done") set({ kind: "ready", read: result.value, now });
				else set({ kind: "failed", error: result.error });
			});
		};
		void step;
		read();
		const timer = setInterval(read, MINUTE);
		document.addEventListener("visibilitychange", read);
		return () => {
			gone = true;
			clearInterval(timer);
			document.removeEventListener("visibilitychange", read);
		};
	}, [held, overlap, preview, range, step]);
	const failed = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? (hold.why ?? "") : undefined;
	return useMemo(() => {
		const answer = answers.get(range);
		if (answer !== undefined) return { shown: answer, gathering };
		return { shown: failed === undefined ? LOADING : { kind: "failed", error: failed }, gathering };
	}, [answers, range, failed, gathering]);
}

const LOADING: ActivityShown = { kind: "loading" };
