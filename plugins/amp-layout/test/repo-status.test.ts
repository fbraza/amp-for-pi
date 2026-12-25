// `RepoStatus` on a real server against a real temporary git repository: the changed, ignored and nested entries of
// the repository holding a folder, for a person under Files' access rule (the layout's machine check), followed on disk
// without a refresh. The owner reads anywhere (Use); a session's Viewer (Read through the session's folder) reads only
// repositories inside it; a person with no role is refused.
//
// The layout is loaded from a copy of the repository (`test-kit/repository.ts` says why). One server for the file.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type Reference,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { owner as machineOwner, person, type TestServer, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { git } from "../../../test-kit/git.ts";
import { copiedRepository } from "../../../test-kit/repository.ts";
import { holding as held, sessionIn as madeIn, thisDevice } from "../../../test-kit/sessions.ts";
import { type RepoRead, RepoStatus } from "../contract.ts";

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;
let pi: WorkspaceId;
let device: MachineId;
let scratch: string;
let repo: string;

/**
 * A repository with one of each: a modified file, a staged new one, a deleted one, a rename, untracked files in a new
 * folder, an ignored folder (`node_modules/`) and an ignored file (`.DS_Store`), a repository of its own inside it, a
 * path with a space.
 */
async function makeRepo(at: string): Promise<void> {
	await mkdir(at, { recursive: true });
	git(at, "init", "-q", "-b", "main");
	await writeFile(join(at, ".gitignore"), "node_modules/\n.DS_Store\n/build/\n");
	await writeFile(join(at, "keep.txt"), "a\n");
	await writeFile(join(at, "gone.txt"), "a\n");
	await writeFile(join(at, "old name.txt"), "a\n");
	await mkdir(join(at, "src"));
	await writeFile(join(at, "src", "app.ts"), "a\n");
	await mkdir(join(at, "src", "build"));
	await writeFile(join(at, "src", "build", "out.ts"), "a\n");
	git(at, "add", "-A");
	git(at, "commit", "-q", "-m", "first");
	await writeFile(join(at, "src", "app.ts"), "b\n");
	await mkdir(join(at, "build"));
	await writeFile(join(at, "build", "out.js"), "x\n");
	await writeFile(join(at, "staged.txt"), "new\n");
	git(at, "add", "staged.txt");
	await rm(join(at, "gone.txt"));
	git(at, "mv", "old name.txt", "new name.txt");
	await mkdir(join(at, "docs", "deep"), { recursive: true });
	await writeFile(join(at, "docs", "deep", "a.md"), "x\n");
	await mkdir(join(at, "node_modules", "pkg"), { recursive: true });
	await writeFile(join(at, "node_modules", "pkg", "index.js"), "x\n");
	await writeFile(join(at, ".DS_Store"), "x");
	const inner = join(at, "inner");
	await mkdir(inner);
	git(inner, "init", "-q", "-b", "main");
	await writeFile(join(inner, "x.txt"), "x\n");
}

before(async () => {
	scratch = await realpath(await mkdtemp(join(tmpdir(), "amp-repo-status-")));
	repo = join(scratch, "repo");
	await makeRepo(repo);
	await mkdir(join(scratch, "plain"));
	repository = await copiedRepository(["plugins/amp-layout"], { alongside: ["plugins/model-usage"] });
	t = await testServer({ plugins: [repository.dir] }, context);
	({ pi, device } = await thisDevice(t, context));
});

after(async () => {
	await t?.close(context);
	await repository?.remove();
	await rm(scratch, { recursive: true, force: true });
});

/** `who`'s hold of the repository holding `folder`, seen from `workspace`, while `fn` runs. */
async function holding<T>(
	who: PiRoamPrincipal,
	workspace: WorkspaceId,
	folder: string,
	fn: (ref: Reference<typeof RepoStatus>) => Promise<T>,
): Promise<T> {
	return held(
		t,
		who,
		RepoStatus,
		{ workspace, machine: device, folder },
		async (ref) => {
			// A followed member has a value only while followed: one watch for the whole hold (a denied hold's rejects).
			const follow = ref.status.watch(context);
			follow.catch(() => {});
			try {
				return await fn(ref);
			} finally {
				// Not awaited: a denied hold's watch never opens.
				void follow.then((watch) => watch.stop()).catch(() => {});
			}
		},
		context,
	);
}

/** The status `ref` reads once `done` passes. */
async function statusWhen(
	ref: Reference<typeof RepoStatus>,
	done: (read: RepoRead) => boolean,
	what: string,
): Promise<RepoRead> {
	await until(ref.status, done, within(what, context));
	return ref.status.value;
}

/** A read's entries as `<change>[+] <path>` lines, sorted. */
function lines(read: RepoRead): string[] {
	assert.equal(read.kind, "repository", JSON.stringify(read));
	if (read.kind !== "repository") return [];
	return read.entries.map((entry) => `${entry.change}${entry.staged ? "+" : ""} ${entry.path}`).sort();
}

/** A session working in `folder` of This device. */
function sessionIn(folder: string): Promise<WorkspaceId> {
	return madeIn(t, { folder, name: "In the repo", workspace: pi, machine: device }, context);
}

describe("RepoStatus", () => {
	it("reads a repository's changed, ignored and nested entries for the owner, from any folder in it", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, pi, join(repo, "src"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind !== "none", "the first read");
			assert.equal(read.kind === "repository" ? read.root : "", repo);
			assert.deepEqual(lines(read), [
				"added+ staged.txt",
				"deleted gone.txt",
				"ignored .DS_Store",
				"ignored build/",
				"ignored node_modules/",
				"modified src/app.ts",
				"renamed+ new name.txt",
				"untracked docs/",
				"untracked inner/",
			]);
			assert.deepEqual(read.kind === "repository" ? read.nested : [], ["inner"], "inner holds .git");
			assert.equal(read.kind === "repository" && read.cut, false);
		});
	});

	it("follows the repository: a file written, staged, then gone, read again without a refresh", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, pi, repo, async (ref) => {
			await statusWhen(ref, (r) => r.kind === "repository", "the first read");
			const has = (r: RepoRead, staged?: boolean) =>
				r.kind === "repository" &&
				r.entries.some((e) => e.path === "fresh.txt" && (staged === undefined || e.staged === staged));
			await writeFile(join(repo, "fresh.txt"), "x\n");
			await statusWhen(ref, (r) => has(r), "the new file");
			git(repo, "add", "fresh.txt");
			await statusWhen(ref, (r) => has(r, true), "the file staged (the index is watched)");
			git(repo, "reset", "-q", "fresh.txt");
			await rm(join(repo, "fresh.txt"));
			await statusWhen(ref, (r) => r.kind === "repository" && !has(r), "the file gone");
		});
	});

	it("watches a tracked folder named as an ignored one elsewhere: only the ignored folder is quiet", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, pi, repo, async (ref) => {
			await statusWhen(ref, (r) => r.kind === "repository", "the first read");
			const out = join(repo, "src", "build", "out.ts");
			await writeFile(out, "changed\n");
			await statusWhen(
				ref,
				(r) => r.kind === "repository" && r.entries.some((e) => e.path === "src/build/out.ts"),
				"the tracked src/build's change",
			);
			git(repo, "checkout", "-q", "--", "src/build/out.ts");
			await statusWhen(
				ref,
				(r) => r.kind === "repository" && !r.entries.some((e) => e.path === "src/build/out.ts"),
				"the change undone",
			);
		});
	});

	it("watches a repository whose ignored folder below the top holds over 10,000 folders", async () => {
		// Pi's watcher refuses a tree past 10,000 folders: `web/node_modules` must stay out of `web`'s watch.
		const big = join(scratch, "big");
		await mkdir(join(big, "web", "src"), { recursive: true });
		await writeFile(join(big, ".gitignore"), "node_modules/\n");
		await writeFile(join(big, "web", "src", "app.ts"), "a\n");
		git(big, "init", "-q", "-b", "main");
		git(big, "add", "-A");
		git(big, "commit", "-q", "-m", "first");
		const modules = join(big, "web", "node_modules");
		await Promise.all(
			Array.from({ length: 105 }, async (_, at) => {
				for (let each = 0; each < 100; each++)
					await mkdir(join(modules, `p${at}`, `d${each}`), { recursive: true });
			}),
		);
		const owner = await machineOwner(t, context);
		await holding(owner, pi, big, async (ref) => {
			await statusWhen(ref, (r) => r.kind === "repository", "the first read");
			// Watched, a change shows in a burst's wait; polled, only after 10 s.
			const written = Date.now();
			await writeFile(join(big, "web", "src", "app.ts"), "b\n");
			await statusWhen(
				ref,
				(r) => r.kind === "repository" && r.entries.some((e) => e.path === "web/src/app.ts"),
				"the change",
			);
			const took = Date.now() - written;
			assert.ok(took < 6_000, `seen after ${took} ms`);
		});
	});

	it("reads again during a long burst of writes, never later than the burst's wait allows", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, pi, repo, async (ref) => {
			await statusWhen(ref, (r) => r.kind === "repository", "the first read");
			const seen = (r: RepoRead) => r.kind === "repository" && r.entries.some((e) => e.path === "burst-0.txt");
			// A file every 150 ms for 6 s: a trailing wait of 300 ms alone would read only after the last.
			let writing = true;
			const started = Date.now();
			const writes = (async () => {
				for (let at = 0; writing && at < 40; at++) {
					await writeFile(join(repo, `burst-${at}.txt`), "x\n");
					await new Promise((resolve) => setTimeout(resolve, 150));
				}
			})();
			await statusWhen(ref, seen, "the burst's first file");
			const took = Date.now() - started;
			writing = false;
			await writes;
			assert.ok(took < 4_000, `read after ${took} ms of writes`);
			for (let at = 0; at < 40; at++) await rm(join(repo, `burst-${at}.txt`), { force: true });
			await statusWhen(
				ref,
				(r) => r.kind === "repository" && !r.entries.some((e) => e.path.startsWith("burst-")),
				"the burst's files gone",
			);
		});
	});

	it("answers none for a folder in no repository, and reads again at refresh", async () => {
		const owner = await machineOwner(t, context);
		const plain = join(scratch, "plain");
		await holding(owner, pi, plain, async (ref) => {
			await statusWhen(ref, (r) => r.kind === "none", "none");
			git(plain, "init", "-q");
			await ref.refresh({}, context);
			const read = await statusWhen(ref, (r) => r.kind === "repository", "a repository after refresh");
			assert.deepEqual(lines(read), []);
		});
	});

	it("fails a missing folder's read in words, as Files does", async () => {
		const owner = await machineOwner(t, context);
		await holding(owner, pi, join(scratch, "missing"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind === "failed", "the failure");
			assert.ok(read.kind === "failed" && read.details.length > 0);
		});
	});

	it("refuses a person with no role where the machine is (the machine rule)", async () => {
		const ann = await person(t, { name: "Ann" }, context);
		await holding(ann, pi, repo, async (ref) => {
			await until(ref.state, (s) => s.kind === "failed", within("the denial", context));
		});
	});

	it("lets a session's Viewer (Read) read only repositories inside the session's folders", async () => {
		const session = await sessionIn(repo);
		const bea = await person(t, { name: "Bea", in: [session], role: "viewer" }, context);
		await holding(bea, session, join(repo, "src"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind !== "none", "Bea's read inside");
			assert.equal(read.kind, "repository", JSON.stringify(read));
		});
		await holding(bea, session, join(scratch, "plain"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind === "failed", "Bea's read outside");
			assert.equal(read.kind, "failed");
		});
		// A folder inside the session's, whose repository's root is above it: refused as outside the folders.
		const below = await sessionIn(join(repo, "src"));
		const cal = await person(t, { name: "Cal", in: [below], role: "viewer" }, context);
		await holding(cal, below, join(repo, "src"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind === "failed", "Cal's root outside");
			assert.equal(read.kind, "failed");
		});
		// An Editor of the session has Use on This device through it: anywhere.
		const cy = await person(t, { name: "Cy", in: [session], role: "editor" }, context);
		await holding(cy, session, join(scratch, "plain"), async (ref) => {
			const read = await statusWhen(ref, (r) => r.kind === "repository", "Cy's read outside");
			assert.equal(read.kind, "repository");
		});
	});
});
