// The pictures' accounts, in `side/preview.ts`'s place in the pictures' copy of the plugin: the test Pi's own account
// counts as a Claude subscription, so Plan limits reads its usage, which the test usage source answers.
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";

/** Every account counts as Claude's in the pictures. */
export function countsAsClaude(_row: ProviderRows): boolean {
	return true;
}
