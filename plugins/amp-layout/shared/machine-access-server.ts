// What a caller may do on a machine from a workspace, and the machine's host to do it with: the one check every server
// part of the layout runs before it runs a command or reads a path on a machine for someone (the pull requests' `gh`,
// the Files view's git). Pi keeps its own copies private (`checkUse` in its terminals, `foundAt`/`reached` in `Vcs`),
// so this is theirs again over what Pi Roam 1.10.0 exports: the machine rule for a command (`checkCommand`:
// `checkMachine` over `machineAnswer`, `/v1/server/environments`: Use of a person, Work of an agent, the server
// always), and Files' rule for reading paths, as an object's admission (`admitMachine` over `placeAccess`,
// `/v1/server/files`: Use anywhere, Read inside the workspace's folders), each refusal in Pi's own words. An object
// admitted so reads for its followers, who have no caller's context: it takes its reach from the workspace's folders it
// holds (`reachOfFolders`). The machine is reached through the keeper (`reachMachine`, `MachineConnections`) only once
// the caller passed, and again at each use: a host is valid only while its connection lasts.

import {
	type Admission,
	type AdmitSelf,
	allow,
	type Caller,
	type Context,
	type Ctx,
	constant,
	deny,
	invalid,
	type PiRoamPrincipal,
	type Reference,
	type Watchable,
} from "@earendil-works/pi-roam/v1";
import type { FilesAdmitted } from "@earendil-works/pi-roam/v1/files";
import { callerOfPrincipal, type Things } from "@earendil-works/pi-roam/v1/server";
import {
	checkMachine,
	type MachineHost,
	type MachineKeep,
	machineAnswer,
	reachMachine,
} from "@earendil-works/pi-roam/v1/server/environments";
import { foldersNow, type PlaceFoldersOf, type PlaceReach, placeAccess } from "@earendil-works/pi-roam/v1/server/files";
import type { MachineAt } from "./at.ts";
import { messages } from "./messages.ts";

/** What a reader reaches: all of the machine (`use`), or only the workspace's folders (`read`, full paths). */
type CallerReach = Exclude<PlaceReach, { readonly kind: "none" }>;

/**
 * Passes when `caller` may run a command on `at.machine` from `at.workspace` now (the machine rule: a person's Use, an
 * agent's Work, the server always); else refused with Pi's own code and words (`forbidden`, the rule's `{ message }`).
 */
export async function checkCommand(
	things: Reference<typeof Things>,
	at: MachineAt,
	caller: Caller,
	ctx: Ctx,
): Promise<void> {
	checkMachine(at.machine, caller, await machineAnswer(things, at.workspace, at.machine, caller, ctx));
}

/**
 * `at.machine`'s host as the server reaches it from `at.workspace` now; refused in the layout's words
 * (`unreachable`) when it can't. It checks no caller: `checkCommand` first, or an object's `admitMachine`.
 */
export async function reachedMachine(
	things: Reference<typeof Things>,
	keep: MachineKeep,
	at: MachineAt,
	context: Context,
): Promise<MachineHost> {
	let host: MachineHost | undefined;
	try {
		host = await reachMachine(things, keep, at.workspace, at.machine, context);
	} catch (error) {
		context.abortSignal?.throwIfAborted();
		throw unreachable(at, String(error));
	}
	if (host === undefined) throw unreachable(at, "not here");
	return host;
}

/**
 * What an object admitted with `admitMachine` reaches for its follower now: all of the machine with Use (no `folders`),
 * else the workspace's folders it holds (`folders`, `PlaceFoldersOf`), as they are now.
 */
export async function reachOfFolders(
	folders: Reference<typeof PlaceFoldersOf> | undefined,
	context: Context,
): Promise<CallerReach> {
	return folders === undefined ? USE : { kind: "read", folders: await foldersNow(folders, context) };
}

/**
 * The admission of an object reading a machine for a person (Files' own, `files-admission.ts`): Use or Read on the
 * machine at the workspace, live, as `FilesAdmitted`; Pi's words for no access; agents and the server refused. The object
 * then reads Read's folders itself (`PlaceFoldersOf`, `foldersNow`) and reaches the machine at each read
 * (`reachedMachine`).
 */
export function admitMachine(
	at: MachineAt,
	principal: PiRoamPrincipal,
	self: Pick<AdmitSelf, "get" | "derive">,
): Watchable<Admission<FilesAdmitted>> {
	const caller = callerOfPrincipal(principal);
	if (caller.kind !== "person") return constant(NOT_A_PERSON);
	return self.derive([placeAccess(at, caller, self)], ([access]) => {
		switch (access.kind) {
			case "use":
				return USE_ADMITTED;
			case "read":
				return READ_ADMITTED;
			case "none":
				return deny(access.denial.text, access.denial.message);
		}
	});
}

function unreachable(at: MachineAt, why: string) {
	return invalid("args", `amp layout: machine ${at.machine} can't be reached: ${why}`, {
		message: messages.message("unreachable"),
	});
}

/** Use's reach: all of the machine; one value. */
const USE: CallerReach = { kind: "use" };

/** One value each, so an unchanged access re-admits nobody. */
const USE_ADMITTED: Admission<FilesAdmitted> = allow({ access: "use" });
const READ_ADMITTED: Admission<FilesAdmitted> = allow({ access: "read" });
const NOT_A_PERSON: Admission<never> = deny("amp layout: a machine's files are for people");
