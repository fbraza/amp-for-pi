// Kurowire in Amp's look and layout: a project with a grid (an operator, agents at work and done, a note, uplinks)
// beside a project without one. The grid in a light and a dark theme, Projects (the grid projects, the others under
// their fold, a grid made from New grid) and Sessions without the grid's agents.

import { mkdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Context,
	BACKGROUND_CONTEXT as context,
	idOf,
	type SessionId,
	ThingsList,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, callAnswer, ids, owner, testModelProvider, within } from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "kurowire/contract";
import { pause, pick, settle, shown, unhover } from "../../../../test-kit/actions.ts";
import { git } from "../../../../test-kit/git.ts";
import { startTestPi } from "../../../../test-kit/test-pi.ts";
import { LOADED, noPageErrors, shot, still, withLook } from "../kit.ts";

/** What the case uses of the grid's edit tick (Kurowire's `GridKind`). */
type GridEdit = {
	addAgent(args: Record<string, unknown>, ctx: Context): Promise<{ readonly id: SessionId }>;
	addNote(args: Record<string, unknown>, ctx: Context): Promise<unknown>;
};

const KUROWIRE = fileURLToPath(new URL("../../../../node_modules/kurowire", import.meta.url));

async function folder(name: string): Promise<string> {
	const path = join(await realpath(tmpdir()), "amp-kurowire-shots", `${Date.now()}`, name);
	await mkdir(path, { recursive: true });
	await writeFile(join(path, "README.md"), `# ${name}\n`);
	git(path, "init", "-q", "-b", "main");
	git(path, "add", "-A");
	git(path, "commit", "-qm", "first");
	return path;
}

it("takes pictures of Kurowire in Amp", { skip: BROWSER_SKIP }, async (test) => {
	const pi = await startTestPi({ ...LOADED, others: [KUROWIRE] });
	test.after(() => pi.close());
	const { browser, server } = pi.page;
	const person = (await owner(server, context)).person;
	const by = { kind: "person", person } as const;

	const { home, grid } = await server.host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		const root = await things.pi({}, ctx);
		const project = async (name: string, dir: string) =>
			(
				await makeWorkspace(
					things,
					Project,
					{ workspace: root, name, input: { folder: (await folder(dir)) as never }, by },
					ctx,
				)
			).workspace;
		const home = await project("Ticket shop", "ticket-shop");
		const plain = await project("Cite", "pi-cite");
		await makeWorkspace(things, SessionWorkspace, { workspace: plain, name: "Citation styles", input: {}, by }, ctx);
		const { thing } = await makeThing(things, GridKind, { workspace: home, name: "Launch", input: {}, by }, ctx);
		return { home, grid: thing };
	}, context);

	const link = await server.client(await owner(server, context), context);
	const onGrid = <T>(fn: (edit: GridEdit, ctx: Context) => Promise<T>) =>
		link.root(async (ctx) => {
			const ref = await ctx.get(GridKind.contract, { workspace: home, thing: grid });
			const edit = withTicks(ref, "edit");
			if (edit === undefined) throw new Error("no edit on the grid");
			return fn(edit as unknown as GridEdit, ctx);
		}, context);
	// Each agent has a scripted model of its own, so the grid shows one at work, one done and one that asks.
	const add = async (name: string, script: readonly string[], more: Record<string, unknown>) => {
		const { id } = await onGrid((edit, ctx) => edit.addAgent({ name, ...more }, ctx));
		const provider = await testModelProvider(
			server,
			{ workspace: home, by: await owner(server, context), script: [...script], name: `Demo ${name}` },
			context,
		);
		await link.root(async (ctx) => {
			const things = await ctx.get(ThingsList, { workspace: id, kind: AgentKind.name, from: "" });
			const listed = await until(things.list, (list) => list.rows.length > 0, within("its agent", ctx));
			const thing = idOf(AgentKind, listed.rows[0] as never);
			const agent = await ctx.get(AgentKind.contract, { workspace: id, thing: thing as never });
			const conversation = await until(agent.main as never, (key) => key !== null, within("its main", ctx));
			const configure = withTicks(agent, "configure");
			await configure?.setModel(
				{ conversation: conversation as never, model: { provider, model: ids.model("faux-1"), thinking: "off" } },
				ctx,
			);
		}, context);
		return id;
	};
	const tell = (id: SessionId, text: string) =>
		server.host.root(async (ctx) => {
			const session = await ctx.get(SessionControl, { session: id });
			await session.send(
				{ text, author: { kind: "person", person, name: "Fbraza" }, requestId: `${Math.random()}` },
				ctx,
			);
		}, context);

	const lead = await add("Lead", [], { operator: true, x: 0, y: 0 });
	const working = [callAnswer("bash", { command: "sleep 120" })];
	const builder = await add("Builder", working, { x: 520, y: 0, linkTo: [lead] });
	const reviewer = await add("Reviewer", ["Reviewed: two small findings, both fixed."], {
		x: 520,
		y: 600,
		linkTo: [lead],
	});
	const designer = await add("Designer", [], { x: 0, y: 600, linkTo: [lead] });
	await onGrid((edit, ctx) =>
		edit.addNote({ name: "Roadmap", text: "- Checkout endpoint\n- Payment screen\n- Review", x: 1040, y: 0 }, ctx),
	).catch((error) => console.log("addNote:", String(error)));
	await tell(builder, "Build the checkout endpoint.");
	await new Promise((done) => setTimeout(done, 1500));
	await tell(reviewer, "Review the endpoint.");
	await new Promise((done) => setTimeout(done, 1500));
	await tell(designer, "Draw the payment screen.");

	await pi.page.open("/?app=pi.coding.app");
	await withLook(pi, false);
	await browser.evaluate("history.back()");
	await browser.click('[data-amp-icon-strip] [aria-label="Projects"]');
	await shown(browser, "[data-amp-sidebar] [data-coding-places]");
	await browser.evaluate(
		`for (const fold of document.querySelectorAll('[data-coding-places] [data-coding-fold][aria-expanded="false"]')) fold.click()`,
	);
	const launch = `[...document.querySelectorAll("[data-coding-places] [data-coding-thing]")].find((row) => row.textContent.includes("Launch"))`;
	await browser.wait(`${launch} !== undefined`);
	await browser.evaluate(`${launch}.click()`);
	await shown(browser, "[data-kurowire]");
	await settle();
	for (const [theme, scheme] of [
		["catppuccin-mocha", "light"],
		["catppuccin-mocha", "dark"],
		["lights-out", "dark"],
	] as const) {
		await browser.evaluate(`document.documentElement.dataset.ampLookTheme = ${JSON.stringify(theme)}`);
		await browser.colorScheme(scheme);
		await unhover(browser);
		await settle();
		await browser.screenshot(shot(`kurowire-grid-${theme}-${scheme}`));
	}
	await browser.evaluate(`document.querySelector('[data-kurowire-folder="Launch"]')?.click()`);
	await settle();
	await unhover(browser);
	// The agent at work pulses as a working session does, its dots out of sight.
	const atWork = `[...document.querySelectorAll("[data-kurowire-folder-item]")].find((item) => item.textContent.includes("Builder"))`;
	await browser.wait(
		`${atWork}?.querySelector("svg")?.getAnimations().some((animation) => animation.playState === "running") === true`,
	);
	await browser.wait(`${atWork}.querySelector('[data-session-mark="working"]').getBoundingClientRect().width <= 1`);
	await browser.screenshot(shot("kurowire-folder-dark"));
	await browser.colorScheme("light");
	await browser.evaluate(`document.documentElement.dataset.ampLookTheme = "catppuccin-mocha"`);
	await settle();
	await browser.screenshot(shot("kurowire-folder-light"));
	// Projects: the project with a grid alone, the other under its fold; New grid's menu.
	await browser.evaluate(`document.documentElement.dataset.ampLookTheme = "catppuccin-mocha"`);
	await browser.colorScheme("light");
	const grids = "[data-amp-grid-projects]";
	const others = "[data-amp-other-projects]";
	const says = (within: string, words: string) =>
		`document.querySelector(${JSON.stringify(within)})?.textContent.includes(${JSON.stringify(words)}) === true`;
	await browser.wait(says(grids, "Ticket shop"));
	await browser.wait(`!(${says(grids, "Cite")})`);
	await browser.click(`${others} > section > button`);
	await browser.wait(says(others, "Cite"));
	await browser.wait(`!(${says(others, "Ticket shop")})`);
	await still(browser, "kurowire-projects", ["[data-amp-sidebar]"]);
	await browser.click("[data-amp-new-grid]");
	await shown(browser, "[data-amp-new-grid-in]");
	await pause(300);
	await browser.screenshot(shot("kurowire-new-grid"));
	// A grid made from the menu, in the project that had none: it opens, and the project joins the grid projects.
	await pick(browser, "^Cite$");
	await browser.wait(says(grids, "Cite"));
	await shown(browser, "[data-kurowire]");

	// Sessions: the grid's agents are on their grid, not here; the other sessions are.
	await browser.click('[data-amp-icon-strip] [aria-label="Sessions"]');
	const list = "[data-amp-sidebar]";
	await browser.wait(says(list, "Citation styles"));
	for (const agent of ["Lead", "Builder", "Reviewer", "Designer"]) await browser.wait(`!(${says(list, agent)})`);
	await still(browser, "kurowire-sessions", ["[data-amp-sidebar]"]);
	noPageErrors(browser);
});
