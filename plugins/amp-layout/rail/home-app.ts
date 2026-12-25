// The app the rail's Pi mark opens (`rail-foot.tsx`): Amp home (`plugins/amp-home`) while that plugin is on, named by its
// id rather than imported so the layout runs without it; else none, the app the Pi opens on (Pi's Home by default).
import type { ViewId } from "@earendil-works/pi-roam/v1";

/** Amp home's app id (`AmpHomeApp` in `plugins/amp-home/contract.ts`). */
export const AMP_HOME_APP = "fbraza.amphome.app" as ViewId;

/** Amp home's app while the page's apps (`Apps`) hold it, else `undefined`. */
export function homeApp(apps: { readonly byId: ReadonlyMap<string, unknown> } | undefined): ViewId | undefined {
	return apps?.byId.has(AMP_HOME_APP) ? AMP_HOME_APP : undefined;
}
