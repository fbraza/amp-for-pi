// `picker/preview.ts` as the pictures' copy of the plugin has it (`kit.ts` has the copy write this file over the
// shipped one, which answers nothing): models and a usage line to show where the test Pi has only its faux model
// provider's models and no usage plugin, read from the page's local storage under `PREVIEW_KEY` (the pictures write it,
// then load the page). A value that doesn't parse is none. Its `../picker/` imports resolve from `screenshots/` and
// from `picker/` alike.
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { WeeklyUsage } from "../picker/usage.ts";

export const PREVIEW_KEY = "fbraza.amplayout.picker-preview";

/** The models the picker shows in place of its own and the choice among them, and the usage line it shows. */
export type Preview = {
	readonly rows?: readonly ProviderRows[];
	readonly value?: ModelChoice;
	readonly usage?: WeeklyUsage;
};

/** The last text read and what it said: one parse per change, not per render. */
let last: { readonly text: string | null; readonly preview: Preview | undefined } | undefined;

/** The preview the pictures asked for; `undefined` everywhere else. */
export function preview(): Preview | undefined {
	let text: string | null;
	try {
		text = localStorage.getItem(PREVIEW_KEY);
	} catch {
		return undefined;
	}
	if (last?.text !== text) last = { text, preview: parsed(text) };
	return last.preview;
}

function parsed(text: string | null): Preview | undefined {
	if (text === null) return undefined;
	try {
		// The pictures' own value, written by them a moment before.
		return JSON.parse(text) as Preview;
	} catch {
		return undefined;
	}
}
