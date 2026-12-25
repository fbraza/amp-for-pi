// The Radius source on the server: a usage source for Radius's model provider (the kind `pi.radius.models`), read
// with this Pi's own sign-in to Radius, the one its models come through. The access is read at each read, so a
// sign-out stops the reads and a new sign-in is used at once.

import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { RadiusAccess, type RadiusAccessValue } from "@earendil-works/pi-roam/v1/server/radius";
import { type UsageSource, UsageSources } from "../model-usage/contract.server.ts";
import { radiusUsagePlugin } from "./plugin.ts";
import { readRadius } from "./usage.ts";

/** Radius's model provider kind, by name: the Radius plugin's contract names it so. */
export const RADIUS_MODELS = "pi.radius.models";

/** The source: Radius's model provider, through the access `access` gives now. */
export function radiusSource(
	access: () => RadiusAccessValue | undefined,
	fetch: typeof globalThis.fetch = globalThis.fetch,
): UsageSource {
	return {
		id: "radius",
		matches: (account) => account.kind === RADIUS_MODELS,
		read: (read) => readRadius(access(), read, fetch),
	};
}

export default defineFacet((host) => {
	// An object of its own: the access is a registry it waits on, while Radius's plugin is on.
	contribute(host, radiusUsagePlugin.id("source"), (self) => {
		const access = self.registry(RadiusAccess);
		self.contribute(UsageSources, [radiusSource(() => access.value)]);
	});
});
