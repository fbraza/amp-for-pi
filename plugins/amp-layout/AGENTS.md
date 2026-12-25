# Amp layout: contributor guide

The README is what people read in Settings → Plugins: keep it about using the layout, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here.

## How it is put together

Pi finds a plugin's facets by their file names at its root: `plugin.json`, `plugin.ts`, `web.tsx`, `server.ts`,
`worker.ts` and `contract.ts` stay there. Everything else lives in a folder by the part of the page it draws, and every
stylesheet in `styles/` (several are shared across folders: the rail's sidebar uses `threads.module.css`).

| Where | What |
| --- | --- |
| `rail/rail-foot.tsx`, `styles/rail-foot.module.css` | Amp's rail, in place of the coding app's `RailFootView`: Threads, Activity, Projects, More, Settings, the Pi mark, and the sidebar's toggle |
| `rail/rail.tsx`, `styles/threads.module.css` | Amp's sidebar, in place of `RailView`: the toolbar, then the Threads list or the project tree |
| `rail/view.ts` | which list the sidebar shows, a page slot the rail sets and the sidebar reads |
| `rail/history.ts` | Back and Forward through the pages this tab showed (the Navigation API), a closed sheet's entry left out |
| `rail/title-bar.tsx` | the window's title bar beside the layout (`TitleBarView`): none in the frame's `desktop` form, the row without its end pieces in `row`, the built-in elsewhere; the rail's presence and model (its root), shared |
| `rail/rail-status.tsx` | the rail's foot: the Pi's status and its card (connection, this device, the account), the owner's Plugins status |
| `rail/measures.tsx` | Cmd+K's Window measures: the host's titlebar area and the frame's form, listed and copied |
| `rail/fold-motion.ts`, `rail/fold-geometry.ts` | the sidebar's fold in Amp's motion: what moves and when (`useFoldMotion`, mounted by the rail), and the arithmetic of where each part starts, tested alone |
| `styles/layout.css` | the frame: the rail beside the sidebar, the toggle's place, the main area's cards and tabs, the fold's marks while it moves |
| `threads/places.ts` | the Threads list's groups by where a session works: its project, a remote machine, No Project |
| `threads/place-icon.tsx` | a group's place icon: a folder (`folder-git` for a repository's), a machine's, No Project's dashed folder |
| `threads/project-name.ts` | a project's own folder, and its name as the list shows it, the folder's last part |
| `threads/collapse.tsx`, `styles/collapse.module.css` | Amp's fold motion: a group's rows slide up under its header and fade |
| `threads/threads.tsx`, `threads/session-row.tsx`, `threads/grouping.ts`, `threads/filing.ts`, `threads/snooze-*`, `threads/pull*`, `threads/wait*`, the rest of `threads/`, `worker.ts`, `server.ts`, `contract.ts` | the Threads list from dbachelder.threads 0.6.0 (MIT), regrouped by place: its rows (with the machine's icon and nested subagents), snoozes, pull requests and the Automation plugin's waits |
| `threads/session-row.tsx` (`RowLead`), `threads/working-subagents.ts`, `styles/session-row.module.css` | Amp's running icon: a working row's lead (a session's or a subagent's, the open one's too) marked `data-working` and pulsing, its status empty |
| `picker/model-picker.tsx`, `styles/model-picker.module.css` | Amp's model picker in place of Pi's `ModelPicker` token (all three variants): the triggers, read-only and loading states, Settings' rows, the phone's sheet, the focus rules |
| `picker/model-card.tsx` | the picker's card: the short list as a menu, Effort and Other Models as nested popovers, the detail panel, the usage line |
| `picker/short-list.ts` | the owner's five models (taglines, descriptions, families) and how they are found among the accounts' models |
| `picker/other-models.ts` | every model grouped by account, and the search |
| `picker/makers.ts` | a model's maker from its id or name, and the built-in kind whose `ProviderMark` stands for a maker or an account |
| `picker/usage.ts` | `useWeeklyUsage` over the model usage plugins' contract (`../../model-usage/contract.web.ts`, a copy; `plugins/model-usage/USAGE-CONTRACT.md`): the week's window or the credits, no line for no credits |
| `picker/preview.ts`, `screenshots/preview.pictures.ts` | the pictures' models and usage line: none as the plugin ships; the pictures' copy of the plugin gets the second file in its place, which reads them from local storage |
| `shared/icons.tsx` | Amp's Lucide icons, the Files view's (Lucide's nearest to Amp's own: Amp's artwork never ships), and the threads plugin's own |
| `shared/repository.ts` | `useIsRepository`, `useRepositories`: whether folders are git repositories (hold `.git`), asked through the files plugin's `Files` once per place, machine and folder |
| `shared/tool.tsx` | Amp's toolbar button (26 px, ghost, a tip below): the sidebar's toolbar and the Files view's |
| `shared/machine-access-server.ts` | the server's one check before it runs a command or reads a path on a machine for a caller (the pull requests' `gh`, the Files view's git): the machine rule or Files' rule from the place, Pi's refusal, then the machine's host |
| `palette/hold.tsx`, `palette/opener.ts` | Amp's search palette's page hold: its command (⌘K) at the page level, the sidebar search's channel (`PaletteOpener`), its sheet, a pick run once it closed |
| `palette/palette.tsx`, `palette/rows.tsx`, `styles/palette.module.css` | the palette: the panel (Elanor's `Modal`, its own modal command scope), the search row and its filter chips, the rows, the footer's hints, the close's motion |
| `palette/results.ts`, `palette/sections.ts` | what the palette lists for a filter and a query, in Amp's order (pure, Pi's `rankLabel`), and the group of each command (Views, Global, Thread, Thread Panes, Navigation, Plugins) |
| `palette/commands.ts`, `palette/places.ts`, `palette/message-search.ts` | what it offers: the commands where the focus was (`commandsAt`), the sessions, workspaces and projects as the sidebar reads them, the message search (`SessionSearch`) |
| `threads/session-lists.ts` | the Threads list's selections at the rail's root (one per filing, the rail's screen), shared by the sidebar and the palette |
| `shared/keycap.tsx`, `styles/keycap.module.css` | Amp's key caps (one cap per step, "or" between keys): a command's keys in effect, or a key written as Pi writes keys (`WrittenKey`); the plugin's one key cap |
| `shared/tip.tsx` | Amp's tips on icon buttons (Elanor's tooltip, which the Amp look draws as Amp's) |
| `shared/messages.ts`, `shared/web-plugin.ts` | the texts people read, and the page's plugin handle that names its page slots |
| `contract.web.ts`, `files/files-pane.tsx` | Amp's Files, a side entry of a session's area (`AmpFilesPane`, registered in `web.tsx`), over the folder the view's conversation works in |
| `files/files-view.tsx`, `files/toolbar.tsx`, `files/tree.tsx`, `styles/files.module.css` | the view: its state, Amp's toolbar, Amp's rows over Elanor's `FileTree` (menus, the new entry's name, uploads, the drag) |
| `files/roots.ts`, `files/listings.ts`, `files/nodes.ts` | its roots (the folder and each repository in it, by name) and their statuses, the folders' `FolderListing`s, the rows made of them (pure) |
| `files/row-status.ts`, `files/git-status.ts` | a row's git state as Amp draws it, and `git status --porcelain=v2 -z` read (both pure) |
| `files/repo-status.ts`, `files/git-command.ts` | `RepoStatus` (`contract.ts`) on the server: the repository holding a folder, followed on disk, through the shared machine check; hardened git |
| `files/uploads.ts`, `files/mention.ts` | uploads, new files and folders through `Files`; Pi's file mention, a copy by name |
| `tabs/amp-tabs.tsx`, `styles/tabs.module.css` | Amp's tabs in place of Pi's pane grid (`PaneLayout`, replaced): one strip, one view shown full width, the others kept mounted hidden where the host asks; command scopes, the top row, the grid's commands |
| `tabs/tab-strip.tsx`, `tabs/thread-tab.tsx` | the strip and its tabs (Pi's band's and tabs' attributes), the thread's tab (the session's name and machine, its ⋯ of the session's commands) |
| `tabs/add-menu.tsx`, `tabs/commands.ts` | Amp's "+" menu over the session's tabs (`useSessionTabs`), and Open Files, Open Changes, Open Terminal with Amp's keys (⌃⇧F, ⌃⇧G, ⌃⇧T) |
| `tabs/entries.ts` | the data: Pi's entries ours replace (Pi's Files), Amp's entries first with their commands, icons and names, the thread ⋯'s commands |
| `tabs/strip.ts`, `tabs/top-band.ts`, `tabs/select-all.tsx` | the strip's order, shown and mounted views, the menu's rows (pure); the strip's place in the window's top row; Select all in a view |
| `screenshots/host-stub/` | a test-only plugin standing in for the macOS app: a separate bar asked for, a titlebar area |
| `screenshots/` | pictures of the layout in a throwaway Pi, beside the Amp look |

Amp's measures come from its app (`app-primary-navigation`, `sidebar-toolbar`, `amp-btn-size-icon-sm`,
`amp-sidebar-menu-button`): a 3.5rem rail of 44 px tiles 4 px apart, a 36 px bar, 26 px buttons with 14 px icons, 6 px
row corners, the accent fill (`--accent`, the Amp look's ghost neutral fill) in view and under the pointer. Amp draws no
line between the rail, the sidebar and its toolbar: the only lines are the cards' and the tab in use's.

`styles/layout.css` finds the coding app's and the pane grid's parts by their data attributes, as their stylesheets are
private, and needs this plugin's rail on the page for every rule. Where one of their rules ties with ours on
specificity theirs wins on order, so ours start at `[data-coding-app]`. A module stylesheet draws no `url()`: Chord's
bundler takes one for a module to import, and the plugin fails on the page.

A row reads its session's location (`useConversationLocation`) and, in the active groups, its subagents
(`usePaneConversations`): a hold each, shared by every reader of the same session (`Locate` and the row; the fold and
the list). Inactive and Archived read neither. A working row's lead (`RowLead`) carries `data-working`, Amp's own mark, and the row's
stylesheet pulses it as Amp's `animate-running-icon-pulse` (2 s ease-in-out, opacity to .25 and scale to .85; under
reduced motion the fade alone): a session's while its `attention` is `working`, a subagent's while its run is `busy`
(`useWorkingSubagents`, over the agent thing's `subagents`, the hold `usePaneConversations` keeps already). Amp draws no
word for it: the status is empty but for "Running" in `threads.module.css`'s `.hidden`, after Pi's link, whose name we
can't extend; a subagent's link, ours, is named "<name>, running" as Amp names a working thread's. A subagent opens at `~side/pi.subagents.pane/<conversation>`, the same
address Pi's own opener goes to (`SubagentPane.part`).

A project's or a folder's group marks a git repository with Lucide's `folder-git` (`useIsRepository`): the files
plugin's `Files { workspace, machine }` answers `entry({ folder, name: ".git" })`, a hold Pi shares per place and
machine. The place is the group's, so the person's access there applies (Use reaches the machine, Read only the place's
folders): a project's own folder (`useProjectFolder`, its session defaults') from the project, a folder group's from the
rail's root, where its sessions are (`folderOfPlace`). The answer is kept for the page's life in a page slot by place,
machine and folder (`"asking"` while on its way, so a second reader never asks again), read and set through `slotOf` in
the effect, not the render's value: two groups mounting together would both see nothing yet. The call takes the
page's context, so a reader gone before the answer still leaves it; the hold stays while the answer is unknown or on its
way (the call goes through it) and is let go once it is known. A refusal, a failure or a hold refused is no repository,
the plain folder; nothing polls, so a folder made a repository meanwhile shows at the next page. The Files view asks
the same answers for the folders in its folder (`useRepositories`: one snapshot string over every folder's slot part). The header's icon box carries `data-amp-place-icon` (`placeMark`: `repository`, `folder`,
`machine`, `none`) for the tests and the pictures; `screenshots/take.ts` gives Cite's folder and the root's folder group
a `.git` folder.

Whoever makes the server run something on a machine must be let use it from that place, as Pi's own plugins check
(its copies, terminals' `checkUse` and `Vcs`'s `foundAt`, are private): `shared/machine-access-server.ts` is ours.
`callerReach(things, at, caller, need, ctx)` reads it now: `"command"` is the machine rule (`checkMachine` over
`machineAnswer`: a person's Use, an agent's Work, the server always), `"read"` Files' rule (`placeReachNow`: Use, or
Read with the place's folders, each path then through `reachablePath`); a refusal is Pi's `forbidden` with Pi's
message. `reachedMachine` reaches the machine only after that (our `unreachable` words), `admitMachine` is Files' own
admission (a person's Use or Read, live, as `FilesAdmitted`) for an object reading a machine, and `reachOfFolders` that
object's reach for a follower (`USE`, or Read's place folders now). `SessionPulls`' `refresh` runs `gh` only on the machines its caller may use from the session: the store's
`due` names the due pull requests' machines, `claim` stamps only those on the usable ones, so a Viewer's refresh
leaves the rest due for someone who may and answers `{ refused: true }`, a value: the page (`pull-links.tsx`) asks no
more while the rows it was refused at stay. `found` stores a pull request only on one of the session's machines (a
folder of the session's there, `PlaceFoldersOf`: its location's and its subagents'), else Pi's `forbidden`, so nobody
present points a later reader's `gh` elsewhere; the worker drops a refusal, never failing the agent's tool.
`test/pulls-server.test.ts` puts a stand-in `gh` on the server's `PATH`, `test/pull-links.test.tsx` stands in
`SessionPulls`; `test/machine-access.test.ts` serves a probe over the module from a test plugin and calls
`callerReach` for a session's agent (Work) in its own process.

Amp's tabs (`tabs/`) replace Pi's pane grid, the layout plugin's `PaneLayout` token (`{ replaces: true }`; only a
session's area draws it, on a desktop: a phone keeps the area's own strip). The host's tree stays the host's and is never
changed but by a pending tab kept (`onChange` with `keep`): every pane it lists stands in one strip (`stripOf`), the one
that never closes first (the transcript, Amp's thread tab), the others in the order the strip first drew them (a ref,
new ones last, in the tree's order when several come at once), and the focused one shows, full width; a tab's press is
`onFocus(pane, { by: "tab" })`, × and a middle click `onClose`, a press in the card while the host focuses none of the
strip's `onFocus(…, { by: "press" })`. Turned off, Pi's grid draws the same tree, arranged as it was. The DOM is Pi's
one group's (`data-pane-layout` › root, `data-title-row` › `data-pane-group` › `data-pane-tabs`, `data-pane-header`,
`data-pane-body` › `data-pane-element`, `data-pane-kept` on a hidden one), so `layout.css`, the Amp look and the fold
find it unchanged; `extendIntoTitleBar` places the strip up or down as Pi's top bands are (`top-band.ts`: the same
attribute and `--band-clear-*`). Each mounted view has its command scope (`useKeyedCommandScopes`), the shown one the
default, and `PaneShown`; Pi's grid's commands are private, so the strip handles Close pane, Previous and Next tab and
Select all by Pi's ids (`commands.ts`, `select-all.tsx`); the others (focus or move to a neighbour, split, zoom, Go to
tab) have nothing to act on. The strip's tabs are ours (Elanor's `Tabs` for the keys) with Pi's attributes; Amp's
measures in `tabs.module.css`'s head; the tab in use joins the card in `layout.css`, its feet Amp's `radius-md` fillets
(two radial gradients drawing the card's line round each), the left one dropped where the first tab meets the card's
square corner (the sidebar open). Amp's entries' tabs take Amp's icon and name (`ampTabOf`, matched by the entry's
icon, the only link from a pane to its entry; a tab named otherwise, a terminal's own name, keeps it).

The "+" menu reads the session's tabs model (`useSessionTabs`, the coding app's named context) and the registry
(`SessionParts`): `SessionTabs.entries` lists only the entries not open, so an entry of the registry offered from a menu
and missing there is open ("Open"; a pick is the model's `open`, which shows one open already). Once a terminal is open
its row runs Pi's New terminal (`pi.terminals.new`) as the session view handles it: the handlers are read with
`commandsAt` from the "+" as it is pressed (`pointerdown`, `keydown`), before the menu's own modal scope opens over the
page (a walk from inside an open overlay starts there); the thread tab's ⋯ reads the session's commands the same way
and runs them as Cmd+K does (`runCommand`, so a page they answer opens in Cmd+K). Pi's own Pin is left out of the ⋯ (our
Pinned group is ours). The keys: Open Files ⌃⇧F, Open Changes ⌃⇧G (Control on a Mac too, as Amp's), Open Terminal ⌃⇧T
on a Mac alone (elsewhere Pi's New terminal has Ctrl+Shift+T); the menu shows each command's keys in effect
(`CommandKeys`). Amp's Desktop, Mac and Artifacts rows have nothing in Pi to open and are left out.
`test/tabs-model.test.tsx` tests the pure parts (run by the page runner: they import the icons),
`test/tabs.test.tsx` the strip and the menu over the coding app's context by its name; `screenshots/take.ts`'s tabs
case draws a session with Files, a terminal and a file, the menu with an open entry and New Terminal, the ⋯, folded.

Amp's Files (`files/`) is a side entry of a session's area of our own (`sidePart` with `AmpFilesPane`, `keepMounted`,
no piece): Pi's own Files pane can't be replaced (a part's first registration wins), so Amp's "+" menu leaves Pi's
out (`tabs/entries.ts`) and lists ours, which ⌃⇧F opens. It shows the folder the view's conversation works in (`useConversationLocation`), from the session, so Files'
access rule applies: with Use the person writes (`Files.makeFolder`, an empty upload for New File, uploads by
`Files.upload`'s address and a `PUT`, as Pi's private `send.ts` does, the `PUT` a seam a test fakes: `PutFile`; the
uploads' list apart from their states, so a byte sent renders only its row), with Read (a session's Viewer) the tree reads
the session's folders only and the writing tools are left out. Its parts follow Amp's file tree (`3b69712302da7c61.js`
in Amp's cache, `40f3da9eedbd0ea7.js` for the toolbar, `33861e9535edd7b1.js` for the roots): the roots are rows when
there are several (Amp's `rootIsVirtual`), else the one root's entries are the top rows. Amp makes its trees (the
thread's repository, then the others its git status names, `n$`) the folders of a root no one sees, which its tree
sorts as any folder's entries (`ei`: names by `localeCompare`): so the roots stand by name, the session's folder among
the repositories (`amp-for-pi`, `Main Repo`, `pi-cite` in the person's screenshot; Amp names the folder `Main Repo`
where its tree has no repository name, we by its folder's name). A row's id is its root's and its path's (`rowId`), as
a repository's folder shows both as a root and in the session's folder; rows are Elanor's `FileTree` (keys,
type-ahead, the tip for a cut name) drawn with Amp's measures (`files.module.css`: Elanor's guides and inset fill left
out). The row pressed last, file or folder, is Amp's selection (`data-file-tree-active-row`): filled with the accent
whole (`data-amp-selected`), its ⋮ shown while it holds the focus; Elanor's current row (`currentId`) stays the open
file, which it reveals. An open folder listing one folder alone (ignored entries left out as shown, no ghost) is one row
with it, `a / b`, at most 16 deep (Amp's `qr` and the effect that opens that folder): the row's id is the first
folder's (folding it folds the row), its path, git state, menu and drag the last one's, and `treeOf` names the next
folder to open (`opening`), which the view adds to the open ones. New File and New Folder go to the folder picked last,
off while none is picked among several roots (`canCreateHere`), a picked row that is no longer drawn forgotten; Upload
File goes to the one root and is left out among several (`canUpload`); Show Ignored Files shows only while a listed
folder holds an ignored entry; Collapse All is off with no folder open. Every folder is sorted in Amp's order (folders
first, names by an `Intl.Collator`, as `localeCompare`), never the listing's (Pi's sorts by code unit). A root's new
read (the disk changed) reads its shown folders again, as Pi's `FolderListing` reads once; the statuses are read again
when the tab shows again (`usePaneShown`) and when the window regains the focus; a read that failed is said above the
tree with Retry. `useRepositories` asks at most 8 `.git` questions at once. Every folder is listed with `hidden: true` (Amp shows `.git`, `.DS_Store`) on a screen of the view's own
(`useViewScreen`). The git state (`row-status.ts`) is Amp's: four kinds (`Qs`: added, copied and untracked are added;
deleted; renamed; else modified), a folder taking the kind its changes share (`Ha`), a deleted file listed in its
folder struck through and a folder of deleted files listed shut (`pr`, `_r`), ignored rows at 60% and hidden but for a
folder's only entries and the folders holding the open file. Its colours are Amp's terminal colours (`--terminal-*`,
light and dark), in `files.module.css`, so they hold without the Amp look. The person's screenshot draws deletions
orange: Amp's colour filters (`data-amp-color-filters=on`: removals `#b8641f`, additions blue), a setting of theirs;
we draw Amp's standard colours. Its icons are Lucide's nearest to Amp's own (`file-code`, `folder`, `folder-open`,
`file-plus`, `folder-plus`, `upload`, `eye`, `eye-off`, `chevrons-down-up`, `ellipsis-vertical`, `list-tree`): Amp's own
artwork never ships in the package. Its stylesheet takes the coding app's side
view padding off around it (`[data-coding-view]:has(> .pane)`): its toolbar's line runs across the card.

`RepoStatus { workspace, machine, folder }` (`contract.ts`, `files/repo-status.ts`) is admitted with the shared
module's `admitMachine`; a followed member has no caller's context, so each read takes Read's folders itself
(`reachOfFolders` over `PlaceFoldersOf`, whose changes it follows), reaches the machine (`reachedMachine`), places the folder (`reachablePath`) and with
Read refuses a root outside the folders (`inFolders`, `outsideFolders`), as `Vcs` does. Git runs hardened through one
`Git` per read (`git-command.ts`, Pi's `git-run.ts` rules: no optional locks, prompts, system configuration, fsmonitor
or filters, the filter drivers read once), 4 MiB of output and 15 s a command at most, `--ignored=matching
--untracked-files=normal` so an untracked or ignored folder is one entry, `--ignore-submodules=dirty` so no
submodule's work tree (and its filters) is walked; such a folder holding `.git` is `nested`, drawn plain. While
followed the machine's watch over the work tree (`.git`, its ignored folders' and nested repositories' names left out:
each nested one is a root followed on its own) and the git folder's `index` and `HEAD` reads it again 300 ms after a
burst, never more than 2 s after its first change. A watch that can't start or fails (Pi's watcher gives up past
10,000 folders) leaves it read every 10 s, a new watch tried at most every minute; `refresh` reads at once without
dropping the watch; the object lingers 30 s. A failure is its value (`ReadFailure`), drawn as no colours (20,000
untracked files in 200 folders read as 4 records in 90 ms). `test/repo-status.test.ts` runs it against a real
temporary repository (a long burst of writes included); `test/files-view.test.tsx` draws the view over stand-ins of
`Files`, `FolderListing` and `RepoStatus`, `test/files-uploads.test.tsx` the writes over a fake `Files` and `PutFile`; the rail's and the rows' page tests load the `transcript` and
`preferences` built-ins, as `web.tsx` contributes a side entry. `screenshots/take.ts` opens the tab over a temporary
folder after the person's screenshot (`Main Repo`, a repository holding repositories of its own; compare
`files-pane-light` with it side by side; a modified, an added, a deleted, an untracked and two ignored entries, a
compacted folder), checks a row's drag and New File, and is the one to compare with Amp's.

A row's Archive reads its place (`useWorkspace` of its parent, a hold shared by the rows of one place) for its Move, as
the row menu's Archive does; the session open leaves for its place first. The thread card is Elanor's tooltip with the
row as its trigger (500 ms in, 100 ms out), its popup made a card: its classes are repeated to outweigh the Amp look's
tip rules, which match Elanor's tooltip by its module class. Its words mount only while it is open; it opens for a pointer alone (not the keyboard's focus, not
under 48rem). A row's buttons take it out of its group, so `handingFocusOn` moves a focus on them to the next row's link:
Pi's rows hand the focus on only from their own line.

The title bar: the macOS and Windows apps ask for a separate bar (`HostNeedsSeparateBar`), so the frame's form there is
`desktop`, and a `TitleBarView` returning nothing leaves no row (`Layout.Root` is a flex column). In `row` (a browser,
the Radius shell) the built-in must still draw: the shared row measures its header, and without one the tabs never go
up. The host's own controls lie over the page's top-start, beside its titlebar area (`--titlebar-area-*`, the host
bridge's): the apps' traffic lights, Back/Forward and Pi switcher, native, and the Radius shell's Radius home, Pi
switcher and home (the shell frames the page, `row` form, 44 px on a desktop). The rules every host shares need no
form: the rail's tiles start below the area's height (`0px` in a browser, which has none). The toggle never moves
(Amp's doesn't): it stands on the sidebar toolbar's row, `--amp-toolbar-row`, open and folded, at the window's top
row's foot in a browser, right under the row where a host draws its controls over it (the shell, the apps); the open
toolbar sits there too, under the sidebar's title row spacer where the sidebar keeps one (`--amp-toolbar-top`).
Whether a host draws controls is told by its titlebar area alone: `--amp-hosted-*` add `0 * var(--titlebar-area-height)`,
invalid in a browser, so each reader's fallback holds there. Folded under a host's controls the tabs come down to the
toggle's row, starting after it, and the row above stays empty: in the shell the toggle's room (a region of the shared
row, `rail-foot.tsx`) takes the whole row (`--amp-hosted-row`), so the pane grid keeps every top band down
(`data-title-row="down"`) and the top-start band clears the toggle (`--amp-hosted-clear`); in the apps the main area's
top padding is the toolbar's row. A region counts only where it crosses the row vertically (the chrome's
`SharedRow.free`): the room stays at the row's foot whatever its width. In a browser the room is the toggle's own box
and the tabs going up keep out of it, as before. Only the apps' own form, `[data-frame]:not([data-bar])`, reuses the
spacer for the strip, centres the open tabs on it, keeps the open sidebar wider than the controls, and marks the tab
band `--app-region: drag` (Pi marks it only in the row form). The tab band's container (`[data-pane-tabs]`, the pane
grid's, which Amp's strip carries) is what the folded rules place and the fold's motion moves. No right-side clearance is kept for the Windows app's caption buttons. The coding app's title row spacer
(`--title-row-block-size`) is reused for the strip over the sidebar. Screens' names the bar showed while the sidebar is
folded (the Inbox, Settings, the start, a session) are gone with it, and the shared row (a browser, the shell) gets
`title={null}`: Pi names the screen there because a folded sidebar hides its rail, while ours stays.

The fold's motion (`fold-motion.ts`) copies Amp's (its app's sidebar FLIP, `PW`/`FW`: 300 ms on
`cubic-bezier(0.32, 0.72, 0, 1)`, the sidebar's content fading in 150 ms, `fill: backwards`). Pi folds the sidebar
(`data-collapsed` on `[data-coding-sidebar]`) from our toggle, its commands and their keys, so the motion follows the
attribute (a `MutationObserver`), not a press; by then the new layout is in, so the frame is measured at the capture
of an input that may fold it, and only then: a click in the toggle (the rail's tiles click it), a key bound to Pi's
`pi.coding.show-sidebar` or `pi.coding.hide-sidebar` (`useKeyMatch`), a click or Enter in a dialog or a menu (a
command's pick). A fold without a fresh measure (1.5 s) just shows, as with reduced motion; an end, finished or
stopped, cancels every animation (the surfaces' `fill: both` ones too). The new boxes are read in a `ResizeObserver` made after the fold: Pi places a top band's
clearances in its own observers, which run first, still before the frame is drawn. Every part goes from its old box
to its new one on the same easing, so what lines up at both ends lines up throughout: the list slides by its width
under the rail and fades (folding, it stays drawn at its old width, `--amp-fold-list`, beyond its emptied column; the
rail and the list are stacked by `z-index` on their grid items while `data-amp-fold` marks the app); each child of a
tab band and a pane's header translate; a card's surface is its group's `::before` (`data-amp-fold-card` on the
group, the card's border made transparent), its insets animated from the old box to the new in the card's own colours
(`pseudoElement`, so corners and line are never scaled), and the card itself, laid out at its new width so nothing
rewraps, translates as its content's anchor does (the composer: the transcript's centred column at the pane's foot;
else the card's corner) and is cut to the surface with a `clip-path` inset one line in (the clip makes the card a
backdrop root, so it keeps its own fill for the composer's glass). A band that stays down scrolls sideways (Pi's
`overflow-x: auto`): it is made `visible` while its parts move. With no card (the Inbox, Settings), the screen
translates inside the main area, which clips it meanwhile. A resize ends the motion. `screenshots/take.ts` holds each
fold 40 ms in (`folding-dark`, `mac-window-folding-dark`, `mac-window-opening-dark`, `radius-folding-dark`,
`radius-opening-dark`), where Amp's card had gone 40% of its way.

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

The model picker replaces `ModelPicker` (`/v1/web/providers`) with `{ replaces: true }`; Pi exposes no built-in to fall
back on, so `ghost`, `field` and `rows` are all ours and keep the token's contract (read on in `model-picker.tsx`'s head).
Pi's words come from the providers plugin's own messages (`messages` of `/v1/providers`), ours from `shared/messages.ts`. The
card is Pi's `Popover` (its `usePopup` rules) with Elanor's fade and scale. Pi lets no plugin use Base UI's submenu
parts, so Effort and Other Models are popovers nested in the card's: Base UI's popovers know their nesting, so a press
in a panel is no press outside the card. Other Models is Elanor's `SearchableDropdown` drawn `inline` in its panel (no
popup of its own to nest), its `isItemEqualToValue` a stable function. The short list is one `role="menu"` with a
roving Tab stop (`rove`); the highlighted row (pointer, else focus) drives the side panel and is filled.
`ProviderRows` carries no kind: a maker maps to the pi-ai provider that sells its models (`builtInKindOf`), an account
to the built-in provider of its `providerName` (Radius's draws Radius's symbol); anything else gets a kind no plugin
declares, which `ProviderMark` draws as a letter. An account's mark has one treatment wherever it stands
(`AccountMark`): the text's one colour by a filter (`brightness(0)`, then `invert(1)` in dark, by `data-color-scheme`
else the device's scheme), faded. While Effort's or Other Models' panel is open the side panel is `visibility: hidden`,
its place kept. Other Models' search keeps Elanor's magnifier while typing and starts the caret after it; its line is
the card's hairline, never the focus colour. Its rows are memoized: a keystroke renders only the rows that came or went.
Pi's `useReturnFocus` is private: `useFocusBack` does the same with the Popover, whose wrapper hands no close reason,
so Escape is caught on the card (not in a panel: React bubbles a portal's keys), the trigger's press on its click.

The pictures' short list needs accounts the test Pi doesn't have (its faux provider only). The shipped `picker/preview.ts`
answers nothing and reads nothing; `screenshots/take.ts` has the repository's copy (`test-kit/repository.ts`) take
`screenshots/preview.pictures.ts` in its place (its `../picker/` imports resolve from either folder), writes that file's
local storage key and reloads the page, so the picker shows those rows and that usage. The copy carries
`plugins/model-usage` alongside, unloaded: the usage contract the picker imports.

The search palette (`palette/`) is Amp's command palette's root layer, its measures and order from Amp's app (each file's
head names them). Its hold is a page hold, so its command's handler stands in the page-level scope; it mounts it only
while the palette can open (a desktop, this plugin's rail on the page: `useShareRail` shares the rail's model, which
the palette reads the root's level and the places' names through), so elsewhere ⌘K is Pi's menu's. ⌘K: Pi's
dispatcher runs, at each scope from the focus's outwards, the first bound command handled there, the bound keys in the
index's order (the person's, the Pi's file's, the device policy's, then the plugins' defaults in plugin order, by
name): both `mod+k` defaults are handled at the page level and `fbraza.amplayout` comes before `pi.commands`, so the
palette's wins with no key change asked of the person; a key the person gives Pi's menu comes first and takes ⌘K back.
The page stand-ins don't order plugins as a Pi does (there Pi's menu wins), so the pictures check ⌘K; the page test
opens the hold through its channel. "Search Threads…" is a command of ours (`SearchThreads`, Amp's ⇧⌘K on a Mac
only: elsewhere Ctrl+Shift+K is Pi's menu's): the hold handles it at the page level (the palette opened on the message
search, for nothing yet), the open palette in its own scope (the search for the field's words), and its row and the
"Search Threads… <query>" row show its keys. Each opening is a palette of its own (keyed by an opening counter), so one
opened again during the last one's close keeps nothing of it; an opening the sheet refuses or ends unshown is dropped
at its `ended`. The commands are `commandsAt` beneath the palette's own overlay (Pi's menu's way), less the
palette's own, Pi's message search (`pi.search.messages`: "Search Threads…" stands in for it) and those taking args; a
command taking the query (`forQuery`) is offered by its title, never as a Prompt row: its pick can't hand it the query
(a handler takes none from a pick, `OpenCommandMenu` opens a page with none), so Prompt holds Search Threads… alone. A
pick runs `runCommand` once the sheet closed, named by the command's id (Pi's failure notice titles it) or else by the
row's title, a `{ page }` answer opening Pi's menu on it (`useOpenCommandMenu`), titled by the row. The footer's keys are
written as Pi writes keys (`escape`, `mod+c`) and drawn for this device; the copy key is ⌘C on a Mac, Ctrl+C elsewhere,
and a refused clipboard write is reported. Amp draws no icon on a command's row: neither do we. The sessions are the Threads list's own selections
(`threads/session-lists.ts`: same params, same holds), every filing but Archived; a session's place at the right is the
sidebar's (`placeOf`, over the row's `useConversationLocation`, a hold shared with its sidebar row). The spaces and the
projects are the root's children in the rail's level (`source.useLevel`): the coding app's `Project` kind, and every
other workspace not a session. Left out, as Pi doesn't offer them: Insert in Prompt (no plugin reaches the focused
composer's handle: `ComposerHandle` is its placing view's), a view's "Open as Tab" (Pi's views don't choose a tab or a
split). The panel is Elanor's `Modal` without a backdrop
(Amp's overlay is invisible), held drawn through its close (`onOpenChangeComplete`) for Amp's `.15s` exit; its focus
comes back where it was before the pick runs (`finalFocus={false}`). The list's top and bottom fade where rows go on
past them. Chips keep the focus in the field (their press is prevented); the rows too: the field drives the list
(`aria-activedescendant`).

## Check it

From the repository's root (its `AGENTS.md`): `npm run check && npm test && npm run test:page`, and
`CHROMIUM_BIN=<chromium> npm run screenshots:amp-layout` for the pictures, the Amp look beside the layout, in
`shots/`. `test/layout.test.ts` names an attribute the stylesheets use that Pi Roam no longer writes; only the
pictures show a change of markup.

## Releases

As the repository's `AGENTS.md` says, tagged `amp-layout-v<version>`. To take a change of the threads plugin, compare
its release with 0.6.0 and carry the change over by hand: the files here have left its rail, its tabs and its styles.
