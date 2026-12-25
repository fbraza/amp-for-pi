# Amp look: contributor guide

The README is what people read in Settings → Plugins: keep it about using the look, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here.

## How it is put together

| Where | What |
| --- | --- |
| `look/` | the switches and the color theme (`themes.ts`): their preferences, the `data-amp-look` and `data-amp-look-theme` attributes, the hold, the head script, the settings rows, the Cmd+K commands, the browser's bar color and the terminals' repaint |
| `styles/skin/` | colors, type, corners and tips, set on Pi's design tokens: `colors.css` (Lights Out), `themes.css` (what the other themes change), `frame.css` (a desktop's two tones), `type.css`, `corners.css`, `tooltips.css` (Elanor's tip has no attribute of its own: its module class is matched by its stable part) |
| `styles/shapes/` | one file per part of the page, anchored on `data-*` attributes |
| `screenshots/` | pictures of the look in a throwaway Pi |

Every rule is scoped by `html[data-amp-look~="<part>"]`. The shapes are cosmetic: a rule that stops matching leaves
that part looking like Pi. The own bubble's colors are Amp's, so it takes them only with both switches on.

Two parts lean on Pi Roam's internals, each covered by `test/hold.test.tsx`:

- `look/browser-bar.ts` puts `theme-color` tags of its own first in the head, ahead of the chrome's
  (`plugins/chrome/theme.tsx`), and keeps them first.
- `look/terminals.ts` writes `<html>`'s `data-color-scheme` again after each change of the look: Pi's terminals read
  their colors again only then (`plugins/terminals/terminal-theme.ts`, `watchTheme`).

## Check it

Built against Pi Roam 1.11.0 (the dev dependency) and type-checked and tested against 1.10.0's runtime (Pi's own copy
under `~/Library/Application Support/Pi/runtime/`), so it needs 1.10.0 or a newer 1.x.


```sh
npm install --ignore-scripts
npm run check && npm test && npm run test:page
CHROMIUM_BIN=<chromium> npm run screenshots   # then look in shots/
```

After an update of Pi Roam, set `@earendil-works/pi-roam` in `package.json`'s `devDependencies` to the new version and
run the above. `test/styles.test.ts` names a token or attribute the styles use that Pi Roam no longer has; only the
pictures show a change of markup. The sidebar's group and row rules are `dbachelder.threads`' markup, which no test here
covers: look with `AMP_LOOK_WITH=<its folder, without node_modules>`. `test/contrast.test.ts` holds the 4.5:1 adjustments.

A page test (`test:page`, `pageStandIns`) runs in jsdom, where every node carries React's internals. Never compare DOM
nodes with `assert.equal`, `assert.deepEqual`, `assert.strictEqual` or their `not…` forms, inside `waitFor` too: on
failure Node inspects both values at depth 1000, the heap grows without bound, and macOS's low-swap killer kills the
test process (six `node` processes of a pi-roam page test were killed this way, looking like pi-roam using hundreds
of GB). A custom message does not stop it. Assert a string or a boolean: `assert.equal(node.getAttribute("data-x"),
"y")` or `assert.ok(document.activeElement === row, "the focus on the row")`. While debugging a page test, cap the
heap (`NODE_OPTIONS=--max-old-space-size=512 npm run test:page`) so a bad assertion fails in a second.

## Releases

Bump `version` in `plugin.json` and `package.json` together, and add a dated `## [<version>] - YYYY-MM-DD` section to
`CHANGELOG.md` with what people see change. `pi-roam plugin check .` warns that `amp-look` reads `amp_look` in tool
names; it matters only if the plugin ever gives agents tools, and renaming would reset everyone's switches, so it stays.
