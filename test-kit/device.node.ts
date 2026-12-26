// This device as the page tests use it, in the test process (`componentPage`'s `.node.ts`): folders and git
// repositories made under one temporary folder, a session working in one of them, whether a folder is there, and the
// folder's removal.

import { mkdir, mkdtemp, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { caseServer } from "@earendil-works/pi-roam/v1/testing";
import { git } from "./git.ts";
import { sessionIn, thisDevice } from "./sessions.ts";

/** A new temporary folder holding `files` (a text by its path; one ending in `/` a folder), by its real path. */
export async function madeFolder(files: Readonly<Record<string, string>>): Promise<string> {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "amp-page-")));
	await written(folder, files);
	return folder;
}

/** Writes `files` below `folder`; a `null` text removes its file. */
export async function written(folder: string, files: Readonly<Record<string, string | null>>): Promise<void> {
	for (const [path, text] of Object.entries(files)) {
		const at = join(folder, path);
		if (text === null) await rm(at, { recursive: true });
		else if (path.endsWith("/")) await mkdir(at, { recursive: true });
		else {
			await mkdir(dirname(at), { recursive: true });
			await writeFile(at, text);
		}
	}
}

/** Runs `git` in `folder`, one command a list of words. */
export async function gitIn(folder: string, ...commands: readonly (readonly string[])[]): Promise<void> {
	for (const words of commands) git(folder, ...words);
}

/** Removes what `madeFolder` made. */
export async function removed(folder: string): Promise<void> {
	await rm(folder, { recursive: true, force: true });
}

/** This device's machine on the case's server. */
export async function deviceOf(): Promise<string> {
	return (await thisDevice(caseServer(), context)).device;
}

/** A session named `name` in `workspace`, working in `folder` of this device. */
export async function madeSession(workspace: WorkspaceId, name: string, folder: string): Promise<WorkspaceId> {
	return sessionIn(caseServer(), { workspace, name, folder }, context);
}

/** Whether `path` names a folder on this device. */
export async function isFolder(path: string): Promise<boolean> {
	return (await stat(path).catch(() => undefined))?.isDirectory() === true;
}
