// A group's place icon on page stand-ins, over a stand-in of the files plugin's `Files`: `folder-git` for a folder
// holding `.git`, the plain folder for one without, refused or failing; each folder asked once for the page's life.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { allow, constant, BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { type PageStandIns, pageStandIns, type StandIn } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { PlaceIcon } from "../threads/place-icon.tsx";
import type { Machines } from "../threads/session-row.tsx";

const root = "root" as WorkspaceId;
const machines: Machines = { names: new Map(), here: new Set(["mac"]), ready: true, ssh: new Set() };

/** What the machine holds by folder: a `.git` folder, nothing, or a failure. */
const FOLDERS: Readonly<Record<string, "repository" | "plain" | "fails">> = {
	"/work/amp": "repository",
	"/work/notes": "plain",
	"/work/gone": "fails",
};

/** `Files` for any place and machine, as the owner reaches it (Use): only `entry` answers, as the test says. */
const files: StandIn = {
	serve: (host, calls) => {
		const refused = () => Promise.reject(new Error("not served"));
		host.serve(
			Files,
			(params, _principal, _admitted, _self) => ({
				home: constant({ kind: "failed" as const, details: "not served" }),
				access: constant({ kind: "use" as const }),
				refresh: refused,
				folder: refused,
				makeFolder: refused,
				nearestFolder: refused,
				info: refused,
				search: refused,
				complete: refused,
				read: refused,
				download: refused,
				page: refused,
				upload: refused,
				attach: refused,
				entry: (args, ctx) => calls.answer({ contract: Files.name, params, method: "entry", args }, ctx),
			}),
			{ admit: () => constant(allow({ access: "use" as const })) },
		);
	},
};

let page: PageStandIns;

beforeEach(async () => {
	page = await pageStandIns(
		{
			serve: [files],
			answers: ({ method, args }) => {
				if (method !== "entry") return undefined;
				const { folder, name } = args as { folder: string; name: string };
				assert.equal(name, ".git");
				const held = FOLDERS[folder];
				if (held === "fails") throw new Error("the machine is out of reach");
				if (held === "plain") return { kind: "absent" };
				return {
					kind: "present",
					entry: { name, path: `${folder}/${name}`, kind: "directory", size: 0, modified: 0 },
				};
			},
		},
		context,
	);
});
afterEach(() => page.close(context));

const iconOf = (folder: string): string | null | undefined =>
	document.querySelector(`[data-folder="${folder}"] [data-amp-place-icon]`)?.getAttribute("data-amp-place-icon");

const asked = (): string[] =>
	page.log.calls.flatMap(({ method, args }) => (method === "entry" ? [(args as { folder: string }).folder] : []));

/** A group's icon for each folder; `twice`: a second for the first folder, sharing its answer. */
function Groups({ folders, twice = false }: { readonly folders: readonly string[]; readonly twice?: boolean }) {
	const groups = twice && folders[0] !== undefined ? [...folders, folders[0]] : folders;
	return (
		<>
			{groups.map((folder, index) => (
				<span data-folder={folder} key={index === folders.length ? `${folder} again` : folder}>
					<PlaceIcon
						machines={machines}
						place={{ kind: "folder", machine: "mac" as MachineId, folder }}
						root={root}
					/>
				</span>
			))}
		</>
	);
}

it("draws a folder holding .git as folder-git, any other as the plain folder", async () => {
	page.render(<Groups folders={["/work/amp", "/work/notes", "/work/gone"]} />);
	await waitFor(() => assert.equal(iconOf("/work/amp"), "repository"));
	await waitFor(() => assert.deepEqual(asked().toSorted(), ["/work/amp", "/work/gone", "/work/notes"]));
	assert.equal(iconOf("/work/notes"), "folder");
	assert.equal(iconOf("/work/gone"), "folder", "a failure is no repository");
	assert.ok(document.querySelector('[data-folder="/work/amp"] circle') !== null, "folder-git's circle");
	assert.ok(document.querySelector('[data-folder="/work/notes"] circle') === null, "the plain folder");
});

it("asks about a folder once for the page's life, whoever draws it", async () => {
	page.render(<Groups folders={["/work/amp"]} twice />);
	await waitFor(() => assert.equal(iconOf("/work/amp"), "repository"));
	page.render(<Groups folders={[]} />);
	page.render(<Groups folders={["/work/amp"]} />);
	assert.equal(iconOf("/work/amp"), "repository", "known at once on its return");
	assert.deepEqual(asked(), ["/work/amp"]);
});

it("draws the machine's and No Project's icons without asking", async () => {
	page.render(
		<>
			<PlaceIcon machines={machines} place={{ kind: "machine", machine: "steamos" as MachineId }} root={root} />
			<PlaceIcon machines={machines} place={{ kind: "none" }} root={root} />
		</>,
	);
	const marks = () =>
		[...document.querySelectorAll("[data-amp-place-icon]")].map((icon) => icon.getAttribute("data-amp-place-icon"));
	await waitFor(() => assert.deepEqual(marks(), ["machine", "none"]));
	assert.deepEqual(asked(), []);
});
