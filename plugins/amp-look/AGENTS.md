# Amp look: contributor guide

The README is what people read in Settings → Plugins: keep it about using the look, in plain CommonMark (no raw HTML,
no relative image links). Everything about how it is built belongs here.

## How it is put together

| Where | What |
| --- | --- |
| `look/` | the switches and the color theme (`themes.ts`): their preferences, the `data-amp-look` and `data-amp-look-theme` attributes, the hold, the head script, the settings rows, the Cmd+K commands, the browser's bar color and the terminals' repaint |
| `styles/skin/` | colors, type, corners and tips, set on Pi's design tokens: `colors.css` (Lights Out), `themes.css` (what the other themes change), `frame.css` (a desktop's two tones), `kurowire.css` (Kurowire's grid, by its data attributes and the `--kurowire-…` variables its themes set, which are not a promised interface: `test/styles.test.ts` holds both against the pinned `kurowire` package; look with amp-layout's `kurowire.ts` pictures), `type.css`, `corners.css`, `tooltips.css` (Elanor's tip has no attribute of its own: its module class is matched by its stable part) |
| `styles/shapes/` | one file per part of the page, anchored on `data-*` attributes |
| `icons/` | which Lucide icon stands for each of Pi Roam's (`map.ts`) and what writes `look/icon-sheet.ts` (`generate.ts`; never edit that by hand) |
| `screenshots/` | pictures of the look in a throwaway Pi |

Every rule is scoped by `html[data-amp-look~="<part>"]`. The shapes are cosmetic: a rule that stops matching leaves
that part looking like Pi. The own bubble's colors are Amp's, so it takes them only with both switches on.

Two parts lean on Pi Roam's internals, each covered by `test/hold.test.tsx`:

- `look/browser-bar.ts` puts `theme-color` tags of its own first in the head, ahead of the chrome's
  (`plugins/chrome/theme.tsx`), and keeps them first.
- `look/terminals.ts` writes `<html>`'s `data-color-scheme` again after each change of the look: Pi's terminals read
  their colors again only then (`plugins/terminals/terminal-theme.ts`, `watchTheme`).

## The icons

A plugin can't swap the components Pi Roam's pages import, so each icon is found by what it draws: a rule of
`svg:has(> path[d="…"])` hides it and shows Lucide's as a mask filled with the text's colour. Those rules are a
script's text that `look/icons.ts` adopts as a constructed stylesheet: a plugin's build refuses `url("data:…")` in a
`.css` file (`pi-roam plugin check` doesn't say; the pictures' Pi shows the plugin failed), and the page's content
policy refuses a `<style>`. So a change of Pi Roam
can bring one of Pi's icons back: `test/icons.test.ts` names an icon with no Lucide one (or a mapping no longer used)
and a stylesheet out of date (a drawing that changed); only the pictures show the icons on a real page (the sheet
adopted, the masks loaded). After an update: map what is new in `icons/map.ts`, `npm run icons`, look at them. A
drawing of Pi Roam's own outside Elanor's set (the Share chip, the coding rail's layers) is listed in `PI_ROAM_ICONS`; a new
one of those no test can name. `lucide-static` is a development dependency: what ships is the sheet, under
`THIRD_PARTY_LICENSES.txt`.

## Check it

From the repository's root (its `AGENTS.md`): `npm run check && npm test && npm run test:page`, and
`CHROMIUM_BIN=<chromium> npm run screenshots:amp-look` for the pictures, in `shots/`. `test/styles.test.ts` names a
token or attribute the styles use that Pi Roam no longer has; only the pictures show a change of markup. The sidebar's
group and row rules are `dbachelder.threads`' markup, which no test here covers: look with
`AMP_LOOK_WITH=<its folder> npm run screenshots:amp-look`. `test/contrast.test.ts` holds the 4.5:1 adjustments.

Releases follow the repository's `AGENTS.md`, tagged `amp-look-v<version>`.
