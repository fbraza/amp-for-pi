# Changelog

## [0.11.0] - 2026-12-29

Pi Roam's words, with Amp's look:

- **Sessions, not threads:** the strip's Sessions tile (was Threads), **New session** and "New session in <project>",
  **Session actions** on a session's tab, "No sessions at work or waiting." and "This session works in no folder."
- **A session's hover card** reads Project, Machine and Folder (was Runner and Directory).
- **The model picker** reads **Thinking** (was Effort) and, beside a model, **Model provider** (was Account).
- **Choose a machine… (⌃M)** (was Choose Where to Run…) lists **This device** and **Other machines** (was Local, Remote
  and an empty Cloud), and its button no longer says "This device" twice. **Choose a folder on <machine>… (⌃J)** (was
  Choose a Directory on …); Cmd+K's two commands read Choose a machine… and Choose a folder….
- **Sentence case** everywhere: N need you, No project, Open tab, New terminal, Open terminal, Other models, Session
  panes, Search everything…, Search messages…, Search commands…, Search sessions…, and in Files New file, New folder,
  Upload file, Show ignored files, Collapse all, New file…, New folder…, Copy path, Upload files…
- **Other words:** a long folder's next page in Files reads **Load more** (was More…), the message search says
  "Searching messages…" while it runs, Activity's totals read "total tokens" and "total cost", and a session you're not
  in says "You aren't in this session."

Projects and folders, told apart:

- **A project's group shows the project's own name** (was its folder's last part) and a **box**, the project icon, in
  place of a folder; its start folder stands beside the name, fainter and smaller, only where it is named otherwise,
  the full path in the tip. A folder's group keeps the folder, with git's mark for a repository.
- **The box stands for a project everywhere** the layout draws one: Projects, the hover card, the folder picker; New
  project draws the box with a plus.
- **The folder picker lists Projects, then Folders** (Home and Scratch folder under Folders), in place of "Folders and
  projects"; the "Project" badge is gone, and a project picked shows its own name on the button.

- **The README** calls Amp's icon strip "the strip" (its section was The rail), and the sessions' tabs "the tab strip".
- **Nothing stored is lost:** your folds, the sidebar's view, snoozes and pins are kept, and a session you settled with
  an older version is listed with the rest.

## [0.10.0] - 2026-12-29

With [Kurowire](https://github.com/pasevin/kurowire) installed (without it nothing changes):

- **Projects lists the projects with a grid**, open, with a **New grid** button above them and every other project under
  **Other projects**.
- **A working agent pulses** in a grid's folder as a working thread does, its icon in its own color, in place of Pi's
  spinning dots.
- **Threads leaves a grid's agents out** unless they ask you something, failed, or are pinned. Their row menu offers
  **Open grid** where Kurowire would offer Put on grid.
- **⌘K lists the grid's commands** (Add agent and the rest), which it left out while you typed.

## [0.9.5] - 2026-12-28

- **Copy ID:** right-click a session (or open the thread tab's ⋯) and pick Copy ID to put the session's id on the
  clipboard.
- **Projects looks like Threads:** Pinned and Archived are the same groups, each project is a group's header (its
  folder, git's mark for a repository, a hairline), and its sessions sit under it with their machine's icon and their
  status in words (Done, Needs you, Failed, a wake time), as in Threads. Pinned sessions show only in Pinned.
- **Pin and Unpin** in the right-click menu are the same on every row, in Threads and in Projects.

## [0.9.4] - 2026-12-28

- **Only Archived stays at the bottom of the Threads list:** the Inactive group and Settle are gone. A session you
  settled before is back in the list; Archive is the one way to put a session away, and the only icon under the pointer.
- **Snooze** is in a row's right-click menu (and the thread tab's ⋯): a snoozed session stays in its group, its wake
  time by a clock in place of its status, and doesn't count in Need You until it wakes; Wake ends it early.
- **A folder on another machine names it:** "agents · SteamDeck". Two folders of one name on one machine say the folder
  each is in: "work/notes", "home/notes".
- **Archived rows:** the name slides left as Restore and Delete come in under the pointer.

## [0.9.3] - 2026-12-27

- **An offline machine comes back in Choose Where to Run… (⌃M):** Pi keeps a machine offline after it failed to reach
  it once, and never tries again by itself, so a Steam Deck that woke up stayed "Offline" and couldn't be picked. The
  picker now tries every offline machine again as it opens, and again when you pick one: the row says "Connecting…",
  the machine is picked once it answers, else the row says "Offline · Pick to try again".

## [0.9.2] - 2026-12-26

- **Your usage when it can't be read:** the model picker shows when its figures were last read and why the newest read
  failed ("As of 6:10 PM · …"), the bar dimmed, instead of old figures as if current; with none left, "Usage not read: …".
  A seat or a budget without a weekly limit shows its line too, named by its period (Monthly, Daily, 5-hour limit).
- **The usage bar's colour:** amber under a quarter left, red under a tenth (it stayed green).
- **Message search (⇧⌘K):** Backspace deletes your query as usual and goes back to Search Everything only once it is empty.
- **Change location… on the start screen** keeps the project you picked.
- A stuck `git` or `gh` command stops after 15 seconds, so Files' colours and pull requests no longer freeze for hours.
- A sidebar note that fails (a pull request link, a wait over) never fails the agent's command or request.

## [0.9.1] - 2026-12-26

- **Need You counts a new thread's first answer:** a session you start from the start screen or a group's "+" and leave
  for another shows in "N Need You", with its dot and Done on its row, once its first answer is there. Before, a new
  session's first answer never counted as unread.
- **The Pi mark opens what your Pi opens on**, always: the Amp home plugin is gone.

## [0.9.0] - 2026-12-26

- **Amp's start screen:** a new session starts on the Pi mark and "What do you want to do?" over the composer, without
  Pi's "Work without a project" line or Show me around. Under the composer, beside the model, two buttons choose where
  the session works:
  - **The machine** ("INRAE-macbook · Local", "SteamDeck · Remote"; ⌃M on a Mac): Choose Where to Run… lists your
    machines under Local, Remote (Radius machines, SSH hosts) and Cloud, each with how many folders and projects you have
    there; offline machines show and can't be picked. A machine's name is its name in Pi: rename it there.
  - **The folder** (⌃J on a Mac): Choose a Directory on … lists the projects and folders on that machine alone, the most
    recent first, with Project and git badges, then Home and Scratch folder; typing filters them and searches the
    machine. New folder and New project make one where you work and start the session in it; Other folder… opens Pi's
    folder page.
- Machine icons tell a Steam Deck and a Raspberry Pi by their names (this plugin's own icons, in Lucide's style); a
  Radius machine is a server, no longer a cloud.

## [0.8.3] - 2026-12-26

- The pull request and snooze clock icons are Lucide's, as the rest of the layout's.

## [0.8.2] - 2026-12-25

- The changes of 0.8.1, which never reached npm, its styles tidied (nothing you see changes).

## [0.8.1] - 2026-12-25

- **The Pi mark opens Amp home** at the bottom of the rail while that plugin is on (else what your Pi opens on, as
  before).
- With the sidebar hidden in the macOS app or in Radius, a screen without tabs (the start screen, Settings, the Inbox)
  and the Activity page start at the sidebar toggle's row, so the window's controls stand on the frame, not on the
  panel, in every theme. Hiding and showing the sidebar moves their panel's edges smoothly, as a session's card moves.

## [0.8.0] - 2026-12-25

- **Activity shows your usage**, after Amp's: Activity in the rail opens a page of your sessions over 7, 14, 30 or 90
  days, in tokens or cost, a lane of dots per session (a tip says its name, tokens, cost and when), and the totals by
  provider and by model. Usage of sessions you haven't opened lately is gathered in the background, one session at a
  time, and the page says how far it is.
- Pi's Inbox no longer has a tile in the rail (Open Inbox in ⌘K still opens it); its waiting dot is gone.
- **Archived sessions can be restored or deleted** from the Threads list: Restore and Delete under the pointer or the
  keyboard's focus (Delete asks first), and a right click's menu: Restore, Restore and pin, Restore and rename…, Restore
  and move…, Delete…. Where your role doesn't allow moving things, the row stays plain text.
- Projects no longer lists Pi's own things (agent tools, mcp.json, machines… under "Global") when More is set to
  "Sessions and all things", which showed in the macOS app (it keeps that choice apart from your browsers). Each
  project's and session's things still show.

## [0.7.1] - 2026-12-25

- Files: a change made just as a repository begins to be followed no longer leaves git's colours out of date until the
  next change.

## [0.7.0] - 2026-12-25

- **The search palette in smaller type**, the sidebar's: titles 13px (were 18px), the field 15px, the filters and what
  stands at the right 12px, the rows and icons in proportion, so more results show at once.
- **The search speaks of sessions:** the filter Threads And Spaces is now Sessions (your workspaces still in it), its
  groups Session and Session Panes. Search Threads… is now Search Messages…, which is what it searches; a key you gave
  it stays.
- The search's Projects filter is gone; projects stay in the sidebar.

## [0.6.1] - 2026-12-25

- The tab in use's outline bends into the panel's edge in one line: its sides no longer run down past its rounded
  feet.

## [0.6.0] - 2026-12-25

- **Tabs as in Amp.** A session's views open as tabs in one strip: the thread's tab first (its machine, its name, a ⋯
  with Rename, Move, Change location, Snooze…, Settle, Pin, Archive and Delete…), then the views in the order you opened
  them, kept per session. The view you pick takes the whole panel; side-by-side panes are gone while Amp layout is on
  and come back when you turn it off. The tab in use joins the panel like a folder tab; × on it and under the pointer,
  middle-click closes, a file's italic tab is kept with a double-click. Views kept open in the background (Files,
  Changes, terminals) keep their state and scroll. Pi's Go to tab… works on the strip.
- **Amp's "+" menu** (Open Tab): Files ⌃⇧F, Changes ⌃⇧G, Terminal ⌃⇧T (on a Mac), each with its keys in caps, "Open" on
  a view already open, New Terminal once a terminal is open, and Pi's New… last.
- **Amp's search palette.** The sidebar's search and ⌘K open it (⌘K again, Escape or Back close it): filters for
  Commands, Threads And Spaces and Projects; with nothing typed, your six latest sessions, then every command available
  where you were, grouped as in Amp, each with its keys; typing shows the best matches first. Search Threads… (⇧⌘K on a
  Mac) lists matching messages across your sessions and opens a session at the hit. A project shows its folder and its
  machine. With a session selected, ⌘C (Ctrl+C elsewhere) copies its link.
- **Amp's Files**, a tab of its own in place of Pi's Files in the "+" menu: the thread's folder and each git repository
  in it as roots in name order, Lucide's icons, Amp's rows; git's letters and colours on files and the folders holding
  them (M, A, D, R), deleted files still listed and struck through, updating as files change; ignored files hidden until
  Show Ignored Files shows them dimmed; Collapse All; a folder holding only one folder opens as one row with it; New
  File, New Folder, Upload File (with a single root), dropping files on a folder, each row's ⋮ menu (Copy Path,
  Download, Upload Files…). Tap a file to open it in Pi's file tab, drag a row into the composer to mention it. A
  session's Viewer sees the tree without the writing tools; when git's status can't be read the tab says why and offers
  Retry, and retries by itself.
- **The sidebar folds as in Amp.** Hiding and showing slide the list under the rail and fade it while the panel grows
  (or shrinks back) without rewrapping its text, the tabs moving along; with reduced motion it changes at once. In the
  macOS app and in Radius the toggle no longer moves: it stays below the window's controls, and the tabs come down
  beside it, leaving the top row free to drag the window; a screen without tabs starts below the toggle too. The top
  row no longer names the open thread while the sidebar is hidden.
- **A working thread's icon pulses** as in Amp, in the sidebar (subagents too) and on its tab; the "Working" word is
  gone (a screen reader still says it is running). With reduced motion it only fades.
- **Amp's git folder icon** on a project's or folder's group whose folder is a git repository.
- Machine icons are Lucide's: a server for an SSH host, a cloud for any other kind of machine.
- **Security:** the pull request lookup runs `gh` only on a machine you may use from that session, records pull requests
  only on the session's machines, and a session's Viewer no longer has it failing every minute. An unreadable answer
  from the GitHub CLI no longer stops a session's other pull requests from refreshing.

## [0.5.2] - 2026-12-25

- In the macOS app with the sidebar hidden, the chat card's top edge no longer runs under the app's Back, Forward and
  Pi switcher buttons: the card starts just below them, and the tabs and the sidebar's toggle move down with it.

## [0.5.1] - 2026-12-25

- In Radius, the rail and the sidebar start below Radius's own controls at the top left (its home, the Pi switcher, the
  home button) instead of under them, and the folded sidebar's toggle stands after them, as in the macOS app.

## [0.5.0] - 2026-12-25

- Amp's model picker in place of Pi's: one button under the composer with the model's maker, its name and its thinking
  level, opening Amp's card: a short list (Opus 5.5, Sonnet 5.5, Haiku 5.5, Mistral 5 Flash, DeepSeek V4.1 Flash 1214)
  with taglines and each account's mark, Effort, Other Models (every model, searched), and beside the list the model's
  description, account, context, thinking, price and, where a usage plugin tells it, the week's usage left.
- Settings' Model row opens the same card; on a phone the card is one column and Settings shows the list of every
  model in a sheet.

## [0.4.0] - 2026-12-25

- No title bar beside the layout: the rail, the sidebar and the tabs reach the window's top. In the macOS app they keep
  clear of the window's own controls, which only the app draws; in full screen with its bar away nothing is reserved.
- Your account and the Plugins status leave the top right for the rail: a status dot whose card names this device, the
  connection and your account, and the Plugins icon above Settings, grey at rest, orange while plugins changed, red
  while one failed.
- The sidebar resizes from the chat's edge, with no line; no line between chat panes either.
- Amp layout: Window measures, in the command menu, lists what the window's host reports.

## [0.3.3] - 2026-12-25

- A thread's subagents fold and open with the groups' motion: they slide up under the thread and fade, and the button's
  chevron turns the same way.

## [0.3.2] - 2026-12-25

- A folder's or a machine's new thread button starts the thread there: it opens working in that folder (or on that
  machine), its name coming from your first message.

## [0.3.1] - 2026-12-25

- Every group's header has the new thread button under the pointer: folder and machine groups too, and a project's
  before its name is known. Outside a project it opens the new thread screen, where you pick the folder or machine.

## [0.3.0] - 2026-12-25

- Keep the pointer on a thread for half a second and a card opens beside the sidebar: its name, how long ago it was
  active, its project, its machine and its folder.
- Under the pointer a row's buttons are Amp's small icons with tips: Snooze, Settle, and a new Archive.
- A group's header shows, under the pointer, a new thread button with its tip, the count and a chevron (down while
  open, right while folded), in Amp's order. No Project offers a new thread too.
- Groups fold and open with Amp's motion: the rows slide up under the header and fade, and the chevron turns.
- A name too long for its row fades out at its end instead of ending in an ellipsis.

## [0.2.1] - 2026-12-25

- Sessions outside a project group by the folder they work in, as Amp's do. No Project holds only those working in your
  home folder, a scratch folder, or nowhere yet.
- A row's name starts right after its machine's icon.

## [0.2.0] - 2026-12-25

- The Threads list groups sessions as Amp does: by project (named by its folder), by remote machine, and No Project,
  with Inactive and Archived at the bottom.
- "N Need You" is a filter: only the sessions that ask you something, failed, or have an answer you haven't read.
- Each row starts with its machine's icon: a laptop for this device, a runner for an SSH host, an orb for any other
  kind.
- A session's subagents stand nested under it; press one to open its tab.
- The tab in use has the same hairline as the panel.

## [0.1.0] - 2026-12-24

- Amp's layout for the coding app: the rail, the sidebar's toggle at the top, the toolbar, the panel.
- The Threads list from dbachelder.threads 0.6.0: groups, two-line rows with status, project badge and pull requests.
