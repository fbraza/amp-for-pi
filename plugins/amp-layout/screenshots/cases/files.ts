// Amp's Files tab over the folder after the person's screenshot (`kit.ts`'s `filesFolder`): the roots by name, the
// person's state (ignored entries shown, a root picked, a row under the pointer) dark and light, a compacted folder, a
// row's ⋮ menu, a row's drag as Pi's file mention, New File typed in place, a file opened as the pending tab.

import { join } from "node:path";
import { it } from "node:test";
import { BROWSER_SKIP, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { hover, pause, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { closeUpOf, filesFolder, LOADED, noPageErrors, sessionAt, shot, withLook } from "../kit.ts";

it("takes pictures of the Files tab", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser } = pi.page;
	const folder = await filesFolder();
	const { piRoot, session } = await sessionAt(pi, folder, "Laptop shutdown");
	await withLook(pi, false);
	await pi.page.open(
		targetPath([piRoot, session], { kind: "workspace", workspace: session }, undefined, [
			"~side",
			"fbraza.amplayout.files",
		]),
	);
	const root = (name: string) => `[data-amp-root][data-amp-files-name="${name}"]`;
	const named = (name: string) => `[data-amp-files-name="${name}"]:not([data-amp-root])`;
	const files = "[data-amp-files]";
	// The roots by name, the session's folder among the repositories, as in the person's screenshot.
	await shown(browser, root("roam-pi-bioskill-manager"));
	await browser.wait(
		`[...document.querySelectorAll("[data-amp-root]")].map((row) => row.dataset.ampFilesName).join() === "amp-for-pi,Main Repo,pi-cite,pi-gene-annotation,research-skills,roam-pi-bioskill-manager"`,
	);
	await shown(browser, `${root("Main Repo")}[data-amp-git="deleted"]`);
	await unhover(browser);
	await settle();
	await browser.screenshot(shot("files-dark"));
	// The person's screenshot's state: amp-for-pi open with its ignored entries shown, Main Repo open and picked (filled,
	// its ⋮ shown), pi-cite under the pointer.
	await browser.click(root("amp-for-pi"));
	await shown(browser, `${named("plugins")}[data-amp-git="modified"]`);
	await browser.click('[data-amp-files-tool="show-ignored"]');
	await shown(browser, `${named("node_modules")}[data-amp-ignored]`);
	await browser.click(root("Main Repo"));
	await shown(browser, `${named("research-skills")}[data-amp-git="deleted"]`);
	await shown(browser, `${root("Main Repo")}[data-amp-selected]`);
	await hover(browser, named("pi-cite"));
	await pause(300);
	await browser.screenshot(shot("files-open-dark"));
	await closeUpOf(browser, "files-pane-dark", [files]);
	await browser.colorScheme("light");
	await settle();
	await hover(browser, named("pi-cite"));
	await pause(300);
	await closeUpOf(browser, "files-pane-light", [files]);
	// A folder holding one folder alone opens as one row with it.
	await browser.click(named("plugins"));
	await shown(browser, `${named("plugins/amp-layout")}[aria-expanded="true"]`);
	await shown(browser, `${named("web.tsx")}[data-amp-git="modified"]`);
	await unhover(browser);
	await pause(300);
	await closeUpOf(browser, "files-compacted-light", [files]);
	// The row's ⋮ menu.
	await hover(browser, named("pi-cite"));
	await browser.click(`${named("pi-cite")} [data-amp-files-menu]`);
	await shown(browser, "[data-amp-files-row-menu]");
	await pause(300);
	await closeUpOf(browser, "files-menu-light", [files, "[data-amp-files-row-menu]"]);
	await browser.evaluate(
		`document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
	);
	// A row drags as Pi's file mention, which the composer takes as a chip.
	const dragged = await browser.evaluate<string>(`(() => {
		const data = new DataTransfer();
		document.querySelector('[data-amp-files-name="LICENSE"]').dispatchEvent(new DragEvent("dragstart", { dataTransfer: data, bubbles: true }));
		return data.getData("application/x-pi-mentions+json");
	})()`);
	const mention = JSON.parse(dragged).mentions[0];
	if (mention.type !== "pi.files.file" || mention.subject.path !== join(folder, "amp-for-pi", "LICENSE"))
		throw new Error(`the drag carried ${dragged}`);
	// New File in the folder picked: its name typed in place, the file made and opened.
	await browser.click(named("test-kit"));
	await browser.click('[data-amp-files-tool="new-file"]');
	await shown(browser, '[data-amp-files-new="file"] input');
	await browser.evaluate(`document.querySelector('[data-amp-files-new="file"] input').focus()`);
	await browser.call("Input.insertText", { text: "made.ts" });
	await closeUpOf(browser, "files-new-file-light", [files]);
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		key: "Enter",
		code: "Enter",
		windowsVirtualKeyCode: 13,
	});
	await shown(browser, `${named("made.ts")}[data-amp-git="added"]`);
	await browser.wait(`location.pathname.includes("made.ts")`);
	// A file tapped opens in Pi's File pane as the pending tab, which takes the panel (Amp's tabs): Files first, again.
	await browser.click('[data-pane-tab$="fbraza.amplayout.files"] [role="tab"]');
	await browser.click(named("web.tsx"));
	await browser.wait(`location.pathname.includes("web.tsx")`);
	await settle();
	await browser.screenshot(shot("files-file-light"));
	await browser.colorScheme("dark");

	noPageErrors(browser);
});
