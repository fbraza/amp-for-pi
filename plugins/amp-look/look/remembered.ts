// The looks and theme this browser last saw, kept in the origin's `localStorage` so a page's first paint can wear them before the
// person's preferences answer.

import { ampLookPlugin } from "../plugin.ts";
import { DEFAULT_LOOKS, knownLooks, type Looks } from "./looks.ts";
import { knownTheme, type ThemeId } from "./themes.ts";

/** The `localStorage` key; the origin's storage is every plugin's, so it carries the plugin's name. */
export const REMEMBERED_LOOKS = ampLookPlugin.id("remembered");

/** The theme's key, beside the looks'. */
export const REMEMBERED_THEME = ampLookPlugin.id("remembered-theme");

/**
 * The looks kept; the default ones where nothing was kept yet; none where the browser refuses its storage (a private
 * mode, a sandboxed frame).
 */
export function rememberedLooks(): Looks {
	try {
		return knownLooks(localStorage.getItem(REMEMBERED_LOOKS) ?? DEFAULT_LOOKS);
	} catch {
		return "";
	}
}

export function rememberLooks(looks: Looks): void {
	try {
		localStorage.setItem(REMEMBERED_LOOKS, looks);
	} catch {
		// Storage refused or full: the next start draws Pi's own look until the preferences answer.
	}
}

/** The theme kept, else the default. */
export function rememberedTheme(): ThemeId {
	try {
		return knownTheme(localStorage.getItem(REMEMBERED_THEME));
	} catch {
		return knownTheme(null);
	}
}

export function rememberTheme(theme: ThemeId): void {
	try {
		localStorage.setItem(REMEMBERED_THEME, theme);
	} catch {
		// As above: the default theme until the preference answers.
	}
}
