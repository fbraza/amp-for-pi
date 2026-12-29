# Amp layout

Lays out Pi Roam's coding app as Amp's app: a strip of icons at the window's edge, a sidebar that folds under a toggle at the top,
the main area as a panel with no title bar above them, Amp's tabs in a session, Amp's start screen and model picker.
Turn the plugin off to get Pi's own sidebar, bar, start screen, picker and side-by-side panes back.

## The strip

- **Sessions:** the sidebar lists your sessions by what they need from you.
- **Activity:** your usage over time, Amp's Usage page (below). Pi's Inbox has no tile here: **Open Inbox** in the
  search (⌘K) still opens it.
- **Projects:** the sidebar lists the project tree, and what other plugins add to it, drawn as Sessions draws its
  list: Pinned and Archived as there, each project a group's header (its box, its name, a hairline), its sessions under it
  with their machine and status. Open a project's fold to see what it holds, its name to open it.
- **More:** which things the sidebar lists with the sessions. **Sessions and all things** lists each project's and
  each session's other things too, but never Pi's own at the top (the agent tools, mcp.json, the machines… that Pi's
  sidebar shows under **Global**): those are in Settings. The choice is kept by each browser and by the app for macOS
  on its own, so a window may list more than another until you pick the same there.
- At the bottom: **this Pi's status**, a dot (green while connected, amber while connecting, grey while offline); press
  it for a card with this device, the connection and your account (a link to your settings). Then the **Plugins status**
  (for the owner): grey while nothing is pending, orange while plugins changed, have updates or need a restart, red
  while one failed; press it for the Plugins page. Then **Settings** and the **Pi mark** (Home: what your Pi opens
  on).

The toggle at the top folds the sidebar to the strip alone, and opens it again; it stays in the same place both ways.
Picking Sessions or Projects while the sidebar is folded opens it. The sidebar folds and opens in Amp's motion: the list
slides under the strip and fades while the session's panel grows to the left (or shrinks back), its text never rewrapping on
the way, and the tabs move along. With reduced motion asked (your system's setting) it folds at once; dragging the
sidebar's edge never animates.

## Kurowire grids

With the [Kurowire](https://github.com/pasevin/kurowire) plugin installed, the sidebar treats its grids apart. Without
it, nothing here applies.

- **Projects** lists the projects that have a grid, open, each grid with Kurowire's own folder of sectors, agents and
  notes. An agent at work pulses as a working session does, its icon in its own color. A project shows its grids, documents and boards; its sessions are in Sessions. Grids at the root and the
  Kurowire library are listed too.
- **New grid**, at the top of Projects, asks which project (or makes a new one), then creates the grid and opens it.
- **Other projects**, a fold below, holds every other project with everything in it, as Projects shows them without
  Kurowire.
- **Sessions** leaves a grid's agents out, as they are on their grid. An agent comes back into the list while it asks you
  something, when it failed, or once you pin it. ⌘K still finds every agent, and on a grid's agent the row menu offers
  **Open grid**.

The grid's colors come from the Amp look plugin (**Amp colors and type**).

## Activity

Activity shows what your sessions spent, as Amp's Usage page does. At the top right, **Tokens** or **Cost** (dollars),
and the window: **7d**, **14d**, **30d** or **90d**.

- **The chart:** one column a day (over 7 and 14 days with the weekday and the date; over 30 and 90 days with the months
  and the weeks), each session a lane of dots: a dot for each time it worked (every 4 hours over a week, 8 over two,
  each day beyond), bigger for more tokens or more dollars, a thin line through a session's dots. A session's subagents
  count with it. Point at a session, or reach it with Tab, to see its name, what it spent and when ("56M tokens ·
  $3.15", "Oct 20 at 11 AM – Oct 21 at 12 PM").
- **Below:** the window's total, then what it spent **From** each provider and on each **Model**, the most first. A
  provider is named by your model provider when you have one of its kind, else by the kind: two Anthropic model
  providers show as one "Anthropic" line, as Pi records which kind of provider answered, not which one. What a tool spent on
  its own (an image made) shows under **Tools**.

It shows the sessions you may read now. Pi counts usage as each answer comes, while a session runs; to show sessions
you haven't opened since this plugin was installed, Pi reads their history once, in the background, one session at a
time (those active in the last 90 days, the most recent first): "Gathering history… 12 of 80 sessions" says how far it
is, and their usage fills in as each is read. Archived sessions don't show (their usage comes back if you restore
them); sessions deleted for good are forgotten. A compaction's summary and a prompt cache refresh cost a little too but
leave no answer to count, so the totals can be slightly below the cost Pi shows under a session's composer.

Activity opens over whatever the panel shows; Sessions, Projects, Back or Activity again close it.

## No title bar

Beside the layout Pi draws no title bar: the strip, the sidebar and the tabs reach the window's top, as in Amp. In the Pi
Roam app for macOS the window's own controls (the traffic lights, its back and forward buttons and its Pi switcher) are
the app's, which a plugin can't hide: in a window the strip and the sidebar start below them, and the tabs stand beside
them; drag the window by the band they stand in or the tabs' row. With the sidebar folded the toggle stays where it is, below the
window's controls, and the panel's top comes down to its row: the tabs run beside the toggle, under the controls, and
the band above stays empty (drag the window by it). When the app shows no bar (full screen with its bar away)
everything reaches the top. Radius, when it shows your Pi, draws its own controls at the top left (its home, the Pi
switcher, the home button): the strip and the sidebar start below them there too, and folded, the tabs come down beside
the toggle as in the macOS app. In a browser the tab's top keeps the tabs' row, without your name, the Plugins status
or, with the sidebar folded, the name of what is shown. On a phone, and in Pi's other apps, Pi's own bar stays.

If the window's top looks wrong in the app or in Radius, run **Amp layout: Window measures** from the search (⌘K) and
send what it lists: a pick copies it.

## Search

The sidebar's search and ⌘K open Amp's search over the page; ⌘K again, Escape or Back closes it. Type to search
everything, or pick a filter at the right of the field:

- **All:** with nothing typed, **Recent** (the six sessions you touched last) and then every command available where
  you were, by group: **Views**, **Global**, **Session** (the one you're in), **Session panes**, **Navigation** and
  **Plugins** (managing plugins, and every plugin's own commands), each with its keys. Typing shows the best matches
  first: the commands, the sessions and workspaces whose title holds what you typed, **Search messages…**, then the
  closer matches.
- **Commands:** the commands alone. Typing `>` first in All does the same.
- **Sessions:** your sessions, the most recent first, and your workspaces. A session in a workspace reads
  "Workspace › title"; at the right, where the session works, as the sidebar groups it.

**Search messages…** searches the messages of your sessions for what you typed, and lists the matches; pick one to open
its session at that message. On a Mac, ⇧⌘K opens the search straight on it, or searches for what you typed while it is
open. Use ↑ and ↓ to move, Enter to pick. With a session selected, ⌘C (Ctrl+C off a Mac) copies its link. On a phone
the search is Pi's own command menu.

## The sidebar

At the top: back and forward (on a desktop), more to make, search (Amp's search, ⌘K) and the round new session
button. The top stays in place while the list scrolls.

The Sessions list groups your sessions as Amp's own list does:

- **N need you:** how many sessions ask you something, failed, or have an answer you haven't read. Press it to see
  only those; press it again to see all.
- **Pinned:** sessions you pinned, while there are any.
- **A group per project**, named by the project's own name (`Agents`), with its start folder muted beside it where the
  folder is named otherwise (`AGENTS_STUFF`); the full path is in the header's tip.
- **A group per folder** for sessions outside a project, named by the folder they work in (`pi-cite`), as in Amp. A
  folder on another machine says which (`agents · SteamDeck`), and two folders of one name on one machine say the folder each is in (`work/notes`, `home/notes`).
- **A group per remote machine** for sessions outside a project that work in its home folder (an SSH host such as a
  SteamOS desktop), named by the machine.
- **No project:** sessions on this device working in your home folder, a scratch folder, or nowhere yet.
- **Archived:** archived sessions. Press one to restore it and open it.

A project's group shows a box, the project's icon wherever the layout draws one (Projects, the hover card, the folder
picker), so a project never looks like a folder. A folder's group shows a folder, with Amp's git mark on it when the
folder is a git repository (it holds `.git`). Groups stand in the order of their newest session. Under the pointer a group's header shows a new session
button, how many sessions it holds and a chevron. A project's button starts the session in that project, a folder's in
that folder, a machine's on that machine, and No project's without a project. Press the header to fold the group: its
rows slide up under it and the chevron turns. A folded group always shows its count.

A row starts with the icon of the machine the session works on, as the start screen draws it: a laptop for this
device, a server for a Radius machine or an SSH host (a Steam Deck or a raspberry when its name says it), a cloud for a
cloud machine. Then its name and its status in color (Done, Needs you, Failed), or
how long ago it was active. While a session works its icon pulses instead, as in Amp, and its status stays empty (a
screen reader still says it is running). A second line shows only what the group doesn't: a session's own folder outside
a project, its project in Pinned, and its pull requests. A name too long for its row fades out at its end.

Under the pointer a row offers Archive, a small icon with its tip; Archive is the one way to put a session away.
Snooze is in the row's right-click menu: a snoozed session stays in its group, its wake time beside a clock in place of
its status, and doesn't count in **N need you** until its time is up, or until it fails or asks you something (Wake, in the
same menu, ends the snooze early). Copy ID, in that menu too, puts the session's id on the clipboard. Keep
the pointer on a row for half a second and a card opens beside the sidebar: the session's name, how long ago it was
active, and its project, the machine it works on and its folder.
Pull request titles and states need the GitHub CLI, signed in on the machines your sessions work on.

An archived row offers Restore and Delete under the pointer or the keyboard's focus. Delete asks first: a deleted
session can't be brought back. Right-click an archived row for its menu: Restore, Restore and pin, Restore and rename…,
Restore and move…, and Delete…. An archived session can't be pinned, renamed or moved, so those restore it first;
Restore and rename… asks for the name before it restores anything. Where your role at the session's workspace doesn't let
you move things, its row is plain text, with no buttons and no menu.

Drag the panel's left edge to widen or narrow the sidebar: no line shows, as none shows between panes.

A session's subagents stand under it, joined by a line; press one to open its tab in the session. A working subagent's
icon pulses too. The small button at the row's end folds them.

## Tabs

In a session every view opens as a tab in one tab strip at the top of the panel, as in Amp: the session's tab first (the
icon of the machine the session works on, pulsing while the session works, its name, and a **⋯** with Rename, Move,
Change location (while the session's tab is shown), Copy ID, Snooze or Wake, Pin, Archive and Delete, as the sidebar's
rows offer them), then Files, Changes, Terminal, a file… in the order you opened them, kept on this device when you come back to
the session. The pulse, Snooze and Pin need the session in the sidebar's list: a session opened from a link
before the list shows it gets them once it does. The view you pick takes the whole panel: views never stand side by
side while this plugin is on (turn it off and Pi's panes come back as you left them). Files, Changes, the terminal and
any view that stays open in the background keep their state, scroll and all, while another tab shows.

The tab in use joins the panel; the others show their icon and name. Press **×** on the tab in use, or under the
pointer, or middle-click a tab, to close it. A file you tap opens as a tab in italics, replaced by the next one; double-
click it to keep it. A tab marked with a dot opened without you (an agent showed it).

**+** at the tab strip's end (**Open tab**) lists what you can open: **Files** (⌃⇧F), **Changes** (⌃⇧G), **Terminal**
(⌃⇧T on a Mac), then what other plugins add, the session's things and **New…**. A view already open says **Open**:
picking it shows its tab. Once a terminal is open its row reads **New terminal** and makes another. The keys work
anywhere in the session; change them in Pi's keys settings. Pi's own tab keys keep working: close the tab, the
previous or next tab, and **Go to tab…** (**⌘;** then the tab's number on a Mac, **Ctrl+;** then the number
elsewhere, or a list in ⌘K).

## The start screen

A new session starts on Amp's screen: the Pi mark and "What do you want to do?" over the composer, nothing else (no "Work
without a project" line, no **Show me around**: the tour stays on Pi's Home). Under the composer three buttons say how
the session starts: the model, the machine and the folder.

**The machine** shows its icon, its name and where it is: "INRAE-macbook · This device", "SteamDeck · Other
machines". Press it (or **⌃M** on a Mac) for **Choose a machine…**:

- **This device:** the machine Pi runs on, the default.
- **Other machines:** your Radius machines (with **Show my Radius machines in Pi** on, at Global → Radius), your SSH
  hosts, and the cloud machines later plugins add.

Each machine says how many folders and projects you have on it. One that is not yours to use, or where agents may not
work, says so and can't be picked. Pi marks a machine offline when it last failed to reach it, and doesn't try again by
itself when the machine comes back (a Steam Deck waking up). So the picker tries every offline machine again as it
opens, and again when you pick one: the row says "Connecting…", the machine is picked once it answers, and if it
doesn't, the row goes back to "Offline · Pick to try again". Type to filter. The name is the machine's name in Pi: rename it in Pi (Global's
Settings, Things, under Machines) and the button follows ("This device" → "INRAE-macbook"). The icon follows the
name too: a Steam Deck for a name with "steam", a raspberry for a name with "raspberry" or "rpi", a server for any
other machine, a laptop for This device, a cloud for a cloud machine. Picking a machine starts the session in a
new empty folder there, until you pick a folder.

**The folder** shows the project or folder the session will work in, or **Scratch folder** (a new empty folder for the
session). Press it (or **⌃J** on a Mac) for **Choose a folder on …** ("on SteamDeck…"), which lists only what is on the
machine shown:

- **Projects:** your projects there, the most recent first, each with its box, its name and its start folder's path.
- **Folders:** the folders your sessions worked in there, the most recent first, each with its path, then your **Home**
  folder and **Scratch folder**. **git** marks a folder holding a `.git`.
- Typing filters them, and searches the machine's folders under your home (**More on …**, the machine's name after it).
- **Actions:** **New folder** and **New project**, named by what you typed (picked with nothing typed, the field asks
  for the name), made inside the folder you work in there, else your home. New project makes a Pi project over the new
  folder and starts the session in it. **Other folder…** opens Pi's own folder page: type a path, browse, or pick one
  of your recent folders.

Picking a project starts the session in that project; picking a folder starts it in that folder without making it a
project. On a phone, Pi's own location button stands for both.

## The model picker

Under the composer one button names the model and its thinking level, with its maker's logo: "DeepSeek V4.1 Flash 1214
· max". Press it (or choose **Choose a model** above the composer) for Amp's card:

- **A short list:** Opus 5.5, Sonnet 5.5 and Haiku 5.5 from your Anthropic model provider, Mistral 5 Flash and DeepSeek
  V4.1 Flash 1214 from Radius, each with what it is good at and the mark of the model provider that bills it. A model
  your model providers don't offer is left out; the model in use is always there. When none of them is offered, the card lists
  every model instead.
- **Thinking:** the thinking level, Pi's levels from off to max. Dimmed while the model doesn't think.
- **Other models:** every model your model providers offer, grouped by model provider; type to search, Enter takes the first found.
- **Beside the list:** the model under the pointer (or picked with the arrow keys): its full name, what it is for, its
  model provider, context window, whether it thinks and its price per million tokens. Where a usage plugin tells it, the line
  under them says what its account has left this week ("95% left · resets in 5d 19h") or its credits.

The arrow keys move through the list, → opens Thinking or Other models and ← closes it, Enter picks, Escape closes.
Picking the model in use again changes nothing. A new model keeps the thinking level you had; the first one starts at
medium. On a phone the card is one column, the usage line under the list.

In Settings (Session defaults, a new project's sheet) the picker keeps Pi's rows: Model opens the same card (on a phone
the list of every model in a sheet) and Thinking its own short list.

## Files

A session's **+** offers **Files** (⌃⇧F) in place of Pi's own Files: Amp's file tree of the folder the session works in.

- **Roots:** the session's folder, and each git repository in it as a root of its own, all in the order of their names.
  With a single root its entries are the top rows.
- The row you picked last is highlighted. A folder holding nothing but one folder opens as one row with it
  (`plugins / amp-layout`).
- **Git's colours**, as in Amp: a modified file and the folders holding it in Amp's yellow with an **M**, an added or
  untracked one green with an **A**, a deleted one red and struck through with a **D** (still listed in its folder), a
  renamed one muted with an **R**. A folder holding several kinds of changes shows M. A repository inside another one
  shows plain. The colours follow the repository as files change, without a refresh.
- **Ignored entries** (`node_modules`, `.DS_Store`) are hidden; **Show ignored files** at the toolbar's end shows them
  dimmed (it appears only while a folder shown holds some). Your choice is kept on this device.
- **Collapse all** folds every folder.
- **New file** and **New folder** make their entry in the folder you picked last (the folder of a file you picked);
  type the new name in place and press Enter, or Escape to give up. A new file opens at once. **Upload file** uploads
  into the session's folder; it is there only while that folder is the only root. Files dropped from your device on a
  folder upload there, and a folder's ⋮ menu offers Upload files… into it. An upload whose name is taken asks before
  replacing.
- Tap a file to open it in Pi's file tab (the tab in italics is replaced by the next file you tap); double-click to keep
  it. Drag a row into the composer to mention the file or folder.
- A row's **⋮** menu: Expand, New file…, New folder…, Copy path, Upload files… for a folder; New file…, New folder…,
  Open, Download, Copy path for a file.

Someone who may only read the session (a Viewer) sees the tree of the session's own folders, without the tools that
write. The colours need git on the machine the session works on.

## With the Amp look

The layout uses Pi's design tokens, so it takes the colors and type of the Amp look when that plugin's switches are on.

## Credits

The sessions list, its rows, snoozing and pull requests come from Dan Bachelder's
[Threads](https://github.com/dbachelder/pi-roam-threads) plugin (MIT). The icons are [Lucide](https://lucide.dev)'s
(ISC), as Amp uses them. Both licenses are in `THIRD_PARTY_LICENSES.txt`. Turn the Threads plugin off while this one is
on: both replace the sidebar. Sessions you snoozed with Threads start unsnoozed here: each plugin keeps
its own.

## Installation

This plugin comes with the Amp for Pi Roam repository. From the repository's folder (two levels up from this one):

```sh
pi-roam plugin install . --yes
```

That installs every plugin of the repository; turn off in Settings → Plugins the ones you don't want.
