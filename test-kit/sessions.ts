// Sessions for the layout's tests and pictures: a session's row as the Threads list's selections give it (page tests),
// and on a test server this device's machine and a session working in a folder of it, made in the store as a test
// plugin's maker (no worker: it shows as idle), and a person's hold of an object while a test uses it. One place for
// the store's input cast: its type names every kind's input.

import type {
	Context,
	Contract,
	EpochMs,
	ParamsOf,
	PiRoamPrincipal,
	PluginName,
	Reference,
	SelectionRow,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type TestServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";

/**
 * A session's row as the Threads list's selections give it: at rest, unfiled, five minutes old, unless `fields` say.
 */
export function sessionRow(fields: Partial<SelectionRow<WorkspaceId>> = {}): SelectionRow<WorkspaceId> {
	return {
		row: "01s" as WorkspaceId,
		kind: SessionWorkspace.name as SelectionRow["kind"],
		name: "Fix the build",
		parent: "p1" as WorkspaceId,
		touchedAt: (Date.now() - 5 * 60_000) as EpochMs,
		attention: "none",
		summary: null,
		marks: {},
		g: "",
		m1: false,
		n1: 0,
		s1: "",
		m2: false,
		n2: 0,
		s2: "",
		t: "",
		...fields,
	};
}

/** Who makes the tests' workspaces: a plugin of the tests' own. */
export const TEST_MAKER = { kind: "plugin", plugin: "test.maker" as PluginName } as const;

/** The server's Pi and this device's machine among its places. */
export async function thisDevice(
	server: TestServer,
	context: Context,
): Promise<{ readonly pi: WorkspaceId; readonly device: MachineId }> {
	const store = await thingsStore(server.host, context);
	const places = await store.placesIn(store.pi, context);
	const found = places.find((place) => place.kind === ThisDevice.name);
	if (found === undefined) throw new Error(`no ${ThisDevice.name} among ${places.map((place) => place.kind)}`);
	return { pi: store.pi, device: found.thing as string as MachineId };
}

/**
 * A session named `name` in `workspace` (left out: the Pi), working in `folder` of `machine` (left out: this device).
 */
export async function sessionIn(
	server: TestServer,
	{
		folder,
		name,
		workspace,
		machine,
	}: {
		readonly folder: string;
		readonly name: string;
		readonly workspace?: WorkspaceId;
		readonly machine?: MachineId;
	},
	context: Context,
): Promise<WorkspaceId> {
	const store = await thingsStore(server.host, context);
	const at = machine ?? (await thisDevice(server, context)).device;
	return await store.makeWorkspace(
		{
			kind: SessionWorkspace.name,
			workspace: workspace ?? store.pi,
			name,
			input: { location: { kind: "folder", location: { machine: at, folder } } },
			by: TEST_MAKER,
		} as unknown as Parameters<typeof store.makeWorkspace>[0],
		context,
	);
}

/** `who`'s hold of `contract` at `params` on `server`, while `use` runs, let go after. */
export async function holding<C extends Contract, T>(
	server: TestServer,
	who: PiRoamPrincipal,
	contract: C,
	params: ParamsOf<C>,
	use: (ref: Reference<C>) => Promise<T>,
	context: Context,
): Promise<T> {
	const client = await server.client(who, context);
	const ref = client.hold(contract, params, context);
	try {
		return await use(ref);
	} finally {
		ref.release();
	}
}
