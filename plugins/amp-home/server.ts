// The server's part: the plugin's two lists of sessions may be asked for. Everything else the page reads is served by
// Pi and the plugins it reads from (the Amp layout's working sessions, Model usage's readings).
// roam-test: keeps no state
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveSelections } from "@earendil-works/pi-roam/v1/server";
import { SELECTIONS } from "./contract.ts";

export default defineFacet((host) => {
	serveSelections(host, SELECTIONS);
});
