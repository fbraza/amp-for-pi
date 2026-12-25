// The activity index on a real server with a session's real worker: the worker feeds each answer's usage (the faux
// model's: the index sums what Durable's own ledger sums) and says it is caught up; the owner reads it by the session's
// name, a person who may not read the session reads nothing; the feed is a worker's alone and the activity people's; a
// batch sent twice counts once; a session removed for good takes no more batches and is gone from the activity. The
// gathering's own steps on the server: the live sessions listed, and a session nobody opened woken until its worker says
// it is read through.
//
// The layout is loaded from a copy of the repository (`repository.ts` says why). One server and one session for the
// file; the cases run in order on what the first fed.
import assert from "node:assert/strict";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
	type Context,
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	isChordError,
	type PiRoamPrincipal,
	type Reference,
	type SessionId,
	sessionOf,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import {
	owner,
	person,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage } from "@earendil-works/pi-roam/v1/worker";
import { copiedRepository } from "../../../test-kit/repository.ts";
import { holding, sessionIn } from "../../../test-kit/sessions.ts";
import { liveSessions, wake } from "../activity/gathering-server.ts";
import { ActivityIndex } from "../activity/index-server.ts";
import { ActivityFeed, type ActivityRead, UsageActivity } from "../contract.ts";

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;
let h: TestHarness;
let session: SessionId;

before(async () => {
	repository = await copiedRepository(["plugins/amp-layout"], { alongside: ["plugins/model-usage"] });
	t = await testServer({ plugins: [repository.dir, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [repository.dir] }, context);
	session = h.session;
	h.respond([fauxAssistantMessage("Looked."), fauxAssistantMessage("Done.")]);
	assert.equal((await h.ask("Look at the checkout.", context)).status, "done");
	assert.equal((await h.ask("Speed up the checkout.", context)).status, "done");
});

after(async () => {
	await h?.close(context);
	await t?.close(context);
	await repository?.remove();
});

/** The activity `who` reads since the epoch, once `done` says it holds what the case waits for. */
async function read(who: PiRoamPrincipal, done: (read: ActivityRead) => boolean): Promise<ActivityRead> {
	return holding(
		t,
		who,
		UsageActivity,
		{},
		async (activity) => {
			for (;;) {
				const answer = await activity.read({ since: 0 as EpochMs }, context);
				if (done(answer)) return answer;
				// The worker feeds the index as its commits land: asked again a moment later.
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
		},
		context,
	);
}

/** Whether the index says the session is read through. */
const gathered = () =>
	t.host.root(
		async (root) => (await (await root.get(ActivityIndex, {})).gathered({ sessions: [session] }, root)).length > 0,
		context,
	);

describe("the activity index", () => {
	it("feeds each answer's usage, and the owner reads it by the session's name", async () => {
		// What Durable's ledger says the session spent, every model's tokens of every kind.
		const ledger = Object.entries((await (await h.harness(context)).durable.usage(context)).models).map(
			([key, usage]) => ({ key, tokens: usage.input + usage.output + usage.cacheRead + usage.cacheWrite }),
		);
		assert.equal(ledger.length, 1);
		const spent = ledger[0]!.tokens;
		assert.ok(spent > 0, "the faux model's answers counted tokens");
		const me = await owner(t, context);
		const tokens = (answer: ActivityRead) => answer.models.reduce((sum, model) => sum + model.tokens, 0);
		const activity = await read(me, (answer) => tokens(answer) >= spent);
		const [one] = activity.sessions;
		assert.equal(one?.session, session);
		assert.ok((one?.name.length ?? 0) > 0, "the session's name");
		assert.equal(
			one?.hours.reduce((sum, hour) => sum + hour.tokens, 0),
			spent,
		);
		assert.deepEqual(
			activity.models.map(({ provider, model, tokens: counted }) => ({
				key: `${provider}/${model}`,
				tokens: counted,
			})),
			ledger,
		);
		for (;;) {
			if (await gathered()) break;
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	});

	it("shows a person only the sessions they may read", async () => {
		const outsider = await person(t, { name: "Outsider" }, context);
		const activity = await read(outsider, () => true);
		assert.deepEqual(activity, { sessions: [], models: [] });
	});

	it("lets only a session's worker feed the index, and only people read the activity", async () => {
		const me = await owner(t, context);
		await assert.rejects(
			holding(
				t,
				me,
				ActivityFeed,
				{},
				(feed) => feed.bookmark({ conversation: "1" as ConversationKey }, context),
				context,
			),
			(error) => isChordError(error) && error.code === "forbidden",
		);
		await assert.rejects(
			holding(
				t,
				{ kind: "worker", session },
				UsageActivity,
				{},
				(activity) => activity.read({ since: 0 as EpochMs }, context),
				context,
			),
			(error) => isChordError(error) && error.code === "forbidden",
		);
	});

	it("counts a batch sent twice once", async () => {
		const me = await owner(t, context);
		const before = await read(me, () => true);
		const conversation = "99" as ConversationKey;
		const row = {
			at: Date.now() as EpochMs,
			provider: "anthropic",
			model: "claude-haiku",
			input: 10,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			cost: 0.01,
		};
		const answers = await holding(
			t,
			{ kind: "worker", session },
			ActivityFeed,
			{},
			async (feed) => [
				await feed.add({ conversation, after: 0, through: 5, rows: [row] }, context),
				await feed.add({ conversation, after: 0, through: 5, rows: [row] }, context),
			],
			context,
		);
		assert.deepEqual(answers, [5, 5]);
		const now = await read(me, () => true);
		const tokens = (activity: ActivityRead) => activity.models.reduce((sum, model) => sum + model.tokens, 0);
		assert.equal(tokens(now) - tokens(before), 10);
	});

	it("lists the live sessions, and wakes one nobody opened until its worker says it is read through", async () => {
		const folder = await mkdtemp(join(await realpath(tmpdir()), "amp-activity-"));
		try {
			const quiet = sessionOf(await sessionIn(t, { folder, name: "Quiet" }, context));
			const live = await liveSessions(t.host, context);
			assert.deepEqual(
				[session, quiet].map((one) => live.some((each) => each.session === one && each.touchedAt > 0)),
				[true, true],
			);
			const index = (use: (index: Reference<typeof ActivityIndex>, root: Context) => Promise<unknown>) =>
				t.host.root(async (root) => use(await root.get(ActivityIndex, {}), root), context);
			assert.equal(
				await index((each, root) => wake(t.host, (args, ctx) => each.settle(args, ctx), quiet, root)),
				true,
			);
			assert.deepEqual(await index((each, root) => each.gathered({ sessions: [quiet] }, root)), [quiet]);
		} finally {
			await rm(folder, { recursive: true, force: true });
		}
	});

	it("takes no more batches of a session removed for good, and leaves it out", async () => {
		await t.host.root(async (root) => (await root.get(ActivityIndex, {})).remove({ session }, root), context);
		const bookmark = await holding(
			t,
			{ kind: "worker", session },
			ActivityFeed,
			{},
			(feed) => feed.bookmark({ conversation: "1" as ConversationKey }, context),
			context,
		);
		assert.equal(bookmark, null);
		const activity = await read(await owner(t, context), () => true);
		assert.deepEqual(activity.sessions, []);
	});
});
