// The page's part: the coding app's rail (its sidebar) and its rail foot replaced by Amp's sidebar and icon strip, the
// window's title bar by none beside them, Pi's model picker by Amp's, Pi's pane grid by Amp's tabs (one tab strip, one view
// at a time, Amp's "+" menu and its keys: `tabs/`), the frame laid out as Amp's (`layout.css`), Amp's Files as a side
// entry of a session's area (beside Pi's own Files, which can't be replaced), the sessions' menu items, the window
// measures' command, Amp's search palette (⌘K and the sidebar's search, `palette/`), the Activity page (a modal route
// the icon strip opens, `activity/`), Pi's start screen by Amp's (its machine and folder pickers: `start/`), the texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, command, componentOf, pageHold } from "@earendil-works/pi-roam/v1/web";
import { TitleBarView } from "@earendil-works/pi-roam/v1/web/chrome";
import { CodingRailActions, RailFootView, RailView, StartComposer } from "@earendil-works/pi-roam/v1/web/coding";
import { modalRouteView } from "@earendil-works/pi-roam/v1/web/kit";
import { PaneLayout } from "@earendil-works/pi-roam/v1/web/layout";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { ActivityModal } from "./activity/activity-page.tsx";
import { ActivityRoute, activityRoute } from "./activity/route.ts";
import { ACTIONS } from "./sessions/actions.ts";
import "./styles/layout.css";
import { AmpFilesPane } from "./contract.web.ts";
import { AmpFilesPaneView } from "./files/files-pane.tsx";
import { PaletteHold } from "./palette/hold.tsx";
import { OpenPalette, PaletteOpener, paletteChannel, SearchMessages } from "./palette/opener.ts";
import { AmpModelPicker } from "./picker/model-picker.tsx";
import { MeasuresHold, measuresCommand } from "./rail/measures.tsx";
import { AmpSidebar } from "./rail/rail.tsx";
import { AmpRailFoot } from "./rail/rail-foot.tsx";
import { AmpTitleBar } from "./rail/title-bar.tsx";
import { FilesTabIcon } from "./shared/icons.tsx";
import { messages } from "./shared/messages.ts";
import { startCommands } from "./start/commands.ts";
import { AmpStartComposer } from "./start/start-composer.tsx";
import { AmpTabs } from "./tabs/amp-tabs.tsx";
import { tabCommands } from "./tabs/commands.ts";

export default defineFacet((host, self) => {
	self.contribute(Components, [
		componentOf(RailView, AmpSidebar, { replaces: true }),
		componentOf(RailFootView, AmpRailFoot, { replaces: true }),
		componentOf(TitleBarView, AmpTitleBar, { replaces: true }),
		componentOf(ModelPicker, AmpModelPicker, { replaces: true }),
		componentOf(PaneLayout, AmpTabs, { replaces: true }),
		componentOf(StartComposer, AmpStartComposer, { replaces: true }),
	]);
	self.contribute(CodingRailActions, ACTIONS);
	self.contribute(SessionParts, [
		sidePart({
			token: AmpFilesPane,
			title: messages.message("files"),
			icon: FilesTabIcon,
			component: AmpFilesPaneView,
			// Drawing it again lists every open folder anew and drops the scroll: kept mounted while another tab shows.
			keepMounted: true,
		}),
	]);
	self.contribute(Translations, messages.translations);
	modalRouteView(self, { id: ActivityRoute, component: ActivityModal, route: activityRoute });
	measuresCommand(self);
	tabCommands(self);
	startCommands(self);
	pageHold(self, MeasuresHold);
	// The palette's command, its hold and the sidebar's search button meet through one channel, the facet's.
	const palette = paletteChannel();
	command(self, OpenPalette);
	command(self, SearchMessages);
	host.serve(PaletteOpener, { compose: (table) => table[0]?.value });
	self.contribute(PaletteOpener, palette.ask);
	pageHold(self, function AmpPaletteHold() {
		return <PaletteHold channel={palette} />;
	});
});
