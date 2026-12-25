// The page's part: the coding app's rail and its foot replaced by Amp's sidebar and rail, the window's title bar by none
// beside them, Pi's model picker by Amp's, the frame laid out as Amp's (`layout.css`), the sessions' menu items, the
// window measures' command, the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, pageHold } from "@earendil-works/pi-roam/v1/web";
import { TitleBarView } from "@earendil-works/pi-roam/v1/web/chrome";
import { CodingRailActions, RailFootView, RailView } from "@earendil-works/pi-roam/v1/web/coding";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { ACTIONS } from "./actions.ts";
import "./layout.css";
import { MeasuresHold, measuresCommand } from "./measures.tsx";
import { messages } from "./messages.ts";
import { AmpModelPicker } from "./model-picker.tsx";
import { AmpSidebar } from "./rail.tsx";
import { AmpRail } from "./rail-foot.tsx";
import { AmpTitleBar } from "./title-bar.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(RailView, AmpSidebar, { replaces: true }),
		componentOf(RailFootView, AmpRail, { replaces: true }),
		componentOf(TitleBarView, AmpTitleBar, { replaces: true }),
		componentOf(ModelPicker, AmpModelPicker, { replaces: true }),
	]);
	self.contribute(CodingRailActions, ACTIONS);
	self.contribute(Translations, messages.translations);
	measuresCommand(self);
	pageHold(self, MeasuresHold);
});
