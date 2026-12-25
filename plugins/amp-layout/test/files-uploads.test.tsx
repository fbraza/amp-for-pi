// The Files view's writes (`files/uploads.ts`) on page stand-ins, over a fake of the files plugin's `Files` and of the
// bytes' sending (`PutFile`): an upload checks its name, asks before replacing one taken, sends with its progress and
// leaves once it landed; a refusal and a call's failure are told by kind; Cancel drops one; a byte sent changes the
// states alone, never the uploads' list. New File and New Folder refuse a name taken and make the entry otherwise.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type FolderPath } from "@earendil-works/pi-roam/v1";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { useEffect, useState } from "react";
import { type FilesAccess, makeEntry, type PutFile, type Uploads, useUploads } from "../files/uploads.ts";

/** What the fake machine holds, by full path, and what the fake route answers a `PUT` with. */
let there: Set<string>;
let routeAnswers: number;
/** The calls made: `entry`, `upload`, `makeFolder`, each with its path. */
let calls: string[];

/** `Files` as far as the writes call it; any other member is never reached. */
const files = {
	entry: async ({ folder, name }: { folder: string; name: string }) => {
		calls.push(`entry ${folder}/${name}`);
		if (name === "broken.txt") throw new Error("the machine is out of reach");
		return there.has(`${folder}/${name}`)
			? {
					kind: "present" as const,
					entry: { name, path: `${folder}/${name}`, kind: "file" as const, size: 1, modified: 0 },
				}
			: { kind: "absent" as const };
	},
	upload: async ({ folder, name }: { folder: string; name: string }) => {
		calls.push(`upload ${folder}/${name}`);
		return { url: `/upload/${name}` };
	},
	makeFolder: async ({ path }: { path: string }) => {
		calls.push(`makeFolder ${path}`);
		return path as FolderPath;
	},
} as unknown as FilesAccess;

/** The bytes sent, as the browser's request would: half way at once, the route's answer when the case lands it. */
const put: PutFile = (_url, file, onProgress) =>
	new Promise((resolve) => {
		onProgress(Math.floor(file.size / 2));
		landing.push(() => resolve(routeAnswers));
	});

/** The sends waiting for the route's answer. */
let landing: (() => void)[];

/** The route answers every send waiting. */
function land(): void {
	for (const answer of landing.splice(0)) answer();
}

let page: PageStandIns;

beforeEach(async () => {
	there = new Set(["/work/taken.txt"]);
	routeAnswers = 200;
	calls = [];
	landing = [];
	page = await pageStandIns({}, context);
});
afterEach(async () => {
	await page.close(context);
});

/** The hook's answers as rendered, the last one kept. */
async function rendered(): Promise<{ readonly now: () => Uploads; readonly lists: Set<readonly unknown[]> }> {
	let last: Uploads | undefined;
	const lists = new Set<readonly unknown[]>();
	function Harness() {
		last = useUploads(files, put);
		// Marked once its effects ran (twice in React's strict mode): an upload started before would be ended by them.
		const [mounted, setMounted] = useState(false);
		useEffect(() => setMounted(true), []);
		lists.add(last.uploads);
		return (
			<ul data-uploads={mounted ? "" : undefined}>
				{last.uploads.map((upload) => (
					<li data-upload={upload.name} data-state={last?.states.get(upload.id)?.kind} key={upload.id} />
				))}
			</ul>
		);
	}
	page.render(<Harness />);
	await waitFor(() => assert.ok(document.querySelector("[data-uploads]") !== null, "the hook rendered"));
	return {
		now: () => {
			assert.ok(last !== undefined);
			return last;
		},
		lists,
	};
}

const stateOf = (name: string) => document.querySelector(`[data-upload="${name}"]`)?.getAttribute("data-state");
const listed = (name: string) => document.querySelector(`[data-upload="${name}"]`) !== null;

it("sends a new name at once, its progress in the states alone, and lets it go once it landed", async () => {
	const { now, lists } = await rendered();
	now().start([new File(["0123456789"], "new.txt")], "/work");
	await waitFor(() => assert.equal(stateOf("new.txt"), "sending"));
	const sending = now().states.get(now().uploads[0]?.id ?? -1);
	assert.equal(sending?.kind === "sending" ? sending.sent : -1, 5, "half way");
	land();
	await waitFor(() => assert.ok(!listed("new.txt")));
	assert.deepEqual(calls, ["entry /work/new.txt", "upload /work/new.txt"]);
	assert.ok(lists.size <= 3, `the list changed ${lists.size} times: at the start and the end, never at a byte`);
});

it("asks before replacing a name taken, then sends; Cancel drops another", async () => {
	const { now } = await rendered();
	now().start([new File(["x"], "taken.txt")], "/work");
	await waitFor(() => assert.equal(stateOf("taken.txt"), "asking"));
	assert.deepEqual(calls, ["entry /work/taken.txt"], "nothing sent while it asks");
	const [asking] = now().uploads;
	assert.ok(asking !== undefined);
	now().replace(asking.id);
	await waitFor(() => assert.equal(stateOf("taken.txt"), "sending"));
	land();
	await waitFor(() => assert.ok(!listed("taken.txt")));
	assert.deepEqual(calls, ["entry /work/taken.txt", "upload /work/taken.txt"]);
	now().start([new File(["x"], "taken.txt")], "/work");
	await waitFor(() => assert.equal(stateOf("taken.txt"), "asking"));
	const [again] = now().uploads;
	assert.ok(again !== undefined);
	now().cancel(again.id);
	await waitFor(() => assert.ok(!listed("taken.txt")));
	assert.equal(calls.filter((call) => call.startsWith("upload")).length, 1, "the cancelled one never sent");
});

it("tells a refused upload and a failed call by kind", async () => {
	const { now } = await rendered();
	routeAnswers = 403;
	now().start([new File(["x"], "refused.txt")], "/work");
	await waitFor(() => assert.equal(stateOf("refused.txt"), "sending"));
	land();
	await waitFor(() => assert.equal(stateOf("refused.txt"), "failed"));
	const refused = now().uploads.find((upload) => upload.name === "refused.txt");
	assert.ok(refused !== undefined);
	const why = now().states.get(refused.id);
	assert.equal(why?.kind === "failed" ? why.why.kind : "", "refused");
	now().start([new File(["x"], "broken.txt")], "/work");
	await waitFor(() => assert.equal(stateOf("broken.txt"), "failed"));
	const broken = now().uploads.find((upload) => upload.name === "broken.txt");
	assert.ok(broken !== undefined);
	const words = now().states.get(broken.id);
	assert.equal(
		words?.kind === "failed" && words.why.kind === "words" ? words.why.text : "",
		"the machine is out of reach",
	);
});

it("makes a new folder or an empty file, never over a name taken", async () => {
	const text = (error: unknown) => String(error);
	assert.deepEqual(await makeEntry(files, "/work", "taken.txt", "file", text, context, put), { kind: "taken" });
	assert.deepEqual(await makeEntry(files, "/work", "docs", "directory", text, context, put), {
		kind: "made",
		path: "/work/docs",
	});
	const made = makeEntry(files, "/work", "empty.md", "file", text, context, put);
	await waitFor(() => assert.equal(landing.length, 1));
	land();
	assert.deepEqual(await made, { kind: "made", path: "/work/empty.md" });
	assert.deepEqual(calls, [
		"entry /work/taken.txt",
		"entry /work/docs",
		"makeFolder /work/docs",
		"entry /work/empty.md",
		"upload /work/empty.md",
	]);
});
