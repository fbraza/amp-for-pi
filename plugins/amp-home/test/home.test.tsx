// The home page on a page, over the server's own sessions: the greeting and its summary, Needs you empty (All caught
// up), Earlier's latest sessions with their projects, Working now hidden while nothing works; New session making a
// session and opening it, or the start screen where no model can start one; Your Pi's rows; Start Pi here setting the
// Pi's default app for its owner, and absent for everyone else; a reader not in Pi gets the greeting alone; a failed
// session in Needs you and a working one in Working now (their facts set as the sessions plugin sets them), counted;
// no Plan limits without Model usage (`plan-limits.test.tsx` has them with it).
// roam-test: plugins plugins/amp-layout node_modules/@earendil-works/pi-roam/src/api/v1/testing/faux-model-provider
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { DefaultApp, type PluginName } from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { type AppProps, useHeld } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { madeFolder, madeSession, removed } from "../../../test-kit/device.node.ts";
import { madeProvider } from "../../../test-kit/usage.node.ts";
import { AmpHomeView } from "../home/home-app.tsx";
import { EARLIER } from "../sessions/sections.ts";
import { AccountLimits } from "../side/plan-limits.tsx";
import { madeProject } from "./home.node.ts";

let folder: string | undefined;
afterEach(async () => {
	if (folder !== undefined) await removed(folder);
	folder = undefined;
});

/** What the app hands the page at home: no root, path or focus; the page reads none. */
const AT_HOME = { root: null, path: [], focus: null, route: { value: undefined, inner: [] } } as unknown as AppProps;

/** The home page as its app draws it. */
const Home = () => <AmpHomeView {...AT_HOME} />;

/** Who gives the tests' roles: a plugin of the tests' own (as `test-kit/sessions.ts`' maker, which the page can't import). */
const TEST_MAKER = { kind: "plugin", plugin: "test.maker" as PluginName } as const;

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? "";

it("greets, says nothing waits, and lists the latest sessions in Earlier with their projects", async () => {
	const page = await componentPage({ as: "owner" });
	folder = await madeFolder({});
	const project = await madeProject(page.pi, "Checkout", folder);
	await madeSession(page.pi, "Older at the root", folder);
	await madeSession(project, "In the project", folder);
	page.render(<Home />);
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-home-earlier]").length, 2));
	assert.match(text("[data-amp-home-head] h1"), /^Good (morning|afternoon|evening)/);
	assert.equal(text("[data-amp-home-summary]"), "Nothing waits for you.");
	assert.match(text('[data-amp-home-section="needs"]'), /All caught up/);
	assert.equal(document.querySelector('[data-amp-home-section="working"]'), null, "no Working now");
	const rows = () => [...document.querySelectorAll("[data-amp-home-earlier]")].map((row) => row.textContent ?? "");
	// The places' names come in a moment after the rows.
	await waitFor(() =>
		assert.match(rows()[0] ?? "", /^In the projectCheckout/, "the latest first, its project after it"),
	);
	assert.match(rows()[1] ?? "", /^Older at the rootNo project/);
	// A session opens in its own app (the coding app), not in Home.
	assert.doesNotMatch(document.querySelector("[data-amp-home-earlier]")?.getAttribute("href") ?? "", /app=fbraza/);
	assert.ok(
		document.querySelector("[data-amp-home-all-sessions]")?.getAttribute("href")?.includes("app=pi.coding.app"),
	);
	assert.deepEqual(page.errors, []);
});

it("shows only the latest few sessions in Earlier", async () => {
	const page = await componentPage({ as: "owner" });
	folder = await madeFolder({});
	for (let n = 0; n < EARLIER + 2; n++) await madeSession(page.pi, `Session ${n}`, folder);
	page.render(<Home />);
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-home-earlier]").length, EARLIER));
	await page.loaded();
	assert.equal(document.querySelectorAll("[data-amp-home-earlier]").length, EARLIER);
});

it("makes a session with the default model and opens it", async () => {
	const page = await componentPage({ as: "owner" });
	await madeProvider(page.pi);
	page.render(<Home />);
	await waitFor(() => assert.equal(text('[data-amp-home-link="models"]'), "Models1 provider"));
	await page.loaded();
	const makes = page.calls.log.length;
	await page.user.click(await page.screen.findByRole("button", { name: "New session" }));
	await waitFor(() => assert.ok(page.moves.length > 0, "a move"));
	const to = page.moves.at(-1)?.to ?? "";
	assert.doesNotMatch(to, /~new/, "the session, not the start screen");
	assert.ok(
		page.calls.log.slice(makes).some((call) => JSON.stringify(call).includes("makeWorkspace")),
		"made",
	);
});

it("opens the start screen where no model can start a session", async () => {
	const page = await componentPage({ as: "owner" });
	page.render(<Home />);
	await page.loaded();
	await page.user.click(await page.screen.findByRole("button", { name: "New session" }));
	await waitFor(() => assert.match(page.moves.at(-1)?.to ?? "", /~new/));
});

/** The Pi's default app as the server has it. */
function Default() {
	const hold = useHeld(DefaultApp, {}, ["app"]);
	return <p data-testid="default">{hold.kind === "ready" ? String(hold.held.data.app) : "…"}</p>;
}

it("makes the page what the Pi opens on for its owner, and Pi's Home again", async () => {
	const page = await componentPage({ as: "owner" });
	page.render(
		<>
			<Home />
			<Default />
		</>,
	);
	const toggle = await page.screen.findByRole("switch", { name: "Start Pi here" });
	await page.loaded();
	assert.equal(toggle.getAttribute("aria-checked"), "false");
	await page.user.click(toggle);
	await waitFor(() => assert.equal(text("[data-testid='default']"), "fbraza.amphome.app"));
	await waitFor(() => assert.equal(toggle.getAttribute("aria-checked"), "true"));
	await page.user.click(toggle);
	await waitFor(() => assert.equal(text("[data-testid='default']"), "pi.home.app"));
	await waitFor(() => assert.equal(toggle.getAttribute("aria-checked"), "false"));
});

it("offers Start Pi here to owners alone", async () => {
	const page = await componentPage({ as: "editor" });
	await page.things.setRole({
		workspace: page.pi,
		party: { kind: "person", person: page.person },
		role: "editor",
		source: { kind: "manual" },
		by: TEST_MAKER,
	});
	page.render(<Home />);
	await page.screen.findByText("Your Pi");
	await page.loaded();
	assert.equal(page.screen.queryByRole("switch"), null);
});

it("shows a reader who isn't in Pi the greeting alone", async () => {
	const page = await componentPage({ as: "editor" });
	page.render(<Home />);
	await page.screen.findByText("Nothing waits for you.");
	await page.loaded();
	assert.equal(document.querySelector('[data-amp-home-section="needs"]'), null, "no sections");
	assert.equal(page.screen.queryByText("Your Pi"), null);
});

it("puts a failed session in Needs you and a working one in Working now, and counts them", async () => {
	const page = await componentPage({ as: "owner" });
	folder = await madeFolder({});
	const broke = await madeSession(page.pi, "Broke the build", folder);
	const busy = await madeSession(page.pi, "Busy refactor", folder);
	await madeSession(page.pi, "Resting", folder);
	const kind = SessionWorkspace.name;
	await page.things.setFacts({ row: broke, kind, attention: "failed" });
	await page.things.setFacts({ row: busy, kind, attention: "working" });
	page.render(<Home />);
	await waitFor(() =>
		assert.equal(text("[data-amp-home-summary]"), "One session waits for you. One session is working."),
	);
	const needs = document.querySelector('[data-amp-home-needs="failed"]');
	assert.match(needs?.textContent ?? "", /^Broke the build.*Failed/);
	assert.match(text('[data-amp-home-section="working"]'), /^Working nowBusy refactor/);
	await waitFor(() => assert.match(text('[data-amp-home-section="working"]'), /No project/));
	const earlier = [...document.querySelectorAll("[data-amp-home-earlier]")].map((row) => row.textContent ?? "");
	assert.equal(earlier.length, 1, "the other two are not Earlier's");
	assert.match(earlier[0] ?? "", /^Resting/);
	// Back at rest, each goes back to Earlier.
	await page.things.setFacts({ row: broke, kind, attention: "none" });
	await page.things.setFacts({ row: busy, kind, attention: "none" });
	await waitFor(() => assert.equal(document.querySelectorAll("[data-amp-home-earlier]").length, 3));
	assert.equal(text("[data-amp-home-summary]"), "Nothing waits for you.");
	assert.equal(document.querySelector('[data-amp-home-section="working"]'), null);
	assert.match(text('[data-amp-home-section="needs"]'), /All caught up/);
});

it("draws no Plan limits without Model usage", async () => {
	const page = await componentPage({ as: "owner" });
	const provider = (await madeProvider(page.pi)) as ProviderId;
	page.render(<AccountLimits provider={provider} />);
	await page.loaded();
	assert.equal(document.querySelector('[data-amp-home-section="limits"]'), null);
	assert.deepEqual(page.errors, []);
});
