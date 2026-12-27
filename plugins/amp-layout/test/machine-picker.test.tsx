// The start screen's machine picker over a machine Pi last failed to connect to (`start/reaching.ts`): an SSH host of
// the server's whose port, a listener of the test process, closes every connection. Its row is offline and still
// picked; the card's opening tries it again, a pick of it too, the card open saying "Connecting…" until the try fails,
// and the machine shown stays as it was.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { waitFor } from "@testing-library/dom";
import { closedDownHosts, connectsTo, madeDownHost } from "../../../test-kit/remote.node.ts";

afterEach(() => closedDownHosts());

const MACHINE = "[data-amp-start-picker='machine']";
const MACHINES = "[data-amp-start-card='machine']";

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? "";

/** Reaches `machine` once (its home followed), and says its status as `useMachines` answers it. */
function Reach({ workspace, machine }: { readonly workspace: WorkspaceId; readonly machine: MachineId }) {
	const files = useHeld(Files, { workspace, machine }, HOME);
	const home = files.kind === "ready" ? files.held.data.home.kind : files.kind;
	const machines = useMachines(workspace);
	const status = machines.kind === "ready" ? machines.rows.find((row) => row.machine === machine)?.status : undefined;
	return (
		<output data-testid="status">
			{home} {status ?? ""}
		</output>
	);
}

const HOME = ["home"] as const;

it("tries an offline machine again as the card opens and at its pick, keeping the card open while it fails", async () => {
	const page = await componentPage({ as: "owner" });
	const { machine, port } = await madeDownHost(page.pi, "SteamDeck");
	const row = `${MACHINES} [data-amp-start-row='${machine}']`;
	page.render(
		<>
			<StartComposer place={page.pi} />
			<Reach machine={machine as MachineId} workspace={page.pi} />
		</>,
	);
	// A first connect fails: Pi keeps the machine offline.
	await waitFor(() => assert.equal(page.screen.getByTestId("status").textContent, "failed unavailable"), {
		timeout: 20_000,
	});
	const before = await connectsTo(port);
	assert.ok(before >= 1, "the first connect tried the host");
	await waitFor(() => assert.match(text(MACHINE), /This device/));
	await page.loaded();
	// Opened: the offline row is tried again, then says so; it is no disabled row.
	await page.user.click(document.querySelector(MACHINE) as HTMLElement);
	await waitFor(() => assert.ok(document.querySelector(row), "the host listed"));
	await waitFor(async () => assert.ok((await connectsTo(port)) > before, "the opening tried it again"), {
		timeout: 20_000,
	});
	await waitFor(() => assert.match(text(row), /Offline · Pick to try again/), { timeout: 20_000 });
	assert.equal(document.querySelector(row)?.hasAttribute("data-disabled"), false, "the row is picked");
	assert.ok(document.querySelector(`${row} [data-amp-machine-offline]`), "drawn offline");
	// Picked: tried again, the card open saying "Connecting…", then offline again, the machine shown unchanged.
	const opened = await connectsTo(port);
	await page.user.click(document.querySelector(row) as HTMLElement);
	await waitFor(() => assert.match(text(row), /Connecting…/));
	await waitFor(async () => assert.ok((await connectsTo(port)) > opened, "the pick tried it again"), {
		timeout: 20_000,
	});
	await waitFor(() => assert.match(text(row), /Offline · Pick to try again/), { timeout: 20_000 });
	assert.ok(document.querySelector(MACHINES), "the card still open");
	assert.match(text(MACHINE), /This device/);
	assert.deepEqual(page.errors, []);
});
