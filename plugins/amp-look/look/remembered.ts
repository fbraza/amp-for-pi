// The looks this browser last saw, kept in the origin's `localStorage` so a page's first paint can wear them before the
// person's preferences answer.

import { ampLookPlugin } from "../plugin.ts";
import { knownLooks, type Looks } from "./looks.ts";

/** The `localStorage` key; the origin's storage is every plugin's, so it carries the plugin's name. */
export const REMEMBERED_LOOKS = ampLookPlugin.id("remembered");

/** The looks kept, else none: the browser may refuse its storage (a private mode, a sandboxed frame). */
export function rememberedLooks(): Looks {
	try {
		return knownLooks(localStorage.getItem(REMEMBERED_LOOKS) ?? "");
	} catch {
		return "";
	}
}

export function rememberLooks(looks: Looks): void {
	try {
		localStorage.setItem(REMEMBERED_LOOKS, looks);
	} catch {
		// Storage refused or full: the next start draws Pi's own look until the preferences answer.
	}
}
