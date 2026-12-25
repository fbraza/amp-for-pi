// The server's part: the marks may be set, the Selections asked for, the sessions' pull requests and finished waits
// kept, and the Files view's git status read (`files/repo-status.ts`). The groups themselves are the page's.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveMarks, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { SessionRemoved } from "@earendil-works/pi-roam/v1/server/sessions";
import { MARKS, SELECTIONS } from "./contract.ts";
import { serveRepoStatus } from "./files/repo-status.ts";
import { PullStore, servePulls } from "./threads/pulls-server.ts";
import { serveWaits, WaitStore } from "./threads/waits-server.ts";

export default defineFacet((host, self) => {
	serveMarks(host, MARKS);
	serveSelections(host, SELECTIONS);
	servePulls(host);
	serveWaits(host);
	serveRepoStatus(host);
	self.contribute(SessionRemoved, async (session, ctx) => {
		await (await ctx.get(PullStore, {})).forget({ session }, ctx);
		await (await ctx.get(WaitStore, {})).forget({ session }, ctx);
	});
});
