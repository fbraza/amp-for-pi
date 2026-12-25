// Which other accounts Plan limits counts as a Claude subscription: none as shipped. The pictures' copy of the plugin
// takes `screenshots/preview.pictures.ts` in this file's place, counting the test Pi's own account, whose usage the
// test usage source answers.
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";

/** Whether `row`'s account counts as Claude's beside Anthropic's own. */
export function countsAsClaude(_row: ProviderRows): boolean {
	return false;
}
