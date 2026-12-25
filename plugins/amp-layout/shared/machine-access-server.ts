// What a caller may do on a machine from a place, and the machine's host to do it with: the one check every server
// part of the layout runs before it runs a command or reads a path on a machine for someone (the pull requests' `gh`,
// the Files view's git). Pi keeps its own copies private (`checkUse` in its terminals, `foundAt`/`reached` in `Vcs`),
// so this is theirs again over what Pi Roam 1.10.0 exports: the machine rule (`checkMachine` over `machineAnswer`,
// `/v1/server/environments`: Use of a person, Work of an agent, the server always) for a command, Files' rule
// (`placeReachNow`, `placeAccess`, `/v1/server/files`: Use anywhere, Read inside the place's folders) for a read, and
// Pi's own words for a refusal. The machine is reached through the keeper (`reachMachine`, `MachineConnections`) only
// once the caller passed, and again at each use: a host is valid only while its connection lasts. An object admitted
// with `admitMachine` that reads for its followers (no caller's context) takes its reach from the place's folders it
// holds (`reachOfFolders`).

import {
	type Admission,
	type AdmitSelf,
	allow,
	type Caller,
	type Context,
	type Ctx,
	constant,
	deny,
	forbidden,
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
import {
	foldersNow,
	type PlaceFoldersOf,
	type PlaceReach,
	placeAccess,
	placeReachNow,
	type ReachAt,
} from "@earendil-works/pi-roam/v1/server/files";
import { messages } from "./messages.ts";

/** Where a machine is used from: a place (a session, a project, Pi) and the machine (`ReachAt`, Files'). */
export type MachineAt = ReachAt;

/**
 * What the caller is about to do: `command`, run a program (the machine rule: Use, Work for an agent); `read`, read
 * paths (Files' rule: Use anywhere, or Read inside the place's folders, each path through `reachablePath`).
 */
export type MachineNeed = "command" | "read";

/** What a caller passed with: all of the machine (`use`), or only the place's folders (`read`, full paths). */
export type CallerReach = Exclude<PlaceReach, { readonly kind: "none" }>;

/**
 * What `caller` reaches on `at.machine` from `at.workspace` now for `need`; refused with Pi's own words and code
 * (`forbidden`, its `{ message }` the machine rule's or Files') when the caller may not. A `command` passes with Use
 * alone (`{ kind: "use" }`); a `read` with Read too, its folders as they are now.
 */
export async function callerReach(
	things: Reference<typeof Things>,
	at: MachineAt,
	caller: Caller,
	need: MachineNeed,
	ctx: Ctx,
): Promise<CallerReach> {
	if (need === "command") {
		checkMachine(at.machine, caller, await machineAnswer(things, at.workspace, at.machine, caller, ctx));
		return USE;
	}
	const reach = await placeReachNow(things, at, caller, ctx);
	if (reach.kind === "none") throw forbidden(reach.denial.text, { message: reach.denial.message });
	return reach;
}

/**
 * `at.machine`'s host as the server reaches it from `at.workspace` now; refused in the layout's words
 * (`unreachable`) when it can't. It checks no caller: `callerReach` first, or `machineFor`.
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
 * What an object admitted with `admitMachine` reaches for its follower now: all of the machine with Use (no `place`),
 * else the place's folders it holds (`place`, `PlaceFoldersOf`), as they are now.
 */
export async function reachOfFolders(
	place: Reference<typeof PlaceFoldersOf> | undefined,
	context: Context,
): Promise<CallerReach> {
	return place === undefined ? USE : { kind: "read", folders: await foldersNow(place, context) };
}

/**
 * The admission of an object reading a machine for a person (Files' own, `files-admission.ts`): Use or Read on the
 * machine at the place, live, as `FilesAdmitted`; Pi's words for no access; agents and the server refused. The object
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
export const USE: CallerReach = { kind: "use" };

/** One value each, so an unchanged access re-admits nobody. */
const USE_ADMITTED: Admission<FilesAdmitted> = allow({ access: "use" });
const READ_ADMITTED: Admission<FilesAdmitted> = allow({ access: "read" });
const NOT_A_PERSON: Admission<never> = deny("amp layout: a machine's files are for people");
