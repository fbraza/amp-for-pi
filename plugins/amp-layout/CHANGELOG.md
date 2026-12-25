# Changelog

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
