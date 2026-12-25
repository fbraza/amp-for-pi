// Keeps `data-amp-look` on `<html>` as the person's switches say, on every page. Until the switches answer, and while
// they are away, what this browser last saw. With Amp's colors on, the browser's bar wears them too; open terminals
// take the page's colors again at each change.

import type { Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { rememberedTheme, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { useLayoutEffect, useState } from "react";
import { type PiTheme, showBarColor } from "./browser-bar.ts";
import { type Looks, looksOn, type Switch } from "./looks.ts";
import { SWITCHES } from "./preferences.ts";
import { rememberedLooks, rememberLooks } from "./remembered.ts";
import { repaintTerminals } from "./terminals.ts";

export function LookHold(): null {
	const skin = useSavedSwitch(SWITCHES.skin);
	const shapes = useSavedSwitch(SWITCHES.shapes);
	const live = skin === undefined || shapes === undefined ? undefined : looksOn({ skin, shapes });
	const looks = useLastSeenLooks(live);
	useLooksOnRoot(looks);
	useBarColor(looks.split(" ").includes("skin"));
	return null;
}

/** What a preference's hold reads: its current value. */
const CURRENT = ["current"] as const;

/** The person's stored switch, or `undefined` until it answers. */
function useSavedSwitch(preference: Preference<Switch>): Switch | undefined {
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

function useLooksOnRoot(looks: Looks): void {
	useLayoutEffect(() => {
		const root = document.documentElement;
		if (looks === "") delete root.dataset.ampLook;
		else root.dataset.ampLook = looks;
		repaintTerminals();
		return () => {
			delete root.dataset.ampLook;
			repaintTerminals();
		};
	}, [looks]);
}

/** Amp's bar color while `on`, by Pi's theme (the chrome's, as this browser last saw it until it answers). */
function useBarColor(on: boolean): void {
	const theme = usePiTheme();
	useLayoutEffect(() => (on ? showBarColor(theme) : undefined), [on, theme]);
}

function usePiTheme(): PiTheme {
	const hold = useHeld(MyPreferences, { key: Theme.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return current === undefined ? rememberedTheme() : readPreferenceValue(Theme, current);
}
