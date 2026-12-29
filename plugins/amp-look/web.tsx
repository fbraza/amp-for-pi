// The look on the page: its stylesheets, the hold that switches them by the person's preferences, and the switches'
// rows in Your settings and commands in Cmd+K. Each rule is inert until `data-amp-look` names its part.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { pageHold } from "@earendil-works/pi-roam/v1/web";
import { LookCommandsHold, lookCommands } from "./look/commands.tsx";
import { LookHold } from "./look/hold.tsx";
import { lookRows } from "./look/rows.tsx";
import { messages } from "./messages.ts";
import "./styles/skin/colors.css";
import "./styles/skin/themes.css";
import "./styles/skin/corners.css";
import "./styles/skin/frame.css";
import "./styles/skin/kurowire.css";
import "./styles/skin/tooltips.css";
import "./styles/skin/type.css";
import "./styles/shapes/composer.css";
import "./styles/shapes/sidebar.css";
import "./styles/shapes/tabs.css";
import "./styles/shapes/transcript.css";

export default defineFacet((_host, self) => {
	pageHold(self, LookHold);
	lookRows(self);
	lookCommands(self);
	pageHold(self, LookCommandsHold);
	self.contribute(Translations, messages.translations);
});
