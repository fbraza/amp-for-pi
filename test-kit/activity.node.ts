// The activity history's gathering as a page test's server reports it, set in the test process: the page shows its
// progress line from the server's own state.

import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { caseServer } from "@earendil-works/pi-roam/v1/testing";
import { ActivityIndex } from "../plugins/amp-layout/activity/index-server.ts";

/** Has the case's server report the gathering at `done` of `total` sessions (`null`: none under way). */
export async function setGathering(value: { readonly done: number; readonly total: number } | null): Promise<void> {
	await caseServer().host.root(async (root) => (await root.get(ActivityIndex, {})).progress(value, root), context);
}
