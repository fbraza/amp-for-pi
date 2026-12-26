// What the sources' tests hand a source in place of the server and the network: a read of an account whose request
// auth is given, and a `fetch` answering from a table of paths while recording what was asked.

import { readFile } from "node:fs/promises";
import { BACKGROUND_CONTEXT, type Ctx, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import type { ProviderId, RequestAuth } from "@earendil-works/pi-roam/v1/providers";
import type { UsageAccount, UsageRead } from "../plugins/model-usage/contract.server.ts";

/** A fixture's JSON, from `test-kit/fixtures/`. */
export async function fixture(name: string): Promise<unknown> {
	return JSON.parse(await readFile(new URL(`fixtures/${name}`, import.meta.url), "utf8"));
}

/** An account of `kind` as the core hands it to a source. */
export function account(fields: Partial<UsageAccount> = {}): UsageAccount {
	return {
		provider: "provider-1" as ProviderId,
		kind: "pi.providers.anthropic",
		providerType: "anthropic",
		method: "oauth",
		...fields,
	};
}

/** A read of `forAccount`, its request auth `auth` (counted in `authorized`). */
export function usageRead(forAccount: UsageAccount, auth: RequestAuth = { auth: {} }) {
	const asked = { authorized: 0 };
	const read: UsageRead = {
		account: forAccount,
		// No source here reads through the call scope: the core's test covers it on a real server.
		ctx: undefined as unknown as Ctx<PiRoamPrincipal>,
		context: BACKGROUND_CONTEXT,
		authorize: async () => {
			asked.authorized += 1;
			return auth;
		},
	};
	return { read, asked };
}

/** One request a fake `fetch` was asked: its address and headers. */
export type Asked = { readonly url: string; readonly headers: Readonly<Record<string, string>> };

/**
 * What a fake `fetch` answers for a path: a status (200) and a JSON body (`text`: these words in its place, as an
 * answer that is no JSON), or no answer at all (`unreachable`: the request fails as the network's do).
 */
export type Answer =
	| { readonly status?: number; readonly body: unknown; readonly text?: string }
	| { readonly unreachable: true };

/**
 * A `fetch` answering each path (and query) of `answers` with its status and JSON body, 404 elsewhere, and the
 * requests it was asked.
 */
export function fakeFetch(answers: Readonly<Record<string, Answer>>) {
	const requests: Asked[] = [];
	const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
		const url = new URL(input instanceof Request ? input.url : input);
		requests.push({ url: url.href, headers: Object.fromEntries(new Headers(init?.headers).entries()) });
		const answer = answers[url.pathname + url.search];
		if (answer === undefined) return new Response("not found", { status: 404 });
		if ("unreachable" in answer) throw new TypeError("fetch failed");
		return new Response(answer.text ?? JSON.stringify(answer.body), {
			status: answer.status ?? 200,
			headers: { "content-type": "application/json" },
		});
	};
	return { fetch: fetch as typeof globalThis.fetch, requests };
}
