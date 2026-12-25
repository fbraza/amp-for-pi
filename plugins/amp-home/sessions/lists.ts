// The sessions the home page shows, by section (`sections.ts`): Needs you, Working now and Earlier. Three lists of
// every session below the Pi the reader sees: the Amp layout's working ones (`WorkingSessions`), the plugin's failed
// and resting ones (`contract.ts`), each its first page, on the page's own screen; the open requests the person can
// answer come from the layout's `useWaiting`, as the sidebar's "Need You" reads them.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { type PagedHold, useSelection } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { WorkingSessions } from "../../amp-layout/contract.ts";
import { useWaiting } from "../../amp-layout/threads/use-waiting.ts";
import { FailedSessions, RestingSessions } from "../contract.ts";
import { homePlugin } from "../plugin.ts";
import { type Row, type Sections, sectionsOf } from "./sections.ts";

/** The lists' screen: the home page's own, so the page opens no list another screen keeps. */
const SCREEN = { screen: homePlugin.id("home") };

const rowsOf = (list: PagedHold<Row>): readonly Row[] => (list.kind === "ready" ? list.rows : []);

/** The sections of the whole Pi (`PI_WORKSPACE`, Pi whatever its id). */
export function useSections(): Sections {
	const options = { workspace: PI_WORKSPACE, ...SCREEN };
	const working = useSelection(WorkingSessions, options);
	const failed = useSelection(FailedSessions, options);
	const resting = useSelection(RestingSessions, options);
	const waiting = useWaiting();
	const ready = [working, failed, resting].every((list) => list.kind !== "loading");
	return useMemo(
		() => ({ ...sectionsOf(rowsOf(working), rowsOf(failed), rowsOf(resting), waiting), ready }),
		[working, failed, resting, waiting, ready],
	);
}
