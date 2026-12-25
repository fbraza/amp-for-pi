// The usage a page test's server answers, set in the test process: the test source's reading (`usage-source/`), and a
// model provider for it to know.

import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { caseServer, owner, testModelProvider } from "@earendil-works/pi-roam/v1/testing";
import type { UsageReading } from "../plugins/model-usage/contract.server.ts";
import { SET_USAGE } from "./usage-source/server.ts";

/** Has the test source answer `reading` for every test model provider, from now on. */
export async function setUsage(reading: UsageReading): Promise<void> {
	const set = Reflect.get(globalThis, SET_USAGE) as (reading: UsageReading) => void;
	set(reading);
}

/** A test model provider in `workspace`. */
export async function madeProvider(workspace: WorkspaceId): Promise<string> {
	const server = caseServer();
	return testModelProvider(server, { workspace, by: await owner(server, context) }, context);
}
