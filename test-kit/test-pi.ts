// A throwaway Pi to look at the plugins in, for the pictures (`plugins/*/screenshots/take.ts`): a test server on a
// temporary data directory (never your Pi) with a copy of this repository's plugins (`repository.ts` says why a copy),
// headless Chromium signed in to it as its owner, and a model that answers from a script.

import { cp } from "node:fs/promises";
import { basename, join } from "node:path";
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
import { type CopyOptions, copiedRepository } from "./repository.ts";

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
function opened(plugin: string, others: readonly string[], script: readonly string[]): Promise<OpenedPage> {
	return openPage(
		{
			plugins: [plugin, TEST_MODEL_PROVIDER, ...others],
			viewport: DESKTOP,
			colorScheme: "dark",
			as: async (server, ctx) => {
				const person = await owner(server, ctx);
				const workspace: WorkspaceId = (await thingsStore(server.host, ctx)).pi;
				await testModelProvider(server, { workspace, by: person, script }, ctx);
				return person;
			},
		},
		context,
	);
}

export type TestPi = {
	readonly page: OpenedPage;
	/** Closes the browser and the server and removes the plugins' copy. */
	close(): Promise<void>;
};

/** What the test Pi loads: this repository's `plugins` (`plugins/<name>`), as `copiedRepository` copies them. */
export type TestPiOptions = CopyOptions & {
	readonly plugins: readonly string[];
	/**
	 * Plugin folders from outside this repository (dbachelder.threads), each copied without `node_modules` and `.git`.
	 */
	readonly others?: readonly string[];
	/** The model's answers in turn, in place of `SCRIPT`'s. */
	readonly script?: readonly string[];
};

/** Starts the test Pi with a copy of `plugins` and the options' others. */
export async function startTestPi({
	plugins,
	others = [],
	script = SCRIPT,
	...options
}: TestPiOptions): Promise<TestPi> {
	const repository = await copiedRepository(plugins, options);
	const remove = () => repository.remove();
	let page: OpenedPage;
	try {
		const copies = await Promise.all(
			others.map(async (folder) => {
				const each = join(repository.dir, "..", `other-${basename(folder)}`);
				const skipped = (source: string) => basename(source) === "node_modules" || basename(source) === ".git";
				await cp(folder, each, { recursive: true, filter: (source) => !skipped(source) });
				return each;
			}),
		);
		page = await opened(repository.dir, copies, script);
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
