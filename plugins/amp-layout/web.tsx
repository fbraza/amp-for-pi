// The page's part: the coding app's rail and its foot replaced by Amp's sidebar and rail, the frame laid out as Amp's
// (`layout.css`), the sessions' menu items, the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, RailFootView, RailView } from "@earendil-works/pi-roam/v1/web/coding";
import { ACTIONS } from "./actions.ts";
import "./layout.css";
import { messages } from "./messages.ts";
import { AmpSidebar } from "./rail.tsx";
import { AmpRail } from "./rail-foot.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(RailView, AmpSidebar, { replaces: true }),
		componentOf(RailFootView, AmpRail, { replaces: true }),
	]);
	self.contribute(CodingRailActions, ACTIONS);
	self.contribute(Translations, messages.translations);
});
