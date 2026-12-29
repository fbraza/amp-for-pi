// The Activity page's place in the address: a modal route of Pi's (`?modal=fbraza.amplayout.activity`), so it opens
// over whatever the page shows, is one step of the history (Back closes it, a reload and a copied link show it again)
// and any step elsewhere (a session, Settings, home) closes it. Its piece is the window and the measure (`/90d/cost`);
// none is the last week in tokens. The page itself draws in the coding app's main area (`activity-page.tsx`).
import { useModalRouteView } from "@earendil-works/pi-roam/v1/web/kit";
import { ampLayoutWeb } from "../shared/web-plugin.ts";
import { type Measure, RANGES, type Range } from "./chart.ts";

export const ActivityRoute = ampLayoutWeb.modalRoute("activity");

/** What the page shows: its window, in days, and its measure. */
export type ActivityView = { readonly range: Range; readonly measure: Measure };

export const DEFAULT_VIEW: ActivityView = { range: 7, measure: "tokens" };

const rangeOf = (segment: string | undefined): Range | undefined => RANGES.find((range) => segment === `${range}d`);

/** The piece's shape: `[]`, `[<range>d]` or `[<range>d, cost]`. */
export const activityRoute = {
	parse: (segments: readonly string[]) => {
		if (segments.length === 0) return { value: DEFAULT_VIEW, inner: [] };
		const [first, second, ...rest] = segments;
		const range = rangeOf(first);
		if (range === undefined || rest.length > 0) return undefined;
		if (second === undefined) return { value: { range, measure: "tokens" as const }, inner: [] };
		return second === "cost" ? { value: { range, measure: "cost" as const }, inner: [] } : undefined;
	},
	format: ({ range, measure }: ActivityView): readonly string[] =>
		measure === "cost" ? [`${range}d`, "cost"] : range === DEFAULT_VIEW.range ? [] : [`${range}d`],
};

/** Whether the Activity page shows now. */
export function useActivityShown(): boolean {
	const shown = useModalRouteView();
	return shown.kind === "modal-route" && shown.modalRoute.id === ActivityRoute;
}
