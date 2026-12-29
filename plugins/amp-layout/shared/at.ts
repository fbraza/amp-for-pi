// Where things are, as the page and the server both name them: a conversation's location (a machine and a full path on
// it, Pi's `Location` with its folder as plain text, as the lists group and name it), and a machine or a folder on it
// as a person reaches it from a workspace (Files' `ReachAt`: the workspace whose access to the machine applies). One set of
// types for the Threads list, the palette, the repositories' answers and the server's machine check.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";

/** Where a conversation works: a machine and a full path on it. */
export type Location = { readonly machine: MachineId; readonly folder: string };

/** A machine as a person reaches it from a workspace (a session, a project, the root). */
export type MachineAt = { readonly workspace: WorkspaceId; readonly machine: MachineId };

/** A folder on a machine as a person reaches it from a workspace. */
export type FolderAt = MachineAt & { readonly folder: string };
