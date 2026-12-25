// The home page tests' places, in the test process: a project below a workspace with its folder, made in the store as the tests' maker.
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { caseServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { TEST_MAKER } from "../../../test-kit/sessions.ts";

/** A project named `name` in `workspace`, its folder `folder`. */
export async function madeProject(workspace: WorkspaceId, name: string, folder: string): Promise<WorkspaceId> {
	const store = await thingsStore(caseServer().host, context);
	return store.makeWorkspace({ kind: Project.name, workspace, name, input: { folder }, by: TEST_MAKER }, context);
}
