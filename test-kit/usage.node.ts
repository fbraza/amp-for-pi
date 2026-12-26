// A model provider a page test's server has, made in the test process.

import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { caseServer, owner, testModelProvider } from "@earendil-works/pi-roam/v1/testing";

/** A test model provider in `workspace`. */
export async function madeProvider(workspace: WorkspaceId): Promise<string> {
	const server = caseServer();
	return testModelProvider(server, { workspace, by: await owner(server, context) }, context);
}
