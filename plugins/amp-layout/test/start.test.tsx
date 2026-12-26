// The start screen on a page, placed through Pi's `StartComposer` token (this plugin replaces it), over the server's own
// machines, sessions and folders: no sentence under the question, the machine and the folder in the footer, the folder
// picker listing the folders sessions at the root work in (a repository's with its git badge), a folder picked and a
// send that starts the session there, and a new folder made and picked.
// roam-test: plugins node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SshHost } from "@earendil-works/pi-roam/v1/ssh";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import { isFolder, madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { madeProvider } from "../../../test-kit/usage.node.ts";
import { useLocation } from "../threads/location.ts";

let folder: string | undefined;

afterEach(async () => {
	if (folder !== undefined) await removed(folder);
	folder = undefined;
});

const MACHINE = "[data-amp-start-picker='machine']";
const FOLDER = "[data-amp-start-picker='folder']";
const FOLDERS = "[data-amp-start-card='folder']";

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? "";

/** Where a session works, as its location says it: "<folder>" once known. */
function Located({ session }: { readonly session: WorkspaceId }) {
	const where = useLocation(session);
	return <output data-testid="located">{where === undefined ? "" : (where?.folder ?? "nowhere")}</output>;
}

/** The start screen at the Pi, a session at its root working in `folder`'s repository. */
async function opened(): Promise<{ readonly page: ComponentPage; readonly repo: string }> {
	folder = await madeFolder({ "webshop/.git/": "", "notes/": "" });
	const page = await componentPage({ as: "owner" });
	const repo = `${folder}/webshop`;
	await madeSession(page.pi, "Checkout", repo);
	return { page, repo };
}

it("draws the question with no sentence, and the machine and the folder in the footer", async () => {
	const { page } = await opened();
	page.render(<StartComposer place={page.pi} />);
	await page.screen.findByText("What do you want to do?");
	await waitFor(() => assert.match(text(MACHINE), /This device·Local/));
	await waitFor(() => assert.equal(text(FOLDER), "Scratch folder"));
	assert.equal(page.screen.queryByText(/Work without a project/), null);
	assert.equal(document.querySelector("[data-onboarding-show-around]"), null);
	assert.deepEqual(page.errors, []);
});

it("lists the folders the sessions at the root work in, picks one, and starts the session there", async () => {
	const { page, repo } = await opened();
	await madeProvider(page.pi);
	const started: WorkspaceId[] = [];
	page.render(<StartComposer onStarted={(session) => started.push(session)} place={page.pi} />);
	await waitFor(() => assert.equal(text(FOLDER), "Scratch folder"));
	await page.loaded();
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	const row = `${FOLDERS} [data-amp-start-row='folder:${repo}']`;
	await waitFor(() => assert.ok(document.querySelector(row), "the repository's folder listed"));
	await waitFor(() => assert.ok(document.querySelector(`${row} [data-amp-start-badge='git']`), "its git badge"));
	assert.ok(document.querySelector(`${FOLDERS} [data-amp-start-row='scratch']`), "a scratch folder offered");
	await page.user.click(document.querySelector(row) as HTMLElement);
	await waitFor(() => assert.equal(text(FOLDER), "webshop"));
	await waitFor(() => assert.equal(document.querySelector(FOLDERS), null));
	const field = await page.screen.findByRole("textbox");
	await page.user.click(field);
	await page.user.keyboard("Fix the checkout{Enter}");
	await waitFor(() => assert.equal(started.length, 1), { timeout: 10_000 });
	page.render(<Located session={started[0] as WorkspaceId} />);
	await waitFor(() => assert.equal(page.screen.getByTestId("located").textContent, repo));
	assert.deepEqual(page.errors, []);
});

it("makes a new folder in the folder picked, named in the field, and works in it", async () => {
	const { page, repo } = await opened();
	page.render(<StartComposer place={page.pi} />);
	await waitFor(() => assert.equal(text(FOLDER), "Scratch folder"));
	await page.loaded();
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	const row = `${FOLDERS} [data-amp-start-row='folder:${repo}']`;
	await waitFor(() => assert.ok(document.querySelector(row)));
	await page.user.click(document.querySelector(row) as HTMLElement);
	await waitFor(() => assert.equal(text(FOLDER), "webshop"));
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	const make = `${FOLDERS} [data-amp-start-row='new-folder']`;
	await waitFor(() => assert.ok(document.querySelector(make)));
	await page.user.click(document.querySelector(make) as HTMLElement);
	// Picked with nothing typed: the field asks for the name, the action alone listed.
	const search = `${FOLDERS} [data-amp-start-search]`;
	await waitFor(() => assert.match(text(`${FOLDERS} [data-amp-start-group='actions']`), /New folder…/));
	assert.equal(document.querySelectorAll(`${FOLDERS} [data-amp-start-row]`).length, 1);
	await page.user.type(document.querySelector(search) as HTMLElement, "scRNA");
	await waitFor(() => assert.match(text(make), /New folder “scRNA”/));
	assert.match(text(make), /webshop\/scRNA/);
	await page.user.click(document.querySelector(make) as HTMLElement);
	await waitFor(() => assert.equal(text(FOLDER), "scRNA"));
	assert.equal(await isFolder(`${repo}/scRNA`), true);
	assert.deepEqual(page.errors, []);
});

it("makes a new project over a new folder, and the session is made in it", async () => {
	const { page, repo } = await opened();
	page.render(<StartComposer place={page.pi} />);
	await waitFor(() => assert.equal(text(FOLDER), "Scratch folder"));
	await page.loaded();
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	const row = `${FOLDERS} [data-amp-start-row='folder:${repo}']`;
	await waitFor(() => assert.ok(document.querySelector(row)));
	await page.user.click(document.querySelector(row) as HTMLElement);
	await waitFor(() => assert.equal(text(FOLDER), "webshop"));
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	const search = `${FOLDERS} [data-amp-start-search]`;
	await waitFor(() => assert.ok(document.querySelector(search)));
	await page.user.type(document.querySelector(search) as HTMLElement, "atlas");
	const make = `${FOLDERS} [data-amp-start-row='new-project']`;
	await waitFor(() => assert.match(text(make), /New project “atlas”/));
	await page.user.click(document.querySelector(make) as HTMLElement);
	await waitFor(() => assert.match(text(FOLDER), /atlas·Project/));
	assert.equal(await isFolder(`${repo}/atlas`), true);
	assert.deepEqual(page.errors, []);
});

it("lists a remote machine under Remote, by its name's look, and picks it with a scratch folder there", async () => {
	const { page } = await opened();
	await page.things.make({
		kind: SshHost.name,
		workspace: page.pi,
		name: "SteamDeck",
		input: { address: { host: "steamdeck.local" }, hostKeys: [], signIn: { kind: "system" } },
		by: { kind: "plugin", plugin: "test.maker" },
	} as unknown as Parameters<typeof page.things.make>[0]);
	page.render(<StartComposer place={page.pi} />);
	await waitFor(() => assert.match(text(MACHINE), /This device·Local/));
	await page.loaded();
	await page.user.click(document.querySelector(MACHINE) as HTMLElement);
	const card = "[data-amp-start-card='machine']";
	await waitFor(() => assert.match(text(`${card} [data-amp-start-group='remote']`), /SteamDeck/));
	assert.ok(document.querySelector(`${card} [data-amp-start-group='remote'] [data-amp-machine='steam']`));
	assert.match(text(`${card} [data-amp-start-group='local']`), /This device1 folder · 0 projects/);
	assert.match(text(`${card} [data-amp-start-empty='cloud']`), /No cloud machine connected/);
	const remote = document.querySelector(`${card} [data-amp-start-group='remote'] [data-amp-start-row]`);
	await page.user.click(remote as HTMLElement);
	await waitFor(() => assert.match(text(MACHINE), /SteamDeck·Remote/));
	await waitFor(() => assert.equal(text(FOLDER), "Scratch folder"));
	assert.deepEqual(page.errors, []);
});

it(
	"opens the pickers with ⌃M and ⌃J from the composer's field, on a Mac",
	{ skip: !navigator.platform.startsWith("Mac") },
	async () => {
		const { page } = await opened();
		page.render(<StartComposer place={page.pi} />);
		await waitFor(() => assert.match(text(MACHINE), /This device/));
		await page.loaded();
		const field = await page.screen.findByRole("textbox");
		await page.user.click(field);
		await page.user.keyboard("{Control>}m{/Control}");
		await waitFor(() =>
			assert.ok(document.querySelector("[data-amp-start-card='machine']"), "the machine picker open"),
		);
		await waitFor(() =>
			assert.ok(document.activeElement?.matches("[data-amp-start-search='machine']"), "its field focused"),
		);
		await page.user.keyboard("{Escape}");
		await waitFor(() => assert.equal(document.querySelector("[data-amp-start-card='machine']"), null));
		await page.user.click(field);
		await page.user.keyboard("{Control>}j{/Control}");
		await waitFor(() => assert.ok(document.querySelector(FOLDERS), "the folder picker open"));
		assert.equal(field.textContent, "", "neither key typed in the field");
		assert.deepEqual(page.errors, []);
	},
);
