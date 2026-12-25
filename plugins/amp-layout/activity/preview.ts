// What the Activity page shows in place of the server's answers for the pictures: nothing, in the plugin as it ships.
// The pictures' copy of the plugin (`screenshots/kit.ts`, through `test-kit/repository.ts`) puts
// `screenshots/activity-preview.pictures.ts` in this file's place, which makes up sessions over the last 90 days; here
// nothing is made up.
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { ActivityRead, Gathering } from "../contract.ts";

/** The activity the page shows in place of the server's: each window's, and the gathering's progress. */
export type ActivityPreview = {
	readonly read: (since: number, now: number) => ActivityRead;
	readonly gathering: Gathering | null;
	/** The accounts the page names providers and models by. */
	readonly rows?: readonly ProviderRows[];
};

/** No preview: the pictures' copy answers theirs. */
export function activityPreview(): ActivityPreview | undefined {
	return undefined;
}
