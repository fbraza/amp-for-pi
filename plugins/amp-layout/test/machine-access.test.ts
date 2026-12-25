// `shared/machine-access-server.ts` on a real server, through a test plugin that serves one object over it: Files'
// admission (`admitMachine`) and a call answering what `callerReach` let the caller reach on the host `reachedMachine`
// reached. The owner reaches all of This device; a session's Viewer is admitted with Read, reads inside the session's
// folder and is refused a command in the machine rule's words; a person with no role there is denied the object; the
// session's agent may run a command where it works (Work, called in the test's process) and is never admitted to the
// object. (The pull requests' own test, `pulls-server.test.ts`, shows a refused command runs nothing.)
//
// The test plugin imports the module by relative path from a copy of the repository (`repository.ts`), as a plugin
// here would; its contract is declared again below, as Chord binds a contract by its name.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
	arr,
	BACKGROUND_CONTEXT as context,
	isChordError,
	method,
	obj,
	oneOf,
	type PiRoamPrincipal,
	type PluginName,
	plugin,
	Server,
	type SessionId,
	str,
	until,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { FilesAdmitted } from "@earendil-works/pi-roam/v1/files";
import { callerOfPrincipal, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	owner as machineOwner,
	person,
	type TestServer,
	testServer,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { copiedRepository } from "../../../test-kit/repository.ts";
import { admitMachine, callerReach } from "../shared/machine-access-server.ts";

/** The probe's contract, in the test plugin's server facet and here alike. */
const CONTRACT = `
	version: 1,
	params: { workspace: WorkspaceId, machine: MachineId },
	hostAddress: () => Server(),
	admission: FilesAdmitted,
	state: {},
	methods: { reach: method(obj({ need: oneOf("command", "read") }), obj({ kind: str(), folders: arr(str()) })) },
`;

const Probe = plugin("test.machine-access").remote("probe", {
	version: 1,
	params: { workspace: WorkspaceId, machine: MachineId },
	hostAddress: () => Server(),
	admission: FilesAdmitted,
	state: {},
	methods: { reach: method(obj({ need: oneOf("command", "read") }), obj({ kind: str(), folders: arr(str()) })) },
});

const SERVER = `
import { arr, defineFacet, method, obj, oneOf, Server, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { FilesAdmitted } from "@earendil-works/pi-roam/v1/files";
import { callerOfPrincipal, Things } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections } from "@earendil-works/pi-roam/v1/server/environments";
import { admitMachine, callerReach, reachedMachine } from "../amp-layout/shared/machine-access-server.ts";
import { testPlugin } from "./plugin.ts";

const Probe = testPlugin.remote("probe", {${CONTRACT}});

export default defineFacet((host) => {
	host.serve(
		Probe,
		(at, principal, _admitted, self) => {
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			return {
				reach: async ({ need }, ctx) => {
					const reach = await callerReach(things, at, callerOfPrincipal(principal), need, ctx);
					const host = await reachedMachine(things, keep.value, at, ctx);
					const folders = reach.kind === "read" ? [...reach.folders] : [host.home];
					return { kind: reach.kind, folders };
				},
			};
		},
		{ admit: admitMachine },
	);
});
`;

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;
let scratch: string;
let folder: string;
let pi: WorkspaceId;
let session: WorkspaceId;
let device: MachineId;

before(async () => {
	scratch = await realpath(await mkdtemp(join(tmpdir(), "amp-machine-")));
	folder = join(scratch, "work");
	await mkdir(folder);
	repository = await copiedRepository(["plugins/amp-layout"], {
		alongside: ["plugins/model-usage"],
		extra: [{ folder: "machine-access-probe", name: "test.machine-access", server: SERVER }],
	});
	t = await testServer({ plugins: [repository.dir] }, context);
	const store = await thingsStore(t.host, context);
	pi = store.pi;
	const places = await store.placesIn(pi, context);
	const found = places.find((place) => place.kind === ThisDevice.name);
	assert.ok(found !== undefined, "This device among Pi's places");
	device = found.thing as string as MachineId;
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	session = await store.makeWorkspace(
		{
			kind: SessionWorkspace.name,
			workspace: pi,
			name: "Checkout",
			input: { location: { kind: "folder", location: { machine: device, folder } } },
			by,
		} as unknown as Parameters<typeof store.makeWorkspace>[0],
		context,
	);
});

after(async () => {
	await t?.close(context);
	await repository?.remove();
	await rm(scratch, { recursive: true, force: true });
});

/** What `who` reaches on This device from `workspace` for `need`, or the refusal's code and message key. */
async function reached(who: PiRoamPrincipal, workspace: WorkspaceId, need: "command" | "read"): Promise<string> {
	const client = await t.client(who, context);
	const ref = client.hold(Probe, { workspace, machine: device }, context);
	try {
		const { kind, folders } = await ref.reach({ need }, context);
		return `${kind} ${folders.join(",")}`;
	} catch (error) {
		if (!isChordError(error)) throw error;
		const { message } = (error.details ?? {}) as { readonly message?: unknown };
		return `${error.code} ${JSON.stringify(message ?? null)}`;
	} finally {
		ref.release();
	}
}

describe("callerReach, reachedMachine and admitMachine", () => {
	it("gives the owner all of the machine, for a command and a read", async () => {
		const owner = await machineOwner(t, context);
		assert.match(await reached(owner, pi, "command"), /^use \//);
		assert.match(await reached(owner, pi, "read"), /^use \//);
	});

	it("gives a session's Viewer Read inside its folder, and refuses a command in the machine rule's words", async () => {
		const bea = await person(t, { name: "Bea", in: [session], role: "viewer" }, context);
		assert.equal(await reached(bea, session, "read"), `read ${folder}`);
		assert.match(await reached(bea, session, "command"), /^forbidden .*noUse/);
	});

	it("denies the object to a person with no role where the machine is", async () => {
		const ann = await person(t, { name: "Ann" }, context);
		const client = await t.client(ann, context);
		const ref = client.hold(Probe, { workspace: pi, machine: device }, context);
		try {
			await until(ref.state, (state) => state.kind === "failed", within("the denial", context));
		} finally {
			ref.release();
		}
	});

	it("lets the session's agent run a command where it works (Work), and admits no agent to the object", async () => {
		const agent = callerOfPrincipal({ kind: "worker", session: session as string as SessionId });
		const at = { workspace: session, machine: device };
		const reach = await t.host.root(
			async (ctx) => callerReach(await ctx.get(Things, {}), at, agent, "command", ctx),
			context,
		);
		assert.equal(reach.kind, "use");
		const refused = admitMachine(at, { kind: "worker", session: session as string as SessionId }, UNUSED_SELF);
		assert.equal(refused.value.kind, "deny");
	});
});

/** An admission's self that `admitMachine` never reads for an agent (it refuses before). */
const UNUSED_SELF = {} as Parameters<typeof admitMachine>[2];
