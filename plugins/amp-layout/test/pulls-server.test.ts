// `SessionPulls` on a real server: reading a pull request runs `gh` on the machine the session worked on, so only for a
// caller the machine rule lets use that machine from the session. A session's Viewer (Read on This device through
// the session's folder) is answered `refused` and nothing runs, the pull request left due; an Editor (Use) and the
// owner read it. A pull request is stored only on one of the session's machines: another is refused, nothing stored. `gh` is a stand-in on the server's `PATH` that logs its arguments and answers one pull request.
//
// The layout is loaded from a copy of the repository (`repository.ts` says why). One server for the file; the cases run
// in order, the Viewer's first while the pull request is still due.

import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	isChordError,
	type PiRoamPrincipal,
	type PluginName,
	type Reference,
	type SessionId,
	until,
} from "@earendil-works/pi-roam/v1";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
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
import { SessionPulls } from "../contract.ts";

const URL_ = "https://github.com/fbraza/amp-for-pi/pull/7";

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;
let scratch: string;
let log: string;
let session: SessionId;
let device: MachineId;
const PATH = process.env.PATH;

before(async () => {
	scratch = await realpath(await mkdtemp(join(tmpdir(), "amp-pulls-")));
	log = join(scratch, "gh.log");
	const bin = join(scratch, "bin");
	await mkdir(bin);
	await writeFile(
		join(bin, "gh"),
		`#!/bin/sh\necho "$*" >> '${log}'\necho '{"title":"Faster checkout","state":"OPEN","isDraft":false}'\n`,
	);
	await chmod(join(bin, "gh"), 0o755);
	await writeFile(log, "");
	// This device runs commands with the server's environment: the stand-in comes first.
	process.env.PATH = `${bin}:${PATH}`;
	repository = await copiedRepository(["plugins/amp-layout"], { alongside: ["plugins/model-usage"] });
	t = await testServer({ plugins: [repository.dir] }, context);
	const store = await thingsStore(t.host, context);
	const places = await store.placesIn(store.pi, context);
	const found = places.find((place) => place.kind === ThisDevice.name);
	assert.ok(found !== undefined, "This device among Pi's places");
	device = found.thing as string as MachineId;
	const folder = join(scratch, "work");
	await mkdir(folder);
	const by = { kind: "plugin", plugin: "test.maker" as PluginName } as const;
	session = (await store.makeWorkspace(
		{
			kind: SessionWorkspace.name,
			workspace: store.pi,
			name: "Checkout",
			input: { location: { kind: "folder", location: { machine: device, folder } } },
			by,
		} as unknown as Parameters<typeof store.makeWorkspace>[0],
		context,
	)) as string as SessionId;
});

after(async () => {
	process.env.PATH = PATH;
	await t?.close(context);
	await repository?.remove();
	await rm(scratch, { recursive: true, force: true });
});

/** `who`'s hold of the session's pull requests, until `fn` is done. */
async function holding<T>(who: PiRoamPrincipal, fn: (ref: Reference<typeof SessionPulls>) => Promise<T>): Promise<T> {
	const client = await t.client(who, context);
	const ref = client.hold(SessionPulls, { session }, context);
	try {
		return await fn(ref);
	} finally {
		ref.release();
	}
}

/** What `gh` was asked, one line a run. */
async function ghRuns(): Promise<string[]> {
	return (await readFile(log, "utf8")).split("\n").filter((line) => line.length > 0);
}

describe("SessionPulls and the machine rule", () => {
	it("stores no pull request on a machine the session doesn't work on", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, async (ref) => {
			const watch = await ref.pulls.watch(context);
			try {
				const refused = await ref
					.found({ urls: [URL_], machine: "elsewhere" as MachineId, changed: false }, context)
					.then(
						() => undefined,
						(error: unknown) => error,
					);
				assert.ok(isChordError(refused), `refused: ${String(refused)}`);
				assert.equal(refused.code, "forbidden");
				assert.match(JSON.stringify(refused.details), /notSessionMachine/);
				assert.equal(ref.pulls.value.rows.length, 0, "nothing stored");
			} finally {
				await watch.stop();
			}
		});
	});

	it("answers a Viewer's read refused, runs no gh and leaves the pull request due", async () => {
		const bea = await person(t, { name: "Bea", in: [session], role: "viewer" }, context);
		await holding(bea, async (ref) => {
			await ref.found({ urls: [URL_], machine: device, changed: false }, context);
			assert.deepEqual(await ref.refresh({}, context), { refused: true });
			assert.deepEqual(await ref.refresh({}, context), { refused: true }, "asked again: the same answer");
		});
		assert.deepEqual(await ghRuns(), []);
	});

	it("reads it with gh for an Editor, who may use the machine", async () => {
		const cy = await person(t, { name: "Cy", in: [session], role: "editor" }, context);
		await holding(cy, async (ref) => {
			const watch = await ref.pulls.watch(context);
			try {
				assert.deepEqual(await ref.refresh({}, context), { refused: false });
				await until(
					ref.pulls,
					(pulls) => pulls.rows.some((pull) => pull.title === "Faster checkout"),
					within("the title read", context),
				);
			} finally {
				await watch.stop();
			}
		});
		assert.deepEqual(await ghRuns(), [`pr view ${URL_} --json title,state,isDraft`]);
	});

	it("reads again for the owner once due", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, async (ref) => {
			await ref.found({ urls: [], machine: device, changed: true }, context);
			await ref.refresh({}, context);
		});
		assert.equal((await ghRuns()).length, 2);
	});
});
