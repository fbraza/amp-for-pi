# Amp layout: contributor guide

The README is what people read in Settings → Plugins: keep it about using the layout, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here.

## How it is put together

| Where | What |
| --- | --- |
| `rail-foot.tsx`, `rail-foot.module.css` | Amp's rail, in place of the coding app's `RailFootView`: Threads, Activity, Projects, More, Settings, the Pi mark, and the sidebar's toggle |
| `rail.tsx`, `threads.module.css` | Amp's sidebar, in place of `RailView`: the toolbar, then the Threads list or the project tree |
| `view.ts` | which list the sidebar shows, a page slot the rail sets and the sidebar reads |
| `places.ts` | the Threads list's groups by where a session works: its project, a remote machine, No Project |
| `layout.css` | the frame: the rail beside the sidebar, the toggle's place, the main area's cards and tabs |
| `icons.tsx` | Amp's Lucide icons, and the threads plugin's own |
| `tip.tsx` | Amp's tips on icon buttons (Elanor's tooltip, which the Amp look draws as Amp's) |
| `collapse.tsx`, `collapse.module.css` | Amp's fold motion: a group's rows slide up under its header and fade |
| `project-name.ts` | a project's name as the list shows it, its folder's last part |
| `title-bar.tsx` | the window's title bar beside the layout (`TitleBarView`): none in the frame's `desktop` form, the row without its end pieces in `row`, the built-in elsewhere; the rail's presence and root, shared |
| `rail-status.tsx` | the rail's foot: the Pi's status and its card (connection, this device, the account), the owner's Plugins status |
| `measures.tsx` | Cmd+K's Window measures: the host's titlebar area and the frame's form, listed and copied |
| `screenshots/host-stub/` | a test-only plugin standing in for the macOS app: a separate bar asked for, a titlebar area |
| `threads.tsx`, `session-row.*`, `grouping.ts`, `filing.ts`, `snooze-*`, `pulls*`, `waits*`, `worker.ts`, `server.ts`, `contract.ts` | the Threads list from dbachelder.threads 0.6.0 (MIT), regrouped by place: its rows (with the machine's icon and nested subagents), snoozes, pull requests and the Automation plugin's waits |
| `screenshots/` | pictures of the layout in a throwaway Pi, beside the Amp look |

Amp's measures come from its app (`app-primary-navigation`, `sidebar-toolbar`, `amp-btn-size-icon-sm`,
`amp-sidebar-menu-button`): a 3.5rem rail of 44 px tiles 4 px apart, a 36 px bar, 26 px buttons with 14 px icons, 6 px
row corners, the accent fill (`--accent`, the Amp look's ghost neutral fill) in view and under the pointer. Amp draws no
line between the rail, the sidebar and its toolbar: the only lines are the cards' and the tab in use's.

`layout.css` finds the coding app's and the pane grid's parts by their data attributes, as their stylesheets are
private, and needs this plugin's rail on the page for every rule. Where one of their rules ties with ours on
specificity theirs wins on order, so ours start at `[data-coding-app]`. A module stylesheet draws no `url()`: Chord's
bundler takes one for a module to import, and the plugin fails on the page.

A row reads its session's location (`useConversationLocation`) and, in the active groups, its subagents
(`usePaneConversations`): a hold each, shared by every reader of the same session (`Locate` and the row; the fold and
the list). Inactive and Archived read neither. A subagent opens at `~side/pi.subagents.pane/<conversation>`, the same
address Pi's own opener goes to (`SubagentPane.part`).

A row's Archive reads its place (`useWorkspace` of its parent, a hold shared by the rows of one place) for its Move, as
the row menu's Archive does; the session open leaves for its place first. The thread card is Elanor's tooltip with the
row as its trigger (500 ms in, 100 ms out), its popup made a card: its classes are repeated to outweigh the Amp look's
tip rules, which match Elanor's tooltip by its module class. Its words mount only while it is open; it opens for a pointer alone (not the keyboard's focus, not
under 48rem). A row's buttons take it out of its group, so `handingFocusOn` moves a focus on them to the next row's link:
Pi's rows hand the focus on only from their own line.

The title bar: the macOS and Windows apps ask for a separate bar (`HostNeedsSeparateBar`), so the frame's form there is
`desktop`, and a `TitleBarView` returning nothing leaves no row (`Layout.Root` is a flex column). In `row` (a browser,
the Radius shell) the built-in must still draw: the shared row measures its header, and without one the tabs never go
up. The app's own controls (traffic lights, Back/Forward, the Pi switcher) are native, over the page; `layout.css`
keeps the rail and the sidebar below them and the folded toggle after them from `--titlebar-area-*`, scoped to
`[data-frame]:not([data-bar])`, and marks the tab band `--app-region: drag` (Pi marks it only in the row form). No
right-side clearance is kept for the Windows app's caption buttons. The coding app's title row spacer
(`--title-row-block-size`) is reused for the strip over the sidebar. Screens' names the bar showed while the sidebar is
folded (the Inbox, Settings, the start) are gone with it.

A group's new thread opens Pi's start screen (`~new/<place>`) for a project and No Project. That address takes a place,
never a location, so a folder's or a machine's (`NewThreadThere`) makes the session itself at the rail's root as the
start screen does (the nearest Defaults' model or the first offered, Private as they say, `nameFromFirstMessage`) with
the group's location (`folder`, or `scratch` on the machine), and opens it.

A fold (`Collapse`) moves only after a change: a group drawn open at first just stands. Opening is a CSS
`@starting-style` from a `0fr` grid row; folding keeps the rows drawn, inert, for the motion, then drops them. It
clips only while it moves, 3 px past its rows (and `--amp-collapse-reach` up: a subagent's tree line rises into its
parent's row), letting the pointer through where it reaches over; at rest nothing is clipped. A thread's subagents fold
in one too. A name ends in a fade (a mask on `[data-coding-row-name]`),
which needs the row's link stretched over its column: Pi draws it as wide as its name.

## Check it

Built against Pi Roam 1.11.0 (the dev dependency) and type-checked and tested against 1.10.0's runtime (Pi's own copy
under `~/Library/Application Support/Pi/runtime/`), so it needs 1.10.0 or a newer 1.x.


```sh
npm install --ignore-scripts
npm run check && npm test && npm run test:page
CHROMIUM_BIN=<chromium> npm run screenshots   # then look in shots/
```

`test/layout.test.ts` names an attribute the stylesheets use that Pi Roam no longer writes. Only the pictures show a
change of markup. `SHOTS_TAG=<tag>` writes the pictures under names of their own, to keep a run apart from the last.

## Releases

Bump `version` in `plugin.json` and `package.json` together, and add a dated `## [<version>] - YYYY-MM-DD` section to
`CHANGELOG.md` with what people see change. To take a change of the threads plugin, compare its release with 0.6.0 and
carry the change over by hand: the files here have left its rail, its tabs and its styles.
