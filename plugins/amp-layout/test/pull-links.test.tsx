// A row's pull requests on a page, over one that is due, the server's `refresh` answered by the test (it asks GitHub):
// the page asks for a read once it shows it, and again when the page shows again; once the server answers `refused` (a
// Viewer, whose machine rule forbids `gh` there) it asks no more while the pull requests stay as they are.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { deviceOf, madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { answered } from "../../../test-kit/page.ts";
import { SessionPulls } from "../contract.ts";
import { PullLinks } from "../sessions/pull-links.tsx";

const URL_ = "https://github.com/fbraza/amp-for-pi/pull/7";

let folder: string | undefined;
afterEach(async () => {
	if (folder !== undefined) await removed(folder);
});

/** Whether the server answers a refresh `refused`, as the case sets it. */
let refused = false;

/** The page showing a session's one pull request, never read yet; each refresh, listed, is answered `{ refused }`. */
async function shown(): Promise<readonly unknown[]> {
	const page = await componentPage();
	folder = await madeFolder({});
	const session = (await madeSession(page.team, "Checkout", folder)) as string as SessionId;
	const pulls = await page.host.get(SessionPulls, { session }, context);
	await pulls.found({ urls: [URL_], machine: (await deviceOf()) as MachineId, changed: false }, context);
	pulls.release();
	const refreshes = answered(page, SessionPulls, "refresh", () => ({ refused }));
	page.render(<PullLinks session={session} />);
	await waitFor(() => assert.ok(document.querySelector(`a[href="${URL_}"]`) !== null, "the pull request"));
	return refreshes;
}

/** The page shown again (as after another tab), which asks for what is due. */
async function showAgain(): Promise<void> {
	document.dispatchEvent(new Event("visibilitychange"));
	await new Promise((resolve) => setTimeout(resolve, 50));
}

it("asks again for a due pull request each time the page shows again, and no more once the server answers refused", async () => {
	refused = false;
	const refreshes = await shown();
	await waitFor(() => assert.equal(refreshes.length, 1));
	await showAgain();
	await waitFor(() => assert.equal(refreshes.length, 2));
	refused = true;
	await showAgain();
	await waitFor(() => assert.equal(refreshes.length, 3, "the ask answered refused"));
	await showAgain();
	await showAgain();
	assert.equal(refreshes.length, 3, "no ask after it");
});
