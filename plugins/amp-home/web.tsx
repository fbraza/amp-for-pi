// The page's part: the home page as a global app titled Home (`home/home-app.tsx`), and its texts. It never takes `/` on
// its own: an owner's Start Pi here does (`side/start-here.tsx`).
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, HomeIcon } from "@earendil-works/pi-roam/v1/web";
import { AmpHomeApp } from "./contract.ts";
import { AmpHomeView } from "./home/home-app.tsx";
import { messages } from "./shared/messages.ts";

export default defineFacet((_host, self) => {
	appView(self, { id: AmpHomeApp, title: messages.message("app"), icon: HomeIcon, component: AmpHomeView });
	self.contribute(Translations, messages.translations);
});
