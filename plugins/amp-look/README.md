# Amp look

Gives Pi Roam the look of Amp, in three parts that each have a switch. All are personal settings and change only your
own pages. **Amp icons are on until you turn them off**; the other two are off until you turn them on.

## Turn it on

Open your settings (the account at the end of the title bar), then Preferences → Appearance. Or press ⌘K (Ctrl+K) and
type **Amp look**.

- **Amp colors and type:** Amp's colors (black or white surfaces and neutral greys unless you pick another theme), the system font, a denser type
  scale, tighter corners and Amp's small tips. The browser's bar on a phone or an installed app turns black or white to match.
- **Amp shapes:** the composer and its round Send button, message bubbles, a narrower column, rounded tabs, and the
  sidebar's New button and group rules.
- **Amp icons:** Lucide's icons, as Amp draws them, in place of Pi's own (Google's Material Symbols). Brand marks,
  illustrations, emoji and text characters stay as they are, as do Pi's icons when printing or with the system's forced
  colors (high contrast).

**Amp color theme** picks among Daydream, Deadpan, Reibey Red, Remarkable Dusk, Downtown, Glass-Steagall Blue and
Lights Out (the default), and three Catppuccin themes: Frappé, Macchiato and Mocha, each Catppuccin Latte in light. It
applies while Amp colors and type is on.

On a desktop each theme has two tones, as Amp does: one round the conversation (sidebar, tabs, margins) and a lighter one
for the conversation itself. Amp layout draws the conversation as a rounded panel.

With the [Kurowire](https://github.com/pasevin/kurowire) plugin installed, **Amp colors and type** also colors its grid:
the cards raised on Amp's panel, Amp's corners and hairlines, and your color theme's hues and status colors. Picking
one of Kurowire's own themes turns this off for as long as you wear it.

Light, Dark or System follows Pi's own Theme setting. The denser type applies with a mouse in a window 48rem wide or
wider; phones keep Pi's sizes. Your own message bubble takes Amp's colors only with both switches on.

Open terminals change color with the look. Some of Amp's code colors, and Pi's delete buttons under the near-white
accent, are adjusted to keep text readable at a 4.5:1 contrast.

Not covered: the phone's tab strip. For Amp's layout too (its icon strip, the sidebar's toggle at the top, the panel), turn on
the Amp layout plugin beside this one.

## Installation

This plugin comes with the Amp for Pi Roam repository. From the repository's folder (two levels up from this one):

```sh
pi-roam plugin install . --yes
```

That installs every plugin of the repository; turn off in Settings → Plugins the ones you don't want.
