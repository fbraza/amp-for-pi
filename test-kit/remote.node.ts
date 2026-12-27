// A remote machine no connect reaches, for the page tests (`componentPage`'s `.node.ts`): an SSH host at the root whose
// port is a listener of the test process that counts each connection and closes it at once, so every connect of the
// server's fails quickly, and a test reads how many it tried.

import { createServer, type Server, type Socket } from "node:net";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SshHost } from "@earendil-works/pi-roam/v1/ssh";
import { caseServer, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { TEST_MAKER } from "./sessions.ts";

/** Each listener by its port, with the connections it took. */
const listeners = new Map<number, { readonly server: Server; connects: number }>();

/** An SSH host named `name` in `workspace` that no connect reaches: its machine and the port it is tried at. */
export async function madeDownHost(
	workspace: WorkspaceId,
	name: string,
): Promise<{ readonly machine: string; readonly port: number }> {
	const server = createServer();
	const port = await new Promise<number>((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			if (address === null || typeof address === "string") reject(new Error("no port"));
			else resolve(address.port);
		});
	});
	const entry = { server, connects: 0 };
	server.on("connection", (socket: Socket) => {
		entry.connects++;
		socket.destroy();
	});
	listeners.set(port, entry);
	const store = await thingsStore(caseServer().host, context);
	const machine = await store.make(
		{
			kind: SshHost.name,
			workspace,
			name,
			input: { address: { host: "127.0.0.1", port }, hostKeys: [], signIn: { kind: "system" } },
			by: TEST_MAKER,
		} as unknown as Parameters<typeof store.make>[0],
		context,
	);
	return { machine: String(machine), port };
}

/** How many connections the host at `port` took. */
export async function connectsTo(port: number): Promise<number> {
	return listeners.get(port)?.connects ?? 0;
}

/** Closes every listener `madeDownHost` opened. */
export async function closedDownHosts(): Promise<void> {
	const all = [...listeners.values()];
	listeners.clear();
	await Promise.all(all.map(({ server }) => new Promise<void>((resolve) => server.close(() => resolve()))));
}
