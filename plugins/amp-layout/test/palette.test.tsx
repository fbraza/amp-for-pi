// The palette on a page: everything searched at first, its chips keeping one type and changing the field's
// words, the arrows moving the selection and Enter picking the selected command; its hold opening a fresh palette each
// time and running a pick once it closed. ⌘K over Pi's menu rests on the plugins' order in a Pi, which the stand-ins
// don't keep: the pictures (`screenshots/take.ts`) show it. Its places come from a rail's model (a stand-in of what the
// palette reads), its commands from a test plugin.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import {
	type ChildRow,
	defineFacet,
	PI_WORKSPACE,
	plugin,
	Translations,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { type Command, command, pageHold, useCommand } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import { PaletteHold } from "../palette/hold.tsx";
import { type PaletteChannel, paletteChannel } from "../palette/opener.ts";
import { Palette } from "../palette/palette.tsx";
import { useShareRail } from "../rail/shared-rail.ts";

const testPlugin = plugin("test.palette");
const words = testPlugin.messages({ en: { alpha: "Alpha thing", beta: "Beta thing" } });
const Alpha: Command = { id: testPlugin.id("alpha"), title: words.message("alpha") };
const Beta: Command = { id: testPlugin.id("beta"), title: words.message("beta") };

/** The commands each run, by id. */
let ran: string[] = [];

/** Two commands handled at the page level, in Plugins (not Pi's). */
const commands = defineFacet((_host, self) => {
	self.contribute(Translations, words.translations);
	command(self, Alpha);
	command(self, Beta);
	pageHold(self, function TestCommands() {
		useCommand(Alpha, () => {
			ran.push("alpha");
		});
		useCommand(Beta, () => {
			ran.push("beta");
		});
		return null;
	});
});

/** A project right below the root, as the rail's level answers it: the palette lists none. */
const CITE: ChildRow = {
	workspace: "01cite" as WorkspaceId,
	kind: Project.name,
	name: "Cite",
	leaf: false,
	presence: { kind: "inert" },
};

/** A workspace right below the root, neither a session nor a project. */
const RESEARCH: ChildRow = {
	...CITE,
	workspace: "01research" as WorkspaceId,
	kind: "test.workspace",
	name: "Research",
};

/** The root's level and a place's name, each one answer for the test's life, as a hold keeps its value. */
const LEVEL = { kind: "ready", value: { path: [PI_WORKSPACE], present: true, children: [CITE, RESEARCH] } } as const;
const NAME = { kind: "ready", value: "Cite" } as const;

/** The rail's model as far as the palette reads it: its root, its level, a place's name. */
const MODEL = {
	root: PI_WORKSPACE,
	rootPath: [PI_WORKSPACE],
	source: { useLevel: () => LEVEL, useName: () => NAME },
} as unknown as RailModel;

let page: ComponentPage;

beforeEach(async () => {
	ran = [];
	page = await componentPage({ facets: [{ name: "test.palette", facet: commands }] });
});

const field = () => document.querySelector<HTMLInputElement>("[data-amp-palette-field]");
const rowTitles = () =>
	[...document.querySelectorAll("[data-amp-palette-row]")].map((row) => row.textContent?.trim() ?? "");
const selectedTitle = () => document.querySelector("[data-amp-palette-row][data-selected]")?.textContent?.trim() ?? "";
const pressed = () => document.querySelector("[data-amp-filter][aria-pressed='true']")?.getAttribute("data-amp-filter");

/** The picks the palette handed its hold: each one's name, run at once as the hold runs it once closed. */
let picks: string[] = [];

/** The palette open, where nothing was focused, once the test plugin's commands are listed. */
async function openPalette(): Promise<void> {
	picks = [];
	page.render(
		<Palette
			close={() => {}}
			focused={null}
			gone={() => {}}
			model={MODEL}
			open
			pick={(name, run) => {
				picks.push(name);
				run();
			}}
		/>,
	);
	await waitFor(() => assert.ok(rowTitles().includes("Alpha thing"), "the test plugin's commands"));
}

it("searches everything, the field focused, the commands by group", async () => {
	await openPalette();
	assert.equal(field()?.placeholder, "Search Everything…");
	assert.equal(pressed(), "all");
	await waitFor(() => assert.ok(document.activeElement === field(), "the field focused"));
	assert.ok(rowTitles().includes("Beta thing"), "the other");
	assert.ok(document.querySelector("[data-amp-palette-heading='plugins']") !== null, "under Plugins");
	assert.ok(!rowTitles().includes("Search"), "not its own command");
	assert.equal(document.querySelector("[data-amp-palette-footer]")?.textContent, "EscClose");
	assert.deepEqual(page.errors, []);
});

it("keeps one type per chip, and says so in the field", async () => {
	await openPalette();
	await page.user.click(await page.screen.findByRole("button", { name: "Sessions" }));
	assert.equal(pressed(), "sessions");
	assert.equal(field()?.placeholder, "Search Sessions…");
	await waitFor(() => assert.deepEqual(rowTitles(), ["Research"]));
	await page.user.click(await page.screen.findByRole("button", { name: "Commands" }));
	assert.equal(field()?.placeholder, "Search Commands…");
	await waitFor(() => assert.ok(rowTitles().includes("Alpha thing"), "the commands"));
	assert.ok(!rowTitles().includes("Research"), "no workspace");
	assert.ok(document.activeElement === field(), "the field keeps the focus");
});

it("moves the selection with the arrows and picks the selected command on Enter", async () => {
	await openPalette();
	await page.user.type(field() as HTMLInputElement, "thing");
	await waitFor(() => assert.deepEqual(rowTitles().slice(0, 2), ["Alpha thing", "Beta thing"]));
	assert.equal(selectedTitle(), "Alpha thing");
	await page.user.keyboard("{ArrowDown}");
	assert.equal(selectedTitle(), "Beta thing");
	await page.user.keyboard("{ArrowUp}{ArrowUp}");
	assert.equal(selectedTitle(), rowTitles().at(-1));
	await page.user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
	assert.deepEqual(picks, [Beta.id]);
	assert.deepEqual(ran, ["beta"]);
});

/** A rail on the page (its model shared, as the sidebar shares it) and the palette's hold, opened by `channel`. */
function WithHold({ channel }: { readonly channel: PaletteChannel }) {
	useShareRail(MODEL);
	return <PaletteHold channel={channel} />;
}

it("runs a pick once the palette closed, and opens a fresh palette each time", async () => {
	const channel = paletteChannel();
	page.render(<WithHold channel={channel} />);
	// The hold listens once its effects ran: asked until it opens.
	for (let tries = 0; field() === null; tries++) {
		assert.ok(tries < 100, "the hold opens the palette");
		channel.ask(null);
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	await waitFor(() => assert.ok(rowTitles().includes("Beta thing"), "open, the commands listed"));
	await page.user.type(field() as HTMLInputElement, "beta");
	// Closed and opened again at once (during the close's motion where there is one): a fresh palette, no query kept.
	await page.user.keyboard("{Escape}");
	channel.ask(null);
	await waitFor(() => assert.equal(field()?.value, ""));
	await page.user.type(field() as HTMLInputElement, "beta");
	await waitFor(() => assert.equal(selectedTitle(), "Beta thing"));
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.ok(field() === null, "closed by the pick"));
	await waitFor(() => assert.deepEqual(ran, ["beta"]));
});

it("leaves the message search on Backspace only once its query is empty", async () => {
	page.render(
		<Palette close={() => {}} focused={null} gone={() => {}} model={MODEL} open pick={() => {}} start="hits" />,
	);
	await waitFor(() => assert.equal(field()?.placeholder, "Search Messages…"));
	await page.user.type(field() as HTMLInputElement, "ab");
	await page.user.keyboard("{Backspace}");
	// A query left: still the message search, its query one shorter.
	assert.equal(field()?.placeholder, "Search Messages…");
	assert.equal(field()?.value, "a");
	await page.user.keyboard("{Backspace}");
	assert.equal(field()?.placeholder, "Search Messages…");
	// Empty: Backspace goes back to everything.
	await page.user.keyboard("{Backspace}");
	await waitFor(() => assert.equal(field()?.placeholder, "Search Everything…"));
});
