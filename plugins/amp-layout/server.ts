// The server's part: the marks may be set, the Selections asked for, the sessions' pull requests and finished waits
// kept, the Files view's git status read (`files/repo-status.ts`), and the activity index kept and its history gathered
// (`activity/`). The groups themselves are the page's.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveMarks, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { SessionRemoved } from "@earendil-works/pi-roam/v1/server/sessions";
import { serveGathering } from "./activity/gathering-server.ts";
import { ActivityIndex, serveActivity } from "./activity/index-server.ts";
import { MARKS, SELECTIONS } from "./contract.ts";
import { serveRepoStatus } from "./files/repo-status.ts";
import { PullStore, servePulls } from "./sessions/pulls-server.ts";
import { serveWaits, WaitStore } from "./sessions/waits-server.ts";

export default defineFacet((host, self) => {
	serveMarks(host, MARKS);
	serveSelections(host, SELECTIONS);
	servePulls(host);
	serveWaits(host);
	serveRepoStatus(host);
	serveActivity(host);
	serveGathering(host);
	self.contribute(SessionRemoved, async (session, ctx) => {
		await (await ctx.get(PullStore, {})).forget({ session }, ctx);
		await (await ctx.get(WaitStore, {})).forget({ session }, ctx);
		await (await ctx.get(ActivityIndex, {})).remove({ session }, ctx);
	});
});
