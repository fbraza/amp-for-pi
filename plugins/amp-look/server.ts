// The look on the server: the person's switches, and the head script that draws them from the first frame.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { LOOK_HEAD_SCRIPT } from "./look/head-script.ts";
import { SWITCHES, THEME } from "./look/preferences.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [...Object.values(SWITCHES), THEME]);
	self.contribute(PageHeadScripts, { source: LOOK_HEAD_SCRIPT, when: "always" });
});
