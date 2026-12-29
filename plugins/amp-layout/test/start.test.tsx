// The start screen on a page, placed through Pi's `StartComposer` token (this plugin replaces it), over the server's
// own machines, sessions and folders: the folder picker listing the folders sessions at the root work in, a folder
// picked and a send that starts the session there, a new folder and a new project made and picked, and the pickers'
// keys from the composer's field.
// roam-test: plugins node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import { isFolder, madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { madeProvider } from "../../../test-kit/usage.node.ts";
import { useLocation } from "../sessions/location.ts";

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

it("makes a new folder in the folder picked, named in the field, then a new project over a new folder in it", async () => {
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
	// A new project, named by what is typed, over a new folder where the session works now.
	await page.user.click(document.querySelector(FOLDER) as HTMLElement);
	await waitFor(() => assert.ok(document.querySelector(search)));
	await page.user.type(document.querySelector(search) as HTMLElement, "atlas");
	const project = `${FOLDERS} [data-amp-start-row='new-project']`;
	await waitFor(() => assert.match(text(project), /New project “atlas”/));
	await page.user.click(document.querySelector(project) as HTMLElement);
	await waitFor(() => assert.equal(text(FOLDER), "atlas", "the project picked, by its name alone"));
	assert.equal(await isFolder(`${repo}/scRNA/atlas`), true);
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
