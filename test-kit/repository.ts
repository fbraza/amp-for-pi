// A copy of this repository's plugins for a test server, in a temporary folder of its own, with any test plugins
// beside them. Not the repository itself: a test server's build copies Pi Roam's contracts (`/v1/providers`,
// `/v1/server/radius`) from the Pi Roam it runs, here the repository's own `node_modules`, and a file under a
// plugin repository's `node_modules` is refused as outside the plugin's root. A Pi runs its own Pi Roam from
// elsewhere, so the plugins themselves import those contracts as any plugin does.
//
// The copy keeps the repository's paths (`plugins/<name>`), so a plugin's relative import of another's contract
// (`../../model-usage/contract.web.ts` from `plugins/amp-layout/picker/`) still resolves inside it.

import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** This repository's folder. */
export const REPOSITORY = fileURLToPath(new URL("../", import.meta.url));

/** A plugin folder's parts that are no part of the plugin: its tests, its pictures and their code. */
const LEFT_OUT: ReadonlySet<string> = new Set(["test", "screenshots", "shots"]);

/** Files never copied, wherever they are. */
const NEVER: ReadonlySet<string> = new Set(["node_modules", ".DS_Store"]);

/** A test plugin made for the copy: its folder's name under `plugins/`, its manifest's name and its server facet. */
export type TestPlugin = { readonly folder: string; readonly name: string; readonly server: string };

export type CopyOptions = {
	/** Folders of this repository copied for their files only, not loaded: a contract another plugin imports. */
	readonly alongside?: readonly string[];
	/** Plugin folders from anywhere, each copied to and loaded from the given path of the copy. */
	readonly folders?: Readonly<Record<string, string>>;
	/** Test plugins written into the copy, loaded beside the others. */
	readonly extra?: readonly TestPlugin[];
	/** Files written over the copy's, by path in it (the pictures' `preview.ts`). */
	readonly overlays?: Readonly<Record<string, string>>;
	/** Packages of this repository's `node_modules` a plugin imports (another plugin's contract), copied beside it. */
	readonly packages?: readonly string[];
};

export type CopiedRepository = { readonly dir: string; remove(): Promise<void> };

/** Copies `folder` to `to`, without its tests and pictures nor any `node_modules`. */
function copyPlugin(folder: string, to: string): Promise<void> {
	return cp(folder, to, {
		recursive: true,
		filter: (source) => {
			if (NEVER.has(basename(source))) return false;
			const [first = ""] = relative(folder, source).split(sep);
			return !LEFT_OUT.has(first);
		},
	});
}

/** A copy of `plugins` (this repository's folders, `plugins/<name>`) and the options' others, as one repository. */
export async function copiedRepository(
	plugins: readonly string[],
	{ alongside = [], folders = {}, extra = [], overlays = {}, packages = [] }: CopyOptions = {},
): Promise<CopiedRepository> {
	const folder = await mkdtemp(join(tmpdir(), "amp-for-pi-test-"));
	const dir = join(folder, "amp-for-pi");
	for (const name of packages)
		await copyPlugin(join(REPOSITORY, "node_modules", name), join(dir, "node_modules", name));
	for (const plugin of [...plugins, ...alongside]) await copyPlugin(join(REPOSITORY, plugin), join(dir, plugin));
	for (const [at, from] of Object.entries(folders)) await copyPlugin(from, join(dir, at));
	for (const { folder: at, name, server } of extra) {
		const each = join(dir, "plugins", at);
		await mkdir(each, { recursive: true });
		await writeFile(
			join(each, "plugin.json"),
			JSON.stringify({ name, version: "0.1.0", title: name, description: `${name}, for tests.` }),
		);
		await writeFile(
			join(each, "plugin.ts"),
			`import { plugin } from "@earendil-works/pi-roam/v1";\nexport const testPlugin = plugin(${JSON.stringify(name)});\n`,
		);
		await writeFile(join(each, "server.ts"), server);
	}
	for (const [at, text] of Object.entries(overlays)) await writeFile(join(dir, at), text);
	const listed = [...plugins, ...Object.keys(folders), ...extra.map(({ folder: at }) => `plugins/${at}`)];
	// A plugin imports a package only where the repository's `package.json` depends on it.
	const dependencies = Object.fromEntries(packages.map((name) => [name, "*"]));
	await writeFile(
		join(dir, "package.json"),
		JSON.stringify({ type: "module", chord: { plugins: listed }, dependencies }),
	);
	return { dir, remove: () => rm(folder, { recursive: true, force: true }) };
}
