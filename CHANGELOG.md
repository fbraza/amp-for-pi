# Changelog

The npm package `@fbraza/amp-for-pi` carries all five plugins. Each plugin's own changes are in its `CHANGELOG.md`;
a package version lists the plugin versions it carries.

## [0.10.0] - 2026-12-29

- Amp layout 0.11.0: **Pi Roam's words** (sessions, Machine and Folder, Thinking, Model provider, This device and Other
  machines, sentence case); **projects and folders told apart** (a project's own name and its box, its start folder
  fainter beside it, Projects and Folders in the folder picker); the strip in the README
- Amp look 0.7.0: **a faint text tone** in every color theme
- Model usage 0.1.2
- Anthropic usage 0.1.2
- Radius usage 0.1.2

## [0.9.0] - 2026-12-29

- Amp layout 0.10.0: **[Kurowire](https://github.com/pasevin/kurowire) grids**, where that plugin is installed:
  Projects lists the projects with a grid, with **New grid** above them; Threads leaves a grid's agents out unless they
  need you; a working agent pulses like a thread
- Amp look 0.6.0: **Kurowire's grid in Amp's colors**
- Model usage 0.1.2
- Anthropic usage 0.1.2
- Radius usage 0.1.2

## [0.8.3] - 2026-12-28

- Amp layout 0.9.5: **Copy ID** in a session's right-click menu and the thread tab's ⋯; **Projects looks like
  Threads** (Pinned and Archived the same groups, a project a group's header, sessions with their machine and status)
- Amp look 0.5.0
- Model usage 0.1.2
- Anthropic usage 0.1.2
- Radius usage 0.1.2

## [0.8.2] - 2026-12-28

- Amp layout 0.9.4: **only Archived stays** at the bottom of the Threads list (no Inactive, no Settle; Snooze in the
  right-click menu, a snoozed session kept in its group with its wake time); a remote folder's group names its machine
  ("agents · SteamDeck"); archived rows slide their name aside for Restore and Delete
- Amp look 0.5.0
- Model usage 0.1.2
- Anthropic usage 0.1.2
- Radius usage 0.1.2

## [0.8.1] - 2026-12-27

- Amp layout 0.9.3: **an offline machine comes back in Choose Where to Run…**, tried again as the picker opens and when
  you pick it, instead of staying offline until Pi restarts
- Amp look 0.5.0
- Model usage 0.1.2
- Anthropic usage 0.1.2
- Radius usage 0.1.2

## [0.8.0] - 2026-12-26

- Amp layout 0.9.2: **your usage when it can't be read** shows its last figures' time and the error instead of old
  figures as current; the usage bar turns amber and red again; Backspace in message search, Change location… on the
  start screen and stuck `git`/`gh` commands fixed
- Amp look 0.5.0
- Model usage 0.1.2: stale figures dropped after 15 minutes; a seat's or a monthly budget's line when there is no weekly
  one (readers elsewhere: name the line by its `period`)
- Anthropic usage 0.1.2
- Radius usage 0.1.2: only a 403 or 404 moves on to the next figure; seats and monthly budgets show a line

## [0.7.0] - 2026-12-26

- Amp layout 0.9.1: **Need You counts a new thread's first answer**, with its dot and Done on its row, once it finishes
  while you're elsewhere; the Pi mark opens what your Pi opens on
- Amp look 0.5.0
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1
- **Amp home is removed:** it is no longer in the package (its last release stays at the tag `amp-home-v0.1.1`). If it
  is still on in your Pi, turn it off; if your Start app was Amp home, choose another in Preferences. The export
  `@fbraza/amp-for-pi/amp-home/contract` is gone.

## [0.6.0] - 2026-12-26

- Amp layout 0.9.0: **Amp's start screen**: no "Work without a project" line nor Show me around; under the composer,
  beside the model, the **machine** (⌃M: Local, Remote, Cloud, with Steam Deck and Raspberry Pi icons) and the
  **folder** (⌃J: the projects and folders on that machine, New folder, New project, Other folder…)
- Amp look 0.5.0
- Amp home 0.1.1
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.5.0] - 2026-12-26

- Amp look 0.5.0: **Amp icons**, Lucide's in place of Pi's own, on until you turn them off; three Catppuccin color
  themes: Frappé, Macchiato and Mocha
- Amp layout 0.8.3: its pull request and snooze clock icons are Lucide's too
- Amp home 0.1.1
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.4.2] - 2026-12-25

The plugins of 0.4.1, published: 0.4.1 never reached npm (a style warning stopped its release's checks).

- Amp home 0.1.1: New session opens the start screen, where you choose the project
- Amp layout 0.8.2: the Pi mark opens Amp home; with the sidebar hidden in the macOS app or Radius, screens without tabs
  keep the window's controls on the frame, their panel moving smoothly
- Amp look 0.4.1
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.4.1] - 2026-12-25

- Amp home 0.1.1: New session opens the start screen, where you choose the project
- Amp layout 0.8.1: the Pi mark opens Amp home; with the sidebar hidden in the macOS app or Radius, screens without tabs
  keep the window's controls on the frame, their panel moving smoothly
- Amp look 0.4.0
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.4.0] - 2026-12-25

- Amp home 0.1.0, a sixth plugin: a home page in Amp's style
- Amp layout 0.8.0: Activity shows your usage, archived sessions restored or deleted from the Threads list, no "Global"
  in Projects in the macOS app
- Amp look 0.4.0
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.3.2] - 2026-12-25

The first of 0.3 on npm: 0.3.0 and 0.3.1 never reached it (their tests failed on GitHub's runner).

- Amp look 0.4.0
- Amp layout 0.7.1: 0.7.0's search palette, and git's colours in Files no longer left out of date by a change made as a
  repository begins to be followed
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.3.1] - 2026-12-25

The plugins of 0.3.0, a test of the Files view changed.

## [0.3.0] - 2026-12-25

- Amp look 0.4.0
- Amp layout 0.7.0: the search palette in the sidebar's smaller type, its filters All, Commands and Sessions, Search
  Messages… in place of Search Threads…
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

Built and tested against Pi Roam 1.12.0; the plugins still need 1.10.0 or a newer 1.x. Pi Roam 1.11.0's chat
can show bold text with its asterisks (Pi Roam's own bug, not these plugins'): 1.12.0 fixes it.

## [0.2.2] - 2026-12-25

The plugins of 0.2.1, published: 0.2.0 and 0.2.1 never reached npm (the release's tests could not run on GitHub's
runner, whose temporary folder others may write).

- Amp look 0.4.0
- Amp layout 0.6.1
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.2.1] - 2026-12-25

- Amp look 0.4.0
- Amp layout 0.6.1: the tab in use's outline without the stubs past its rounded feet
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.2.0] - 2026-12-25

- Amp look 0.4.0
- Amp layout 0.6.0: Amp's tabs and "+" menu, search palette (⌘K), Files with git's colours, the sidebar's fold and
  motion, the working pulse, the git folder icon, a security fix of the pull request lookup
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1

## [0.1.0] - 2026-12-25

The first release on npm: install it with `pi-roam plugin install npm:@fbraza/amp-for-pi`.

- Amp look 0.4.0
- Amp layout 0.5.2
- Model usage 0.1.1
- Anthropic usage 0.1.1
- Radius usage 0.1.1
