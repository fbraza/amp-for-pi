// A group's icon and name on a page, over real folders of this device: a project's box and its own name, never
// its folder's; `folder-git` for a folder holding `.git`, the plain folder for one without or refused; each folder
// asked once for the page's life.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { waitFor } from "@testing-library/dom";
import { deviceOf, madeFolder, removed } from "../../../test-kit/device.node.ts";
import { GroupIcon } from "../sessions/group-icon.tsx";
import { GroupName, GroupTitle } from "../sessions/group-name.tsx";
import type { Machines } from "../sessions/machines.tsx";
import styles from "../styles/session-list.module.css";

let page: ComponentPage;
let device: MachineId;
let machines: Machines;
/** The folders: a repository and one without `.git`. */
let amp: string;
let notes: string;
let work: string;

beforeEach(async () => {
	page = await componentPage({ as: "owner" });
	device = (await deviceOf()) as MachineId;
	machines = { names: new Map(), here: new Set([device]), ready: true, ssh: new Set() };
	work = await madeFolder({ "amp/.git/": "", "notes/": "" });
	amp = `${work}/amp`;
	notes = `${work}/notes`;
});
afterEach(() => removed(work));

const iconOf = (folder: string): string | null | undefined =>
	document.querySelector(`[data-folder="${folder}"] [data-amp-group-icon]`)?.getAttribute("data-amp-group-icon");

const asked = (): string[] =>
	page.calls.log.flatMap(({ contract, method, args }) =>
		contract === Files.name && method === "entry" ? [(args[0] as { folder: string }).folder] : [],
	);

/** A group's icon for each folder; `twice`: a second for the first folder, sharing its answer. */
function Groups({ folders, twice = false }: { readonly folders: readonly string[]; readonly twice?: boolean }) {
	const groups = twice && folders[0] !== undefined ? [...folders, folders[0]] : folders;
	return (
		<>
			{groups.map((folder, index) => (
				<span data-folder={folder} key={index === folders.length ? `${folder} again` : folder}>
					<GroupIcon machines={machines} groupKey={{ kind: "folder", machine: device, folder }} root={page.pi} />
				</span>
			))}
		</>
	);
}

it("draws the plain folder where the question fails", async () => {
	page.calls.refuse(Files, "entry", new Error("the machine is out of reach"));
	page.render(<Groups folders={[amp]} />);
	await waitFor(() => assert.deepEqual(asked(), [amp]));
	await page.loaded();
	assert.equal(iconOf(amp), "folder", "a failure is no repository");
});

it("draws a folder holding .git as folder-git, any other as the plain folder, each asked once for the page's life, whoever draws it", async () => {
	page.render(<Groups folders={[amp, notes]} twice />);
	await waitFor(() => assert.equal(iconOf(amp), "repository"));
	await page.loaded();
	assert.equal(iconOf(notes), "folder");
	page.render(<Groups folders={[]} />);
	await waitFor(() => assert.equal(iconOf(amp), undefined, "gone"));
	page.render(<Groups folders={[amp, notes]} />);
	await waitFor(() => assert.notEqual(iconOf(amp), undefined));
	assert.equal(iconOf(amp), "repository", "known at once on its return");
	assert.deepEqual(asked().toSorted(), [amp, notes]);
});

it("draws a project's group with the project's box and its own name, asking nothing of its folder", async () => {
	const project = "cite" as WorkspaceId;
	// The sidebar's model as far as a project's name goes: Pi's name of the workspace.
	const model = {
		root: page.pi,
		source: { useName: (workspace: WorkspaceId) => ({ kind: "ready", value: workspace === project ? "Cite" : "" }) },
	} as unknown as RailModel;
	page.render(
		<span data-folder="cite">
			<GroupIcon machines={machines} groupKey={{ kind: "project", project }} root={page.pi} />
			<span data-name="">
				<GroupName machines={machines} model={model} groupKey={{ kind: "project", project }} />
			</span>
		</span>,
	);
	await waitFor(() => assert.equal(iconOf("cite"), "project"));
	assert.equal(document.querySelector("[data-name]")?.textContent, "Cite");
	await page.loaded();
	assert.deepEqual(asked(), [], "a project's icon is no folder's: nothing asked of its folder");
});

it("draws a project's start folder a step fainter and smaller than its name, in a header's muted words", async () => {
	page.render(
		<div data-amp-icon-strip="sidebar">
			<span className={styles.fold} data-head="">
				<GroupTitle aside="pi-cite" name="Cite" />
			</span>
		</div>,
	);
	const name = await waitFor(() => {
		const found = document.querySelector("[data-head] > :first-child");
		assert.ok(found);
		return found;
	});
	const aside = document.querySelector("[data-amp-project-folder]");
	assert.ok(aside, "the aside drawn");
	assert.equal(aside.textContent, "pi-cite");
	const [nameStyle, asideStyle] = [getComputedStyle(name), getComputedStyle(aside)];
	assert.notEqual(asideStyle.color, nameStyle.color, "the folder's color is not the name's");
	assert.ok(
		Number.parseFloat(asideStyle.fontSize) < Number.parseFloat(nameStyle.fontSize),
		`the folder smaller: ${asideStyle.fontSize} against ${nameStyle.fontSize}`,
	);
	page.render(
		<div data-amp-icon-strip="sidebar">
			<GroupTitle aside={undefined} name="pi-cite" />
		</div>,
	);
	await waitFor(() =>
		assert.equal(document.querySelector("[data-amp-project-folder]"), null, "named alike: no aside"),
	);
});
