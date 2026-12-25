// A throwaway Pi to look at the plugin in: a test server on a temporary data directory (never your Pi), headless
// Chromium signed in to it as its owner, and a model that answers from a script.

import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	callAnswer,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";

const PLUGIN = fileURLToPath(new URL("../", import.meta.url));

/** Folders of the plugin's that are no part of it, `node_modules` above all: a plugin never lies inside another. */
const LEFT_OUT: ReadonlySet<string> = new Set(["node_modules", "screenshots", "test", "shots"]);

const ANSWER = `I looked through the repository. Here is the short version.

## What changed

- The checkout page loads with \`defer\`, so it no longer blocks on the maps script.
- The web font is preloaded and swaps in, so text paints right away.

\`\`\`ts
export function total(items: readonly Item[]): number {
	return items.reduce((sum, item) => sum + item.price * item.count, 0); // cents
}
\`\`\`

| Metric | Before | After |
| --- | --- | --- |
| First paint | 3.8 s | 1.2 s |

See [the preview](https://example.com) for details.`;

/** The model's answers in turn: a command and its report, then a command that keeps the agent working. */
const SCRIPT: readonly string[] = [
	callAnswer("bash", { command: "ls -la" }),
	ANSWER,
	callAnswer("bash", { command: "sleep 30" }),
	"Done.",
];

/** A test server with the plugins, its model, and the browser signed in as the owner. */
function opened(plugin: string, others: readonly string[]): Promise<OpenedPage> {
	return openPage(
		{
			plugins: [plugin, TEST_MODEL_PROVIDER, ...others],
			viewport: DESKTOP,
			colorScheme: "dark",
			as: async (server, ctx) => {
				const person = await owner(server, ctx);
				const workspace: WorkspaceId = (await thingsStore(server.host, ctx)).pi;
				await testModelProvider(server, { workspace, by: person, script: SCRIPT }, ctx);
				return person;
			},
		},
		context,
	);
}

export type TestPi = {
	readonly page: OpenedPage;
	/** Closes the browser and the server and removes the plugin's copy. */
	close(): Promise<void>;
};

/** Starts the test Pi with a copy of this plugin and `others` (plugin folders without `node_modules`). */
export async function startTestPi(others: readonly string[]): Promise<TestPi> {
	const root = await mkdtemp(join(tmpdir(), "amp-layout-"));
	const copy = join(root, "amp-layout");
	const filter = (source: string) => !LEFT_OUT.has(basename(source));
	// The plugin's own dependencies go with it (the usage contract's copy, `@fbraza/model-usage`), none of its tools.
	const own = (source: string) => {
		const path = relative(PLUGIN, source).split(sep);
		if (path[0] !== "node_modules") return filter(source);
		return path.length === 1 || path[1] === "@fbraza";
	};
	await cp(PLUGIN, copy, { recursive: true, filter: own });
	// The pictures' preview over the shipped one, which answers nothing (`picker/preview.ts`). Its `../picker/` imports
	// resolve from either folder.
	const pictures = await readFile(fileURLToPath(new URL("./preview.pictures.ts", import.meta.url)), "utf8");
	await writeFile(join(copy, "picker", "preview.ts"), pictures);
	// The other plugins' copies, each without what is no part of it (its `node_modules` above all).
	const copies = await Promise.all(
		others.map(async (folder) => {
			const each = join(root, basename(folder));
			await cp(folder, each, { recursive: true, filter });
			return each;
		}),
	);
	const remove = () => rm(root, { recursive: true, force: true });
	let page: OpenedPage;
	try {
		page = await opened(copy, copies);
	} catch (error) {
		await remove();
		throw error;
	}
	return {
		page,
		close: async () => {
			await page.close(context);
			await remove();
		},
	};
}
