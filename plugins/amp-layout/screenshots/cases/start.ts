// The start screen (`start/`): the question over the composer with no sentence and no chip under it, the model, the
// machine and the folder in the footer; the machine picker (This device under This device, two SSH hosts named as a
// Steam Deck and a Raspberry Pi under Other machines), the folder picker (the seeded projects and folder,
// home, a scratch folder, the actions), its search, a project picked, New folder naming, then light.

import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SshHost } from "@earendil-works/pi-roam/v1/ssh";
import { BROWSER_SKIP, type TestServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { pause, settle, shown } from "../../../../test-kit/actions.ts";
import { TEST_MAKER } from "../../../../test-kit/sessions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, LOADED, noPageErrors, seed, still, withLook } from "../kit.ts";

/** Two SSH hosts at the root, as Other machines lists Radius machines and SSH hosts alike. */
async function remotes(server: TestServer): Promise<void> {
	const store = await thingsStore(server.host, context);
	for (const [name, host] of [
		["SteamDeck", "steamdeck.local"],
		["Raspberry", "raspberrypi.local"],
	] as const)
		await store.make(
			{
				kind: SshHost.name,
				workspace: store.pi,
				name,
				input: { address: { host }, hostKeys: [], signIn: { kind: "system" } },
				by: TEST_MAKER,
			},
			context,
		);
}

const MACHINE = "[data-amp-start-picker='machine']";
const FOLDER = "[data-amp-start-picker='folder']";
const MACHINES = "[data-amp-start-card='machine']";
const FOLDERS = "[data-amp-start-card='folder']";

it("takes pictures of the start screen and its pickers", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	await seed(pi.page.server);
	await remotes(pi.page.server);

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, true);
	await shown(browser, "[data-amp-start]");
	await shown(browser, MACHINE);
	await browser.wait(`document.querySelector(${JSON.stringify(FOLDER)}).textContent.includes("Scratch folder")`);
	await settle();
	await still(browser, "start-dark");
	await still(browser, "start-footer-dark", ["[data-composer]"]);

	await browser.click(MACHINE);
	await shown(browser, `${MACHINES} [data-amp-start-row]`);
	await shown(browser, `${MACHINES} [data-amp-start-group='other'] [data-amp-start-row]`);
	await pause(300);
	await closeUpOf(browser, "start-machines-dark", [MACHINES, MACHINE]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await browser.wait(`document.querySelector(${JSON.stringify(MACHINES)}) === null`);

	await browser.click(FOLDER);
	await shown(browser, `${FOLDERS} [data-amp-start-row^='project:']`);
	await shown(browser, `${FOLDERS} [data-amp-start-badge='git']`);
	await pause(300);
	await closeUpOf(browser, "start-folders-dark", [FOLDERS, FOLDER]);
	await browser.type(`${FOLDERS} [data-amp-start-search]`, "cite");
	await pause(500);
	await closeUpOf(browser, "start-folders-search-dark", [FOLDERS, FOLDER]);
	// A project picked: the session starts in it, the button named by the project ("Cite", its folder `pi-cite`).
	await browser.click(`${FOLDERS} [data-amp-start-row^='project:']`);
	await browser.wait(`document.querySelector(${JSON.stringify(FOLDER)}).textContent.includes("Cite")`);
	await still(browser, "start-footer-project-dark", ["[data-composer]"]);

	// New folder, named in the field.
	await browser.click(FOLDER);
	await shown(browser, `${FOLDERS} [data-amp-start-row='new-folder']`);
	await browser.click(`${FOLDERS} [data-amp-start-row='new-folder']`);
	await browser.type(`${FOLDERS} [data-amp-start-search]`, "scRNA");
	await pause(300);
	await closeUpOf(browser, "start-new-folder-dark", [FOLDERS, FOLDER]);
	await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
	await browser.wait(`document.querySelector(${JSON.stringify(FOLDERS)}) === null`);

	await browser.colorScheme("light");
	await settle();
	await still(browser, "start-light");
	await browser.click(MACHINE);
	await shown(browser, `${MACHINES} [data-amp-start-row]`);
	await pause(300);
	await closeUpOf(browser, "start-machines-light", [MACHINES, MACHINE]);

	noPageErrors(browser);
});
