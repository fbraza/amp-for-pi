// What the picker shows in place of its own models and usage line for the pictures: nothing, in the plugin as it ships.
// The pictures' copy of the plugin (`screenshots/take.ts`, through `test-kit/repository.ts`) puts
// `screenshots/preview.pictures.ts` in this file's place, which reads what they ask for from the page's local storage;
// here nothing is read.
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { WeeklyUsage } from "./usage.ts";

/** The models the picker shows in place of its own and the choice among them, and the usage line it shows. */
export type Preview = {
	readonly rows?: readonly ProviderRows[];
	readonly value?: ModelChoice;
	readonly usage?: WeeklyUsage;
};

/** No preview: the pictures' copy answers theirs. */
export function preview(): Preview | undefined {
	return undefined;
}
