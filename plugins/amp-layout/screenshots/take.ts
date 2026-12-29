// Pictures of the coding app in Amp's layout, in a test Pi (never yours), beside the Amp look: one case a file in
// `cases/` (each its own head saying what it draws), what they share in `kit.ts`. Look at them after a change, and
// after an update of Pi Roam; they land in `shots/` (`SHOTS_TAG=<tag>` keeps a run's apart).
//
//   CHROMIUM_BIN=<chromium> npm run screenshots:amp-layout
//
// Each is a test case, so a selector that stopped matching ends at the timeout, naming its wait, with the browser and
// the server closed.

import "./cases/layout.ts";
import "./cases/working.ts";
import "./cases/files.ts";
import "./cases/tabs.ts";
import "./cases/palette.ts";
import "./cases/picker.ts";
import "./cases/mac-window.ts";
import "./cases/projects-things.ts";
import "./cases/radius.ts";
import "./cases/archived.ts";
import "./cases/activity.ts";
import "./cases/start.ts";
import "./cases/projects.ts";
import "./cases/kurowire.ts";
