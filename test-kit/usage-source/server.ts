// The page tests' usage source: it knows the test model provider's accounts, and answers what a test sets
// (`usage.node.ts`), read at once: each setting is a source of its own to the core, which keeps a source's readings.
// roam-test: keeps state (the reading a test set)

import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { type UsageReading, type UsageSource, UsageSources } from "../../plugins/model-usage/contract.server.ts";

/** Where the source leaves its setter for the test process: the server's facets run in it, each built on its own. */
export const SET_USAGE = Symbol.for("amp-for-pi.test-usage");

export default defineFacet((host) =>
	contribute(host, "test.usage-source.readings", (self) => {
		const sources = self.writable<readonly UsageSource[]>([]);
		self.contribute(UsageSources, sources);
		let settings = 0;
		Reflect.set(globalThis, SET_USAGE, (reading: UsageReading) => {
			settings += 1;
			sources.set([
				{
					id: `test-${settings}`,
					matches: ({ kind }) => kind === "pi.test-model-provider.faux",
					read: async () => reading,
				},
			]);
		});
	}),
);
