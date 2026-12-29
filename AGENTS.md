# Amp for Pi Roam: contributor guide

Each plugin's README is what people read in Settings → Plugins: keep it about using the plugin, in plain CommonMark
(no raw HTML, no relative image links). Everything about how it is built belongs in the AGENTS.md files: this one for
the repository, each plugin's for its own parts.

## Words

The look is Amp's, the words are Pi's: code, texts, tests and docs say what Pi Roam says (`pi:names` with the docs
tool, "The words" and "English on the page"; read it before naming anything).

| Pi's word | Never | Note |
| --- | --- | --- |
| session | thread, chat | a list's row; what Rename, Pin, Archive, Delete, Snooze act on |
| conversation | thread | one line of talk in a session (the main one, a subagent's); "Main conversation" |
| workspace (people read "place") | folder, space | a project, a session, Global; `workspace`, `WorkspaceId` |
| project | | a workspace of kind `pi.coding.project`; it has a start folder and is not that folder |
| folder | directory | a path on a machine |
| location | place | a machine and a folder on it: where a conversation works |
| machine | runner, host, environment | This device, an SSH host, a Radius machine |
| This device | local, this computer | machines' sections read "This device" and "Other machines" |
| Thinking, thinking level | effort | |
| model provider | account (as a model's fact) | "account" stays for a service's account in the usage plugins |
| person | user | "user" stays for a model's message role and a host's account |
| sign in, sign-in | log in, login | |
| title bar | top bar, toolbar (the window's) | a view's own row of buttons may stay a toolbar |

Ours, kept, because Pi has no other word: Snooze and Wake, Activity, "Needs you" (Pi's attention `needs-you`),
Scratch folder and Home (Pi's own), drawer (a phone's sidebar), sidebar. Kurowire's words (grid, operator, sector,
cell, note) are that plugin's. "Amp" stays in the names of the look: Amp layout, Amp look, `AmpFilesPane`, a comment
on what Amp's app does. Old changelog entries keep the words of their day.

`npm run check` holds the words that are gone: `test-kit/check-words.ts` fails on the old words `WORDS` names
(`test-kit/words.ts`: two of the Never column's, and the Settled group's last) in any tracked text file of `plugins/`,
`test-kit/` and the root (`git ls-files`), printing each line. What may still say one (a credit, another plugin's
markup, a stored value or id, the table above) is in `ALLOWED` in `test-kit/words.ts`, an entry a file and a stretch of
its line, with its reason; add one there only for a name that is not ours to change.

## How it is put together

One repository, five plugins (Pi Roam's layout D: `chord.plugins` in `package.json` is `plugins/*`), each switchable
on its own. One `npm install` at the root serves them all; no plugin has a `package.json` of its own (the
pictures' test-only host stub, `plugins/amp-layout/screenshots/host-stub/`, does). Every folder under `plugins/` must
be a plugin, with a facet file: a folder without one is a discovery problem, and an install is refused on any problem.
Code shared by tests or tools goes outside `plugins/` (`test-kit/`).

| Where | What |
| --- | --- |
| `plugins/amp-look/` | `fbraza.amp-look`: Amp's skin and shapes, the color themes (its `AGENTS.md`) |
| `plugins/amp-layout/` | `fbraza.amplayout`: the icon strip, the sessions sidebar, tabs, the search palette, Files, the model picker, no title bar (its `AGENTS.md`) |
| `plugins/model-usage/` | `fbraza.modelusage`: the usage format and `ProviderUsage` (`USAGE-CONTRACT.md`, its `AGENTS.md` for all three usage plugins) |
| `plugins/usage-anthropic/`, `plugins/usage-radius/` | the usage sources, one plugin per kind of account |
| `test-kit/repository.ts` | a copy of the repository's plugins for a test server (below, why a copy) |
| `test-kit/test-pi.ts`, `test-kit/actions.ts` | the pictures' throwaway Pi (a test server, headless Chromium, a scripted model) and its clicks |
| `test-kit/fakes.ts`, `test-kit/fixtures/` | the usage sources' fake `fetch`, accounts and the services' answers |
| `test-kit/sessions.ts`, `test-kit/git.ts` | the server tests' sessions (this device, a session in a folder, a hold), `git` |
| `test-kit/page.ts`, `test-kit/session-row.ts` | the page tests' helpers in the page: a preference set, a call the test answers; a listed session's row |
| `test-kit/device.node.ts`, `test-kit/usage.node.ts` | the page tests' helpers in the test process: folders, repositories and sessions of this device; a model provider |
| `test-kit/remote.node.ts` | the page tests' remote machine no connect reaches: an SSH host whose port closes every connection, counted |
| `test-kit/panes.ts` | amp-layout's tab tests' panes: the coding app's pane ids, a pane, the tree it places them in |
| `test-kit/words.ts`, `test-kit/check-words.ts` | the words that are gone and where they may stand (`ALLOWED`, tested in `words.test.ts`); the check `npm run check` runs |

`kurowire`, the one dependency the plugins import, is another repository's plugin (amp-layout reads its grid contract,
amp-look's tests its stylesheets), pinned to a version; a test server's copy of the repository takes it along
(`packages` in `test-kit/repository.ts`).

A plugin may import another's file by relative path (`plugins/amp-layout/picker/usage.ts` imports
`../../model-usage/contract.web.ts`, the sources `../model-usage/contract.server.ts`): each importer gets its own
copy, frozen at its build, so plugins share identity only through what Pi serves (component tokens, registries,
named contexts, contracts Chord binds by name). A path out of the repository is a build error. `package.json`'s
`exports` names the contracts for another repository to depend on (`@fbraza/amp-for-pi/model-usage/contract.web`),
through the npm package pinned to a version (below).

Plugin names never change (`fbraza.*`, in each `plugin.json`): Pi keeps a plugin's data and switches by name.

## Check it

Built and tested against Pi Roam 1.12.0 (the dev dependency), what ships type-checked against 1.10.0's runtime too (Pi's
own copy under `~/Library/Application Support/Pi/runtime/`), so it needs 1.10.0 or a newer 1.x.

```sh
npm install --ignore-scripts
npm run check && npm test && npm run test:page   # check: types, Biome, Pi's plugin check, the words (test-kit/words.ts)
CHROMIUM_BIN=<chromium> npm run screenshots:amp-layout   # or :amp-look; then look in plugins/<name>/shots/
```

For 1.10.0, copy the repository elsewhere without `node_modules`, the plugins' `test/` and `screenshots/` (they need
1.12.0's testing API) and `test-kit/`, link each entry of the runtime's `node_modules` into the copy's `node_modules`
(and `@types` from this one), and run `tsc -p .` there, `include` set to `plugins/**/*`.

A test server never loads the repository in place: its build copies Pi Roam's contracts from the Pi Roam it runs,
here the repository's own `node_modules`, and a file under a plugin repository's `node_modules` is refused as outside
the plugin's root (the page tests load their plugin in place all the same, and pass). So the end-to-end tests and the
pictures load a copy (`test-kit/repository.ts`), keeping the
repository's paths so the relative imports between plugins resolve; a Pi runs its own Pi Roam from elsewhere.
`SHOTS_TAG=<tag>` writes amp-layout's pictures under names of their own, to keep a run apart from the last. Only the
pictures show a change of Pi's markup: look at them after an update of Pi Roam. Pictures are never committed.

After an update of Pi Roam, set `@earendil-works/pi-roam` in `package.json`'s `devDependencies` to the new version and
run the above.

`pi-roam plugin check .` warns that `amp-look`, `usage-anthropic` and `usage-radius` read with `_` in tool names: no
plugin here declares a kind, so no tool carries them, and renaming would reset everyone's switches, so they stay.

A page test (`test:page`, a `.test.tsx` importing `/v1/testing/component`) runs inside a page of a real Chromium on a
real server, its plugin loaded in place (Pi Roam's `docs/testing.md`, "Component tests in a browser"). The browser is
`CHROMIUM_BIN`'s, else a Chrome or Chromium of the machine's. What to know:

- Use the server's own objects: real folders, repositories and roles. A call can be held back or refused
  (`page.calls`); only what a test can't have is answered by it (`answered` in `test-kit/page.ts`: GitHub, the message
  index).
- `await page.loaded()` before a press on a row: one drawn above it later moves it, and the press fails.
- Renders in a row are one render: wait for each to be drawn where the test is about the change between them.
- Never compare DOM nodes with `assert.equal`, `assert.deepEqual`, `assert.strictEqual` or their `not…` forms, inside
  `waitFor` too: a failure prints both sides, and a node reaches the whole page through React. Assert a string or a
  boolean: `assert.equal(node.getAttribute("data-x"), "y")` or `assert.ok(document.activeElement === row, "the focus on
  the row")`.
- `PI_ROAM_CASE_MS=8000` ends a case that hangs after 8 s instead of two minutes, saying what it waited for.

## Install and apply

The Pi installs the repository's folder once: `pi-roam plugin install <folder> --yes` links it in place (a folder
source, watched); Pi Roam never runs npm in it. After a code change, `pi-roam apply`. After a change of the root
`package.json` (a script, a dev dependency), every plugin here says its dependencies changed: run
`npm install --ignore-scripts` here if needed, then restart the Pi (`pi-roam restart`). A name another source already
claims refuses the install: remove that source first (`pi-roam plugin remove <folder>`). Data stays by plugin name.

## Releases

Each plugin has its own version. Bump `version` in its `plugin.json`, add a dated `## [<version>] - YYYY-MM-DD`
section to its `CHANGELOG.md` with what people see change, and tag `<folder>-v<version>` (`amp-layout-v0.6.0`). Never
move a tag. The `pre-merge/model-usage-v0.1.*` tags come from the history before the merge, when model-usage was a
repository of its own holding all three usage plugins: history only, not installable (no `package.json` at the root).

The repository is one npm package, `@fbraza/amp-for-pi`, carrying all five plugins (people install it with
`pi-roam plugin install npm:@fbraza/amp-for-pi`), with a version of its own. To publish one or more plugin releases:
tag each plugin as above, bump `version` in the root `package.json`, add a dated section to the root `CHANGELOG.md`
listing the plugin versions it carries, commit, tag `v<version>` (`v0.2.0`) and push the commit and the tags.
`.github/workflows/publish.yml` checks that the tag is the package's version, that every changelog has its version's
section and that every plugin's version has its `<folder>-v<version>` tag in the release's history, runs the checks
and the tests, and publishes through npm's trusted publishing (no token; a version already on npm is skipped, so a
failed run can be run again). `files` in `package.json` leaves out the tests, the pictures' code, the pictures and the
AGENTS.md files: look at `npm pack --dry-run` after adding a folder to a plugin.
