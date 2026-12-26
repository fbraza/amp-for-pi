// The person's switches, one per part of the look. Colors and shapes are off until they turn them on; the icons are on
// until they turn them off.

import { oneOf, type Preference } from "@earendil-works/pi-roam/v1";
import { ampLookPlugin } from "../plugin.ts";
import { type Look, SWITCH_VALUES, type Switch } from "./looks.ts";
import { DEFAULT_THEME, THEME_IDS, type ThemeId } from "./themes.ts";

function lookSwitch(name: string, unset: Switch = "off"): Preference<Switch> {
	return ampLookPlugin.preference<Switch>(name, { version: 1, schema: oneOf(...SWITCH_VALUES), default: unset });
}

/** Each part's preference. `skin` keeps the name it first shipped under. */
export const SWITCHES: Readonly<Record<Look, Preference<Switch>>> = {
	skin: lookSwitch("colors"),
	shapes: lookSwitch("shapes"),
	icons: lookSwitch("icons", "on"),
};

/** Which of Amp's color themes its colors wear. */
export const THEME: Preference<ThemeId> = ampLookPlugin.preference<ThemeId>("theme", {
	version: 1,
	schema: oneOf(...THEME_IDS),
	default: DEFAULT_THEME,
});
