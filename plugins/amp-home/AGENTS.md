# Amp home: contributor guide

The README is what people read in Settings → Plugins: keep it about using the page, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here, and the details in each file's head.

## How it is put together

A global app (`AmpHomeApp`, titled Home) that never takes `/` on its own: an owner's Start Pi here sets the Pi's
default app (`DefaultApp`), as Start app under This Pi in Preferences does. It requires `fbraza.amplayout`, whose
files it imports by relative path (each a copy frozen at this plugin's build), and reads Model usage when it is on.

| Where | What |
| --- | --- |
| `plugin.json`, `plugin.ts`, `web.tsx`, `server.ts`, `contract.ts` | the facets; the app and the two lists of sessions the server serves (`RestingSessions`, `FailedSessions`) |
| `home/home-app.tsx`, `styles/home.module.css` | the page: the columns, the narrow layout, every part's styles |
| `home/head.tsx`, `home/new-session.tsx` | the greeting and its summary; New session |
| `sessions/lists.ts`, `sessions/sections.ts` | the three lists and the open requests; their split into the sections (pure) |
| `sessions/needs-you.tsx`, `sessions/working-now.tsx`, `sessions/earlier.tsx` | the sections; Working now's step and timer, Earlier's All sessions |
| `sessions/projects.ts`, `sessions/words.ts` | a row's project; the greeting's, the timer's, the step's and the summary's words (pure) |
| `side/plan-limits.tsx`, `side/limits.ts`, `side/preview.ts` | Plan limits over Model usage; its account and windows (pure); the pictures' accounts (none as shipped) |
| `side/your-pi.tsx`, `side/choice.ts`, `side/start-here.tsx` | Your Pi's rows; New sessions' value (pure); Start Pi here |
| `shared/messages.ts`, `shared/section.tsx`, `shared/opens.ts` | the texts; a section's label and rows; where a session's link goes |
| `screenshots/take.ts`, `screenshots/preview.pictures.ts` | the pictures, and the account they count as Claude's |

## Notes

What it takes from the Amp layout (`plugins/amp-layout/`), so a change there is one here too: `WorkingSessions`
(`contract.ts`, served by the layout's server), `useWaiting` and the `Waiting` type (`threads/use-waiting.ts`,
`threads/grouping.ts`: the requests the person can answer, as the sidebar's "Need You" reads them), `useLastProject`
(`threads/last-project.ts`: where New session starts), the sidebar's `Shown` page slot (`rail/view.ts`: All sessions
sets it to the Threads list; a page slot is shared by its plugin's name), `untilWords` (`picker/usage.ts`), `PlusIcon`
(`shared/icons.tsx`), and the pictures' `seed`, `withLook` and `around` (`screenshots/kit.ts`). Nothing in the layout
moved for it.

The sections (`sessions/`): three lists of every session below the Pi (`PI_WORKSPACE`), each its first page on the
page's own screen, and the open requests. A session asking something is Waiting, also while it works; a failed one
Failed; Earlier is the first resting ones left (`EARLIER`). The greeting's counts are Needs you's and Working now's.
A session's link carries `{ kind: "default" }`: from an app a move stays in it for a place with no Opens with of its
own, and this app draws no session. Settings, Models and New sessions open in the coding app (its `~settings` piece);
Pi has no page of model providers of its own, so Models opens Global's Settings, where they are listed.

Plan limits (`side/`): Anthropic's account alone for now, recognised by its pi-ai provider name (`ProviderRows`); its
usage is held only while the page shows and its tab is visible, the last reading kept meanwhile. Without Model usage
the hold waits unserved and the section stays absent. The pictures' copy takes `screenshots/preview.pictures.ts` in
`side/preview.ts`'s place, so the test Pi's own account counts as Claude's, and loads Model usage with the test usage
source (`test-kit/usage-source/`) answering a reading the pictures set.

Pi Roam 1.10 has no `shownChoice` in `/v1/web/providers`: `side/choice.ts` says the model in its place.

## Check it

From the repository's root (its `AGENTS.md`): `npm run check && npm test && npm run test:page`, and
`CHROMIUM_BIN=<chromium> npm run screenshots:amp-home` for the pictures, in `shots/`. `test/words.test.ts`,
`test/sections.test.ts`, `test/limits.test.ts` and `test/choice.test.ts` test the pure parts; `test/home.test.tsx` draws
the page over the server's own sessions (their facts set with `setFacts`, a role at Pi given with `setRole`) with the
layout loaded beside it (`// roam-test: plugins`), and `test/plan-limits.test.tsx` Plan limits over Model usage and the
test usage source. A waiting session needs a request the person can answer, which no test makes: `sectionsOf`'s test
covers it.

## Releases

As the repository's `AGENTS.md` says, tagged `amp-home-v<version>`.
