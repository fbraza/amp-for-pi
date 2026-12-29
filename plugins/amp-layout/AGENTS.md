# Amp layout: contributor guide

The README is what people read in Settings → Plugins: keep it about using the layout, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here, and the details in each file's head: a
paragraph below says what spans files and points at the heads, never restates one.

## How it is put together

Pi finds a plugin's facets by their file names at its root: `plugin.json`, `plugin.ts`, `web.tsx`, `server.ts`,
`worker.ts` and `contract.ts` stay there, registering what the folders implement. Everything else lives in a folder by
the part of the page it draws, every stylesheet in `styles/`.

| Where | What |
| --- | --- |
| `rail/rail-foot.tsx`, `styles/rail-foot.module.css` | Amp's icon strip (`AmpRailFoot`) in place of `RailFootView`: its tiles (Activity opens its page), the Pi's status, Settings, the sidebar's toggle |
| `rail/rail.tsx`, `styles/session-list.module.css` | Amp's sidebar in place of `RailView`: the toolbar over the session list or the project tree |
| `rail/view.ts`, `rail/history.ts` | which list the sidebar shows; Back and Forward through the tab's pages |
| `rail/project-tree.tsx`, `styles/project-tree.module.css` | Projects: the coding app's tree drawn as the session list (its model's row looks, Pinned and Archived the list's) |
| `rail/root-things.ts` | the project tree's model without the root's own things (Pi's "Global" under all things) |
| `rail/shared-rail.ts` | the icon strip's presence and the sidebar's model (its root), for the parts outside them: the title bar, the palette, the session tab |
| `rail/title-bar.tsx` | the window's title bar beside the layout (`TitleBarView`): none, or the shared row without its end pieces |
| `rail/rail-status.tsx`, `rail/measures.tsx` | the icon strip's foot: the Pi's status and card, the Plugins status; Cmd+K's Window measures |
| `rail/fold-motion.ts`, `rail/fold-geometry.ts` | the sidebar's fold in Amp's motion, and its arithmetic (pure, tested alone) |
| `styles/layout.css` | the frame: the shared variables, the icon strip beside the sidebar, the toggle, the cards and tabs, the fold's marks |
| `grids/` | Kurowire's grids: which workspaces hold one and who is on them (`grids.tsx`), the Projects view's two trees, what Sessions leaves out and its menu item (`filters.ts`, pure), New grid (`new-grid.tsx`) |
| `sessions/session-list.tsx`, `sessions/session-row.tsx`, `styles/session-row.module.css` | the session list and its rows, from dbachelder.threads 0.6.0 (MIT), regrouped by where sessions work |
| `sessions/group-keys.ts`, `sessions/group-icon.tsx`, `sessions/group-name.tsx` | the groups by where sessions work (`SessionGroupKey`), a group's icon (a project's `box`, `folder-git` for a repository) and its one spelled name |
| `sessions/machines.tsx`, `styles/machines.module.css` | the machines' names, a machine's icon by kind, a row's lead pulsing while it works |
| `sessions/location.ts`, `sessions/project-name.ts` | where a conversation works; a project's own name and start folder |
| `sessions/session-lists.ts` | the session list's selections at the sidebar's root, shared by the sidebar, the palette and the session tab |
| `sessions/collapse.tsx`, `styles/collapse.module.css` | Amp's fold of a group's rows |
| `sessions/archived.tsx`, `styles/archived.module.css` | the Archived group's rows: Restore and Delete, the right click's menu, the questions that outlive a row |
| `sessions/actions.ts`, `sessions/filing.ts`, `sessions/grouping.ts`, `sessions/snooze-*`, `sessions/asking.ts`, `sessions/marks-held.ts` | filing a session (Pin, Snooze, Wake), its group, the snooze sheet, the row menu's items |
| `sessions/pull*`, `sessions/wait*`, `worker.ts`, `server.ts`, `contract.ts`, the rest of `sessions/` | pull requests (`gh`), the Automation plugin's waits, the selections and marks |
| `sessions/working-subagents.ts` | which subagents of a session are at work, for their rows' pulse |
| `picker/model-picker.tsx`, `picker/model-card.tsx`, `styles/model-picker.module.css` | Amp's model picker in place of `ModelPicker`, and its card |
| `picker/short-list.ts`, `picker/other-models.ts`, `picker/makers.ts`, `picker/usage.ts` | the owner's five models, every model by account, a model's maker, the week's usage (`plugins/model-usage/USAGE-CONTRACT.md`) |
| `picker/preview.ts`, `screenshots/preview.pictures.ts` | the pictures' models and usage: none as shipped; the pictures' copy takes the second file in its place |
| `palette/hold.tsx`, `palette/opener.ts` | the search palette's page hold, its commands (⌘K, ⇧⌘K) and the sidebar search's channel |
| `palette/palette.tsx`, `palette/rows.tsx`, `styles/palette.module.css` | the palette's panel, its search row and chips, its rows, its footer |
| `palette/results.ts`, `palette/sections.ts`, `palette/commands.ts`, `palette/workspaces.ts`, `palette/message-search.ts` | what it lists, in Amp's order (pure), and what it offers: commands, places, message hits |
| `tabs/amp-tabs.tsx`, `tabs/tab-strip.tsx`, `styles/tabs.module.css` | Amp's tabs in place of `PaneLayout`: one tab strip, one view shown |
| `tabs/session-tab.tsx` | the session's tab: the session's machine (pulsing while it works), its name, its ⋯ |
| `tabs/add-menu.tsx`, `tabs/commands.ts`, `tabs/entries.ts`, `tabs/tab-names.ts` | the "+" menu, Open Files/Changes/Terminal with Amp's keys, the entries and the ⋯'s items as data, the tabs' names |
| `tabs/strip.ts`, `tabs/order.ts`, `tabs/top-band.ts` | the tab strip's order and menu rows (pure); the order kept per session; its place in the top row |
| `tabs/select-all.tsx`, `tabs/go-to-tab.tsx` | Pi's grid's Select all and Go to tab… on the tab strip |
| `contract.web.ts`, `files/files-pane.tsx`, `files/files-view.tsx` | Amp's Files, a side entry of a session's area, and the view |
| `files/toolbar.tsx`, `files/tree.tsx`, `styles/files.module.css` | its toolbar and its rows over Elanor's `FileTree` |
| `files/roots.ts`, `files/listings.ts`, `files/nodes.ts`, `files/row-status.ts`, `files/git-status.ts` | its roots, listings, rows and git states (the last three pure) |
| `files/repo-status.ts`, `files/repo-follow.ts`, `files/git-command.ts` | `RepoStatus` on the server: a folder's repository, followed as the disk changes; hardened git |
| `files/uploads.ts`, `files/mention.ts` | uploads and new entries through `Files`; Pi's file mention, a copy by name |
| `start/start-composer.tsx`, `styles/start.module.css` | Amp's start screen in place of `StartComposer`: a fork of Pi's (below), the pickers in the footer |
| `start/machine-picker.tsx`, `start/folder-picker.tsx`, `start/start-palette.tsx` | the machine picker (⌃M), the folder picker (⌃J), their shared trigger and card |
| `start/reaching.ts` | the machine picker's tries at the machines Pi says are offline (Pi never tries again by itself) |
| `start/folders.ts`, `start/known.tsx`, `start/commands.ts` | the folders and projects on a machine and the picker's rows (pure); what the screen knows of them; the two commands |
| `shared/machine-kind.ts` | a machine's section (This device, Other machines) and look (laptop, server, Steam Deck, raspberry, cloud), pure |
| `activity/route.ts`, `activity/activity-page.tsx`, `styles/activity.module.css` | the Activity page: a modal route drawn in the coding app's main area, its chart, tip and totals |
| `activity/use-activity.ts`, `activity/chart.ts`, `activity/format.ts` | its data per window; the chart's days, slots, lanes, sizes and totals, its numbers and times (both pure) |
| `activity/usage-rows.ts`, `activity/indexer.ts`, `worker.ts` | the worker's feed: each conversation's entries after its bookmark, as usage rows (the first pure) |
| `activity/buckets.ts`, `activity/index-server.ts` | the server's index: hourly buckets per session, conversation, provider and model (the arithmetic pure); `ActivityFeed`, `UsageActivity` |
| `activity/gathering-server.ts`, `activity/pacing.ts` | the history's gathering: the recent sessions' workers woken one at a time, paced (the pace pure) |
| `activity/preview.ts`, `screenshots/activity-preview.pictures.ts` | the pictures' made-up 90 days: none as shipped; the pictures' copy takes the second file in its place |
| `shared/machine-access-server.ts` | the server's one check before it runs a command or reads a path on a machine for a caller |
| `shared/at.ts`, `shared/folder-name.ts` | where things are (a location, a machine or folder from a workspace, `MachineId`); a folder's name |
| `shared/repository.ts`, `shared/stable.ts` | whether folders are git repositories, asked once per page; the same array while its content is |
| `shared/commands-menu.tsx`, `shared/handled-run.ts` | a menu over the commands handled where it opens (the "+", the ⋯), each run as Cmd+K runs a pick |
| `shared/icons.tsx` | Lucide's icons as Amp draws them, and the Threads plugin's own |
| `shared/tip.tsx`, `shared/tool.tsx`, `styles/tool.module.css` | Amp's tips; its 26 px toolbar button (the tabs' ×, ⋯ and "+" at their own measures) |
| `shared/keycap.tsx`, `styles/keycap.module.css` | Amp's key caps, the plugin's one way to draw keys |
| `styles/shared.module.css` | classes every part shares: `.srOnly` |
| `shared/messages.ts`, `shared/web-plugin.ts` | the texts people read; the page's plugin handle |
| `screenshots/take.ts`, `screenshots/kit.ts`, `screenshots/cases/` | the pictures: one case a file, what they share |
| `screenshots/host-stub/` | a test-only plugin standing in for the macOS app |

## Notes

The frame (`styles/layout.css`'s head): the coding app's and the pane grid's parts are found by their data attributes,
every rule needs this plugin's icon strip on the page, and ours start at `[data-coding-app]` to outweigh theirs on order. The
measures every module draws with (`--amp-radius`, `--amp-line`, `--amp-accent`, `--amp-hover`) are set there once, on
`:root:has([data-amp-icon-strip])`, so popups read them; the model picker, drawn by any app, keeps Pi's tokens. A module
stylesheet draws no `url()`: Chord's bundler takes one for a module to import, and the plugin fails on the page. Data
attributes (`data-amp-*`) are how styles, tests and pictures find our parts.

The session list: the rows, the groups and their names, the machines and the pulse are spread over `sessions/` (the
table); each file's head says its part. A session's location and subagents are holds Pi shares by params, so every
reader of a session (its row, `Locate`, its palette row, its session tab) costs one; the lists' selections likewise
(`session-lists.ts`). A row menu's items run outside React: the sidebar holds the marks for them (`marks-held.ts`) and
shows the snooze sheet they ask for (`asking.ts`); the sidebar stays mounted while it is folded, so the session
tab's ⋯ runs the same items. The Archived group's rows are this plugin's own (`archived.tsx`'s head): Pi allows an
archived session only a restore and a removal, through its parent's Move, so what only a live session takes (Pin,
Rename, Move) restores it first; `test/archived.test.tsx` covers them over the server's own archived sessions.
`test/group-icon.test.tsx` and `test/group-keys.test.ts` cover the groups' keys and their icons, the `working.ts` pictures
a working row; to take a change of the Threads plugin, compare its release with 0.6.0 and carry it over by hand.

The machine check (`shared/machine-access-server.ts`'s head): Pi keeps its own copies private, so this one serves the
pull requests' `gh` (`sessions/pulls-server.ts`) and the Files view's git (`files/repo-status.ts`).
It is tested through the two objects it serves: `test/pulls-server.test.ts` puts a stand-in `gh` on the server's
`PATH`, `test/repo-status.test.ts` runs against a real temporary repository (the roles, an agent refused), and
`test/repo-follow.test.ts` drives the follower (sending, a burst, polling, watch retries) with a watch of its own.

The start screen (`start/`, each head): `StartComposer` has no built-in to wrap, so `start/start-composer.tsx` is a fork
of Pi Roam 1.12.0's `plugins/coding/start-composer.tsx`: how a send makes the session (`startState`, `useWhenKnown`,
`send`) is Pi's line for line, so diff that file at each update of Pi Roam and carry its changes over. It leaves out the
coding rail's selection and folds (private, and Amp's sidebar draws neither) and Pi's place picker in `NoStart`; Pi's
sentence is gone, and the composer takes no `below` slot (Show me around). Where the session works stays Pi's two
choices (`where`, `picked`), the machine derived from the location, so an untouched screen sends no location. Neither
Pi nor Radius says what a machine is: `shared/machine-kind.ts` reads the thing's kind and the machine's name (people
rename machines in Pi, which Radius's sync keeps), and `sessions/machines.tsx` draws every machine icon by it. The folders
come from what Pi serves (Pi's own recent folders are private to its sessions plugin): the sidebar's root level's projects with
their own folders, the session list's sessions at the root with their locations (`start/known.tsx`), `Files.search`
for the rest, Pi's `LocationPage` for paths. `test/start-folders.test.ts` tests the pure parts, `test/start.test.tsx`
the screen over the server's own sessions, folders and a model (a send, New folder, New project, ⌃M and ⌃J), the
`start.ts` pictures both cards, the machine picker's over SSH hosts. `test/machine-picker.test.tsx` tries an offline
machine again (an SSH host whose port closes every connection, `test-kit/remote.node.ts`); the success path needs a
machine that comes back, which no test has.

Files (`files/`, each head): Pi's own Files pane can't be replaced (a part's first registration wins), so ours is a
side entry of its own and the "+" menu lists it in Pi's place. Its parts follow Amp's file tree, its colours Amp's
terminal colours, its icons Lucide's nearest to Amp's own (Amp's artwork never ships). `test/files-view.test.tsx`
draws the view over a real repository (`test-kit/device.node.ts`), `test/files-uploads.test.tsx` the writes.

Tabs (`tabs/`, each head): the host's pane tree stays the host's; the tab strip is drawn with the grid's attributes so the
frame, the Amp look and the fold find it, and each view's command scope is on its element and the card, as the grid's.
The "+" and the session tab's ⋯ read the commands handled where they open (`shared/commands-menu.tsx`; the ⋯ at the
card). `test/tabs-model.test.tsx` tests the pure parts (run by the page runner: they import the icons),
`test/tabs.test.tsx` the strip and the menus over the coding app's context by its name, both over `test-kit/panes.ts`.

The palette (`palette/`, each head; ⌘K's precedence in `opener.ts`'s): a page test doesn't order plugins as a Pi
does (there Pi's menu wins ⌘K), so the pictures check ⌘K and the page test opens the hold through its channel.

The model picker (`picker/`, each head): `ProviderRows` carries no kind, so a maker or an account maps to a built-in
kind for `ProviderMark` (`makers.ts`). The pictures' short list needs accounts the test Pi doesn't have: the copy of
the plugin the pictures load takes `screenshots/preview.pictures.ts` in place of `picker/preview.ts`, and carries
`plugins/model-usage` alongside, unloaded, for the usage contract.

Projects (`rail/project-tree.tsx`'s head): the tree stays the coding app's, its rows `RailRowView`, drawn over a model
of ours whose `look` gives a session the session row's lead and status and a project its group's icon, and whose
`level` leaves out what our Pinned lists; Pinned and Archived are the session list's groups in the place of the coding
app's sections. The coding app's own Pinned is never drawn in Amp's sidebar, so its row menus offer no Pin of their
own: ours (`sessions/actions.ts`) is on every row. `styles/project-tree.module.css` finds the coding app's rows by their data
attributes. `test/project-tree.test.tsx` tests the model, `test/root-things.test.ts` that the coding app still draws
through it, the `projects.ts` pictures the tree beside the session list.

Kurowire (`grids/`, each head): the grids are a Selection by their kind's name (`contract.ts`, `Grids`), empty where
Kurowire isn't installed; `installed` is its thing page being on the page. Who is on a grid comes through Kurowire's own
contract, the npm package `kurowire` pinned in the root `package.json` and built into this plugin: bump it with the
Kurowire a Pi runs, as a change of the grid's `agents` would need it. The grid projects are the coding app's own tree
over a filtered model, so Kurowire draws its folders in the grid rows as in Pi's sidebar. Its folders tell Kurowire who
is on a grid only while the tree is drawn, hence our "Open grid" in Sessions. The palette is marked
`data-command-menu`, as Pi's menu is: Kurowire drops its letter keys while a field has the focus, but not that menu's.
`test/grid-filters.test.ts` covers the pure parts; the screens are in the `kurowire.ts` pictures, over a real Kurowire,
which wait for what each view lists.

The project tree (`rail/root-things.ts`'s head): Pi's things switch (More's "Sessions and all things") is a stored page
slot of the coding app's, kept per browser storage (origin), so the macOS app's page keeps its own: with all things the
coding app drew the root's things under "Global" in the app alone. The sidebar hands its body sections a model whose
root level answers its content alone; `test/root-things.test.ts` checks that the coding app still draws the group from
that answer only (read again after an update of Pi Roam), the `projects-things.ts` pictures the tree in the app's
window.

Activity (`activity/`, each head): Pi keeps no summary of usage by time, model or account (`SessionSpend` is a session's
dollars), but each answer's entry carries pi-ai's message with its provider, model, usage and time. So the plugin keeps
an index of its own, as Pi's search does: a worker feeds it while it runs (`indexer.ts`, a bookmark per conversation,
taken in the same commit as the batch's buckets, so a batch sent twice counts once), and a person reads it through
`UsageActivity`, which keeps the sessions they may read now (`SessionAccess`'s Read, the name from `Locate`, as
`SessionSearch` does). Usage only comes while a worker runs, so one pass reads a session through for good; the gathering
(`gathering-server.ts`, after Pi's backup catch-up) does that pass for the sessions of the last 90 days nobody opened,
holding one worker at a time (`SessionStart`) and waking no more than three within a worker's idle time. A message's
`provider` is pi-ai's (`anthropic`), not the account: the page names it by the one account of that kind
(`useSessionModels` at Pi) or by the kind. A compaction's summary, a prompt cache refresh and a nested tool call's usage
write no entry: the index can't count them. Archived sessions keep their rows, unseen (no `SessionAccess` answer);
`SessionRemoved` forgets a session and refuses its late batches. The page is a modal route (`?modal=`, its piece the
window and the measure), so Back, a reload and a link keep it: it portals into the coding app's `<main>`, which
`layout.css` makes its stacking context so the folded toggle and the sliding list stay over it; elsewhere it shows in
Pi's sheet. Pi's Inbox lost its tile: Cmd+K's Open Inbox still opens it, and the icon strip still goes back from it.
`test/activity-model.test.ts` covers the pure parts and the gathering over stand-ins, `test/activity-index.test.ts` the
index with a real worker, `test/activity.test.tsx` the page's reads (answered by the test) and its keyboard focus,
`test/rail-foot.test.tsx` the tile; the pictures show the rest of the page.

The title bar and the window's top (`rail/title-bar.tsx`, `styles/layout.css`): the hosts' forms (`desktop` in the
apps, `row` in a browser and the Radius shell) and their controls over the top-start are told by the titlebar area
alone (`--titlebar-area-*`); the pictures draw each host's controls in. The fold's motion (`rail/fold-motion.ts`)
copies Amp's FLIP; the pictures hold each fold 40 ms in, where Amp's card had gone 40% of its way.

## Check it

From the repository's root (its `AGENTS.md`): `npm run check && npm test && npm run test:page`, and
`CHROMIUM_BIN=<chromium> npm run screenshots:amp-layout` for the pictures (`screenshots/take.ts` imports one case a
file from `screenshots/cases/`; add a case there, with its own head, and import it). `test/layout.test.ts` names an
attribute the stylesheets use that Pi Roam no longer writes; only the pictures show a change of markup.

## Releases

As the repository's `AGENTS.md` says, tagged `amp-layout-v<version>`.
