// Amp's color themes, in the order of ampcode.com's (theme-0 to theme-6), then Catppuccin's dark flavors, each with a
// light and a dark version (Catppuccin's light is Latte for all three). With
// Amp's colors on, `data-amp-look-theme` on `<html>` names the one worn: `styles/skin/colors.css` is Lights Out, and
// `styles/skin/themes.css` sets what each other theme changes.

/** Each theme's name as Amp writes it, and its canvas (the browser's bar wears it). */
export const THEMES = {
	daydream: { name: "Daydream", canvas: { light: "#fafaf8", dark: "#0b0d0b" } },
	deadpan: { name: "Deadpan", canvas: { light: "#fafafa", dark: "#0c0c0c" } },
	"reibey-red": { name: "Reibey Red", canvas: { light: "#fffafa", dark: "#160b0c" } },
	"remarkable-dusk": { name: "Remarkable Dusk", canvas: { light: "#fbfafe", dark: "#0e0c17" } },
	downtown: { name: "Downtown", canvas: { light: "#fcfbf6", dark: "#090d12" } },
	"glass-steagall-blue": { name: "Glass-Steagall Blue", canvas: { light: "#f8fafc", dark: "#0b121a" } },
	"lights-out": { name: "Lights Out", canvas: { light: "#ffffff", dark: "#000000" } },
	"catppuccin-frappe": { name: "Catppuccin Frappé", canvas: { light: "#eff1f5", dark: "#292c3c" } },
	"catppuccin-macchiato": { name: "Catppuccin Macchiato", canvas: { light: "#eff1f5", dark: "#1e2030" } },
	"catppuccin-mocha": { name: "Catppuccin Mocha", canvas: { light: "#eff1f5", dark: "#181825" } },
} as const;

export type ThemeId = keyof typeof THEMES;

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** The theme worn until a person picks another: the one the look first shipped with. */
export const DEFAULT_THEME: ThemeId = "lights-out";

/** `kept` when it names a theme, else the default: what a stored value may hold is not trusted. */
export function knownTheme(kept: string | null): ThemeId {
	return THEME_IDS.find((id) => id === kept) ?? DEFAULT_THEME;
}
