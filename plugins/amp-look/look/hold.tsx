// Keeps `data-amp-look` on `<html>` as the person's switches say, on every page. Until the switches answer, and while
// they are away, what this browser last saw. With Amp's colors on, the browser's bar wears them too; open terminals
// take the page's colors again at each change.

import type { Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { rememberedTheme as rememberedPiTheme, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { useLayoutEffect, useState } from "react";
import { type PiTheme, showBarColor } from "./browser-bar.ts";
import { showIcons } from "./icons.ts";
import { type Looks, looksOn, type Switch } from "./looks.ts";
import { SWITCHES, THEME } from "./preferences.ts";
import { rememberedLooks, rememberedTheme, rememberLooks, rememberTheme } from "./remembered.ts";
import { repaintTerminals } from "./terminals.ts";
import { THEMES, type ThemeId } from "./themes.ts";

export function LookHold(): null {
	const skin = useSaved(SWITCHES.skin);
	const shapes = useSaved(SWITCHES.shapes);
	const icons = useSaved(SWITCHES.icons);
	const live =
		skin === undefined || shapes === undefined || icons === undefined ? undefined : looksOn({ skin, shapes, icons });
	const looks = useLastSeenLooks(live);
	const theme = useLastSeenTheme(useSaved(THEME));
	const skinned = looks.split(" ").includes("skin");
	useLooksOnRoot(looks, skinned ? theme : undefined);
	useIcons(looks.split(" ").includes("icons"));
	useBarColor(skinned ? theme : undefined);
	return null;
}

/** What a preference's hold reads: its current value. */
const CURRENT = ["current"] as const;

/** The person's stored value, or `undefined` until it answers. */
function useSaved<T extends Switch | ThemeId>(preference: Preference<T>): T | undefined {
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return current === undefined ? undefined : readPreferenceValue(preference, current);
}

/** `live` when known, else the looks last seen; a known value is kept for the next page's start. */
function useLastSeenLooks(live: Looks | undefined): Looks {
	const [known, setKnown] = useState(rememberedLooks);
	if (live !== undefined && live !== known) setKnown(live);
	useLayoutEffect(() => {
		if (live !== undefined) rememberLooks(live);
	}, [live]);
	return live ?? known;
}

/** `live` when known, else the theme last seen, kept like the looks. */
function useLastSeenTheme(live: ThemeId | undefined): ThemeId {
	const [known, setKnown] = useState(rememberedTheme);
	if (live !== undefined && live !== known) setKnown(live);
	useLayoutEffect(() => {
		if (live !== undefined) rememberTheme(live);
	}, [live]);
	return live ?? known;
}

/** `theme` is the one to wear, `undefined` while Amp's colors are off. */
function useLooksOnRoot(looks: Looks, theme: ThemeId | undefined): void {
	useLayoutEffect(() => {
		const root = document.documentElement;
		if (looks === "") delete root.dataset.ampLook;
		else root.dataset.ampLook = looks;
		if (theme === undefined) delete root.dataset.ampLookTheme;
		else root.dataset.ampLookTheme = theme;
		repaintTerminals();
		return () => {
			delete root.dataset.ampLook;
			delete root.dataset.ampLookTheme;
			repaintTerminals();
		};
	}, [looks, theme]);
}

/** Lucide's icons while `on`. */
function useIcons(on: boolean): void {
	useLayoutEffect(() => (on ? showIcons() : undefined), [on]);
}

/** The bar color of Amp's `theme` (none: Amp's colors are off), by Pi's theme (the chrome's, as last seen here). */
function useBarColor(theme: ThemeId | undefined): void {
	const piTheme = usePiTheme();
	useLayoutEffect(
		() => (theme === undefined ? undefined : showBarColor(piTheme, THEMES[theme].canvas)),
		[theme, piTheme],
	);
}

function usePiTheme(): PiTheme {
	const hold = useHeld(MyPreferences, { key: Theme.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return current === undefined ? rememberedPiTheme() : readPreferenceValue(Theme, current);
}
