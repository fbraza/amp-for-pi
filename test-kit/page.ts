// What the page tests share in the page (`componentPage`): a preference set as the person's other page would, the
// command key, and a server object's method answered by the test (`answered`).

import {
	BACKGROUND_CONTEXT,
	type Contract,
	type JsonValue,
	type Preference,
	type Reference,
} from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import type { ComponentPage } from "@earendil-works/pi-roam/v1/testing/component";

/** The key Pi's commands go with, held (`{Meta>}`) and let go, on the machine the browser runs on. */
export const MOD = navigator.platform.startsWith("Mac")
	? { down: "{Meta>}", up: "{/Meta}" }
	: { down: "{Control>}", up: "{/Control}" };

/** Sets the page's person's `preference` to `value` on the server: the page hears of it as of any change. */
export async function setPreference<T extends JsonValue>(
	page: ComponentPage,
	preference: Preference<T>,
	value: T,
): Promise<void> {
	const mine = await page.host.get(MyPreferences, { key: preference.name }, BACKGROUND_CONTEXT);
	try {
		await mine.set({ version: preference.version, value }, BACKGROUND_CONTEXT);
	} finally {
		mine.release();
	}
}

/**
 * Answers the page's calls of `method` on `Type`'s objects with `answer` from now on, the arguments of each call kept in
 * the list answered. The object is the server's own; only what it can't be made to answer in a test is answered here
 * (GitHub's, an index of messages). Before the page first holds one: `page.calls` can hold a call back or refuse it, not
 * answer it.
 */
export function answered<Args, Answer>(
	page: ComponentPage,
	Type: Contract,
	method: string,
	answer: (args: Args) => Answer,
): readonly Args[] {
	const asked: Args[] = [];
	const { host } = page;
	const hold = host.hold.bind(host);
	const call = async (args: Args): Promise<Answer> => {
		asked.push(args);
		return answer(args);
	};
	Object.assign(host, {
		hold: (...args: Parameters<typeof hold>) => {
			const reference = hold(...args) as Reference<Contract>;
			if (args[0].name !== Type.name) return reference;
			return new Proxy(reference, {
				get: (target, member) => (member === method ? call : Reflect.get(target, member, target)),
			});
		},
	});
	return asked;
}
