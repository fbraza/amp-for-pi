// A copy of this repository's plugins for a test server, in a temporary folder of its own, with any test plugins
// beside them. Not the repository itself: a test server's build copies Pi Roam's contracts (`/v1/providers`,
// `/v1/server/radius`) from the Pi Roam it runs, here the repository's own `node_modules`, and a file under a
// plugin repository's `node_modules` is refused as outside the plugin's root. A Pi runs its own Pi Roam from
// elsewhere, so the plugins themselves import those contracts as any plugin does.

import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY = fileURLToPath(new URL("../", import.meta.url));

/** A test plugin: its folder's name, its manifest's name and its server facet's source. */
export type TestPlugin = { readonly folder: string; readonly name: string; readonly server: string };

/** A copy of `plugins` (this repository's folders) and `extra`, as one repository; `remove` takes it away. */
export async function copiedRepository(
	plugins: readonly string[],
	extra: readonly TestPlugin[] = [],
): Promise<{ readonly dir: string; remove(): Promise<void> }> {
	const folder = await mkdtemp(join(tmpdir(), "model-usage-test-"));
	const dir = join(folder, "model-usage");
	for (const plugin of plugins) {
		await cp(join(REPOSITORY, plugin), join(dir, plugin), {
			recursive: true,
			filter: (source) => !source.includes(`${plugin}/test`),
		});
	}
	for (const { folder: at, name, server } of extra) {
		await mkdir(join(dir, at));
		await writeFile(
			join(dir, at, "plugin.json"),
			JSON.stringify({ name, version: "0.1.0", title: name, description: `${name}, for tests.` }),
		);
		await writeFile(
			join(dir, at, "plugin.ts"),
			`import { plugin } from "@earendil-works/pi-roam/v1";\nexport const testPlugin = plugin(${JSON.stringify(name)});\n`,
		);
		await writeFile(join(dir, at, "server.ts"), server);
	}
	const listed = [...plugins, ...extra.map(({ folder: at }) => at)];
	await writeFile(join(dir, "package.json"), JSON.stringify({ type: "module", chord: { plugins: listed } }));
	return { dir, remove: () => rm(folder, { recursive: true, force: true }) };
}
