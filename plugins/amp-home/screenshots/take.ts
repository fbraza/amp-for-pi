// Pictures of the home page in a test Pi (never yours), beside the Amp layout and the Amp look: at rest (All caught up,
// Earlier, Plan limits from the test usage source, Your Pi, Start Pi here), then with a failed session in Needs you and
// one at work in Working now (its step and timer), in dark and light, close up; Start Pi here turned on, `/` opening
// the page; All sessions opening the Threads list; then in a narrow window and on a phone. Look at them after a change, and after an update of Pi Roam; they land
// in `shots/` (`SHOTS_TAG=<tag>` keeps a run's apart).
//
//   CHROMIUM_BIN=<chromium> npm run screenshots:amp-home
//
// A test case, so a selector that stopped matching ends at the timeout, naming its wait, with the browser and the
// server closed.

import { readFileSync } from "node:fs";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type EpochMs } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, type Browser, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { send, settle, shown, unhover } from "../../../test-kit/actions.ts";
import { REPOSITORY } from "../../../test-kit/repository.ts";
import { sessionIn } from "../../../test-kit/sessions.ts";
import { startTestPi, type TestPiOptions } from "../../../test-kit/test-pi.ts";
import { setUsage } from "../../../test-kit/usage.node.ts";
import { around, noPageErrors, seed, withLook } from "../../amp-layout/screenshots/kit.ts";

/** What the pictures' Pi loads: the home page, the layout and the look, Model usage with the test usage source. */
const LOADED: TestPiOptions = {
	plugins: ["plugins/amp-home", "plugins/amp-layout", "plugins/amp-look", "plugins/model-usage"],
	folders: { "test-kit/usage-source": join(REPOSITORY, "test-kit/usage-source") },
	overlays: {
		"plugins/amp-home/side/preview.ts": readFileSync(new URL("./preview.pictures.ts", import.meta.url), "utf8"),
	},
};

/** A picture's file: `shots/<name>.png`, or `<name>-<SHOTS_TAG>.png`. */
const shot = (name: string): string => {
	const tag = process.env.SHOTS_TAG;
	return fileURLToPath(new URL(`../shots/${tag ? `${name}-${tag}` : name}.png`, import.meta.url));
};

/** A close-up of the page around `selectors`, at twice its size. */
async function closeUpOf(browser: Browser, name: string, selectors: readonly string[]): Promise<void> {
	await unhover(browser);
	const clip = { ...(await around(browser, selectors)), scale: 2 };
	const { data } = (await browser.call("Page.captureScreenshot", { format: "png", clip })) as {
		readonly data: string;
	};
	await mkdir(new URL("../shots/", import.meta.url), { recursive: true });
	await writeFile(shot(name), Buffer.from(data, "base64"));
}

/** The whole page at rest. */
async function picture(browser: Browser, name: string): Promise<void> {
	await unhover(browser);
	await settle();
	await browser.screenshot(shot(name));
}

const HOME = "/?app=fbraza.amphome.app";
const HOUR = 3_600_000;

it("takes pictures of the home page", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi(LOADED);
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	await seed(server);
	const now = Date.now();
	await setUsage({
		windows: [
			{ label: "5-hour limit", period: "five_hours", used: 0.31, resetsAt: (now + 2.25 * HOUR) as EpochMs },
			{ label: "Weekly limit", period: "week", used: 0.07, resetsAt: (now + 110.5 * HOUR) as EpochMs },
		],
		credits: null,
	});
	await browser.size({ width: 1600, height: 1000, phone: false });
	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, false);

	// At rest: nothing needs you, nothing works.
	await pi.page.open(HOME);
	await shown(browser, '[data-amp-home-limit="week"]');
	await shown(browser, "[data-amp-home-earlier]");
	await picture(browser, "home-rest-dark");
	await closeUpOf(browser, "home-caught-up-dark", ['[data-amp-home-section="needs"]']);
	await closeUpOf(browser, "home-side-dark", ["aside"]);

	// A session at work (the script's second turn keeps its agent busy) and a failed one.
	await pi.page.open("/?app=pi.coding.app");
	await send(browser, "Speed up the checkout page's first load on mobile.");
	await shown(browser, '[data-transcript-answer="final"]');
	await send(browser, "Now run the checks.");
	const store = await thingsStore(server.host, context);
	const broke = await sessionIn(
		server,
		{ folder: await realpath(tmpdir()), name: "Fix the flaky login test" },
		context,
	);
	await store.setFacts({ row: broke, kind: SessionWorkspace.name, attention: "failed" }, context);
	await pi.page.open(HOME);
	await shown(browser, "[data-amp-home-timer]");
	await shown(browser, '[data-amp-home-needs="failed"]');
	await browser.wait(`document.querySelector("[data-amp-home-working]").textContent.includes("Running bash")`);
	await picture(browser, "home-busy-dark");
	await closeUpOf(browser, "home-needs-dark", ['[data-amp-home-section="needs"]']);
	await closeUpOf(browser, "home-working-dark", ['[data-amp-home-section="working"]']);
	await closeUpOf(browser, "home-head-dark", ["[data-amp-home-head]"]);
	await browser.colorScheme("light");
	await picture(browser, "home-busy-light");
	await closeUpOf(browser, "home-side-light", ["aside"]);
	await browser.colorScheme("dark");

	// Start Pi here: `/` opens the page.
	await shown(browser, "[data-amp-home-start]");
	await browser.click("[data-amp-home-start]");
	await browser.wait(`document.querySelector("[data-amp-home-start]").getAttribute("aria-checked") === "true"`);
	await closeUpOf(browser, "home-start-on-dark", ["[data-amp-home-start-row]"]);
	await pi.page.open("/");
	await shown(browser, "[data-amp-home]");
	// Plan limits, drawn once read, moves the switch down: pressed once it is in.
	await shown(browser, '[data-amp-home-limit="week"]');
	await settle();
	await browser.click("[data-amp-home-start]");
	await browser.wait(`document.querySelector("[data-amp-home-start]").getAttribute("aria-checked") === "false"`);
	await pi.page.open(HOME);
	await shown(browser, "[data-amp-home-earlier]");

	// All sessions: the coding app, its sidebar back on the Threads list where Projects was picked.
	await pi.page.open("/?app=pi.coding.app");
	await browser.click('[data-amp-rail] button[aria-label="Projects"]');
	await browser.wait(`document.querySelector("[data-amp-needs]") === null`);
	await pi.page.open(HOME);
	await shown(browser, "[data-amp-home-all-sessions]");
	await browser.click("[data-amp-home-all-sessions]");
	await shown(browser, "[data-amp-needs]");
	await browser.wait(`location.search.includes("app=pi.coding.app")`);
	await pi.page.open(HOME);
	await shown(browser, "[data-amp-home-earlier]");

	// Narrow: the side below the sessions; a phone.
	await browser.size({ width: 900, height: 1300, phone: false });
	await picture(browser, "home-narrow-dark");
	await browser.size({ width: 390, height: 844, phone: true });
	await pi.page.open(HOME);
	await shown(browser, "[data-amp-home-earlier]");
	await picture(browser, "home-phone-dark");

	noPageErrors(browser);
});
