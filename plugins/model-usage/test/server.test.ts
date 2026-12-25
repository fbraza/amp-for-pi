// `ProviderUsage` on a real server: it answers a provider's usage from the first source that knows its kind of
// account, `null` for a provider no source knows, and only to someone who may read the provider (a person with no
// role there is refused, a Viewer is let in, a role taken away while held denies the hold).
//
// The source is a fake plugin beside a copy of the core (`repository.ts` says why a copy): it imports the core's
// contract by relative path, as the shipped sources do, and answers one weekly window for the faux model provider's
// kind. One server for the file: each case makes its own provider and people, and no case changes what another reads.

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
	type Contract,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type Reference,
	type RefState,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ProviderId } from "@earendil-works/pi-roam/v1/providers";
import {
	owner as machineOwner,
	type PagePerson,
	person,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { copiedRepository } from "../../../test-kit/repository.ts";
import { ProviderUsage } from "../contract.ts";

/**
 * The fake source: the faux provider's kind, one weekly window at 40 % for the account, resetting at 1e12, its label
 * what the source was told of the account and its request auth.
 */
const FAKE_SERVER = `
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { UsageSources } from "../model-usage/contract.server.ts";

export default defineFacet((_host, self) => {
	self.contribute(UsageSources, [
		{
			id: "fake",
			matches: (account) => account.kind === "pi.test-model-provider.faux",
			read: async ({ account, authorize }) => {
				// The provider's request auth, as the Anthropic source asks for it: the server's hold of the provider.
				const { auth } = await authorize();
				const label = [account.providerType, account.method, typeof auth.apiKey].join(" ");
				return { windows: [{ label, period: "week", used: 0.4, resetsAt: 1000000000000 }], credits: null };
			},
		},
	]);
});
`;

let repository: Awaited<ReturnType<typeof copiedRepository>>;
let t: TestServer;
let owner: PagePerson;
/** Pi's own workspace, where the providers live. */
let pi: WorkspaceId;

before(async () => {
	repository = await copiedRepository(["plugins/model-usage"], {
		extra: [{ folder: "fake", name: "test.usage-fake", server: FAKE_SERVER }],
	});
	t = await testServer({ plugins: [repository.dir, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	pi = (await thingsStore(t.host, context)).pi;
});

after(async () => {
	await t?.close(context);
	await repository?.remove();
});

/** Runs `fn` with `who`'s reference to provider `provider`'s usage, over a link signed in as them. */
async function holding<T>(
	who: PiRoamPrincipal,
	provider: ProviderId,
	fn: (ref: Reference<typeof ProviderUsage>) => Promise<T>,
): Promise<T> {
	const client = await t.client(who, context);
	const ref = client.hold(ProviderUsage, { provider }, context);
	try {
		return await fn(ref);
	} finally {
		ref.release();
	}
}

/** The state `ref` settles in: live, or failed for good (denied). */
function settled<C extends Contract>(ref: Reference<C>, what: string): Promise<RefState> {
	return until(ref.state, (state) => state.kind === "live" || state.kind === "failed", within(what, context)).then(
		() => ref.state.value,
	);
}

describe("ProviderUsage", () => {
	it("answers a provider's usage from the source that knows its account", async () => {
		const provider = await testModelProvider(t, { workspace: pi, by: owner }, context);
		await holding(owner, provider, async (ref) => {
			await until(ref.usage, (usage) => usage !== null, within("the usage", context));
			const usage = ref.usage.value;
			assert.ok(usage !== null);
			assert.deepEqual(usage.windows, [{ label: "faux api_key string", period: "week", used: 0.4, resetsAt: 1e12 }]);
			assert.equal(usage.credits, null);
			assert.equal(usage.error, null);
		});
	});

	it("answers null for a thing no source knows", async () => {
		// A person's id names a thing of no model provider kind: no account, so no source.
		const ann = await person(t, { name: "Ann" }, context);
		await holding({ kind: "server" }, ann.person as string as ProviderId, async (ref) => {
			assert.equal((await settled(ref, "the hold")).kind, "live");
			assert.equal(ref.usage.value, null);
		});
	});

	it("refuses a person who may not read the provider", async () => {
		const provider = await testModelProvider(t, { workspace: pi, by: owner }, context);
		const bea = await person(t, { name: "Bea" }, context);
		await holding(bea, provider, async (ref) => {
			const state = await settled(ref, "the refusal");
			assert.equal(state.kind, "failed");
			assert.ok(state.kind === "failed" && state.cause.kind === "denied");
		});
	});

	it("lets a Viewer of the provider's place in, and denies them once their role is gone", async () => {
		const provider = await testModelProvider(t, { workspace: pi, by: owner }, context);
		const cy = await person(t, { name: "Cy", in: [pi], role: "viewer" }, context);
		await holding(cy, provider, async (ref) => {
			await until(ref.usage, (usage) => usage !== null, within("the usage", context));
			const things = await thingsStore(t.host, context);
			await things.unsetRole({ workspace: pi, party: { kind: "person", person: cy.person } }, context);
			await until(ref.state, (state) => state.kind === "failed", within("the denial", context));
			const state = ref.state.value;
			assert.ok(state.kind === "failed" && state.cause.kind === "denied");
		});
	});
});
