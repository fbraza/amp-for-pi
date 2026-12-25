// The Anthropic source on the server: a usage source for Anthropic model providers (pi-ai's `anthropic`), contributed
// for as long as this plugin is on. Turning it off takes Anthropic's limits out of the picker and nothing else.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { type UsageSource, UsageSources } from "../model-usage/contract.server.ts";
import { readAnthropic } from "./usage.ts";

/** The source: every Anthropic account; a subscription's limits are read, an API key's are none. */
export function anthropicSource(fetch: typeof globalThis.fetch = globalThis.fetch): UsageSource {
	return {
		id: "anthropic",
		matches: (account) => account.providerType === "anthropic",
		read: (read) => readAnthropic(read, fetch),
	};
}

export default defineFacet((_host, self) => {
	self.contribute(UsageSources, [anthropicSource()]);
});
