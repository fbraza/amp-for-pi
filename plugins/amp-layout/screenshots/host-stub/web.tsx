// The page as the macOS app shows it, for the screenshots: the host asks for a separate bar (`HostNeedsSeparateBar`)
// and says where its controls leave the titlebar area (`--titlebar-area-*`, as the host bridge sets them): after the
// traffic lights, Back and Forward and the Pi switcher, 44 px tall. A test changes the values on the root to show
// another state (full screen with the bar away: all zero).
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { HostNeedsSeparateBar } from "@earendil-works/pi-roam/v1/web/chrome";

export default defineFacet((_host, self) => {
	self.contribute(HostNeedsSeparateBar, true);
	const root = document.documentElement.style;
	root.setProperty("--titlebar-area-x", "236px");
	root.setProperty("--titlebar-area-y", "0px");
	root.setProperty("--titlebar-area-width", "calc(100vw - 236px)");
	root.setProperty("--titlebar-area-height", "44px");
});
