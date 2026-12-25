// The repository as Pi loads it (a copy: `repository.ts` says why): the core and both source plugins build and start beside Pi's built-ins, and the
// sources are in `UsageSources` in their plugins' order, the Radius one while Pi is not signed in to Radius too (it
// reads the access at each read). Turning a source plugin off takes its source out, the other stays.

import assert from "node:assert/strict";
import { dirname } from "node:path";
import { after, before, it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { type TestServer, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { copiedRepository } from "../../../test-kit/repository.ts";
import { UsageSources } from "../contract.server.ts";

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;

before(async () => {
	repository = await copiedRepository(["plugins/model-usage", "plugins/usage-anthropic", "plugins/usage-radius"]);
	// In a shared plugin root, as an owner's plugins are, not among the plugins under test: those are required, and
	// a required plugin can't be turned off.
	t = await testServer({ sharedRoot: dirname(repository.dir) }, context);
});

after(async () => {
	await t?.close(context);
	await repository?.remove();
});

it("serves the sources of the plugins that are on, in their plugins' order", async () => {
	const sources = await t.host.registry(UsageSources, context);
	const ids = () => sources.value.map(({ value }) => value.id);
	await until(sources, () => ids().length === 2, within("both sources", context));
	assert.deepEqual(ids(), ["anthropic", "radius"]);
	const runtime = (await t.host.registry(ServerRuntime, context)).value;
	const off = await runtime.plugins.change(
		{ kind: "switch", request: { plugins: ["fbraza.usage-anthropic"], on: false } },
		context,
	);
	assert.notEqual(off.kind, "refused");
	await until(sources, () => ids().join() === "radius", within("the Radius source alone", context));
});
