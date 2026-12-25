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

From the repository's root (its `AGENTS.md`): `npm run check && npm test && npm run test:page`, and
`CHROMIUM_BIN=<chromium> npm run screenshots:amp-look` for the pictures, in `shots/`. `test/styles.test.ts` names a
token or attribute the styles use that Pi Roam no longer has; only the pictures show a change of markup. The sidebar's
group and row rules are `dbachelder.threads`' markup, which no test here covers: look with
`AMP_LOOK_WITH=<its folder> npm run screenshots:amp-look`. `test/contrast.test.ts` holds the 4.5:1 adjustments.

Releases follow the repository's `AGENTS.md`, tagged `amp-look-v<version>`.
