// What the layout offers other plugins' pages: its side entry of a session's area, Amp's Files
// (`files/files-pane.tsx`), by its token, which the address carries (`~side/fbraza.amplayout.files`). Pi's own Files
// pane stays beside it: a side entry can't be replaced (the first registration of a part wins).
import { ampLayoutWeb } from "./shared/web-plugin.ts";

/** Amp's Files: the session's folder and the repositories in it as one tree, with git's colours. No piece. */
export const AmpFilesPane = ampLayoutWeb.sidePart<undefined>("files");
