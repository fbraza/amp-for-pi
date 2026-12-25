// The person's switches, one per part of the look: each off until they turn it on, so nobody else's Pi changes.

import { oneOf, type Preference } from "@earendil-works/pi-roam/v1";
import { ampLookPlugin } from "../plugin.ts";
import { type Look, SWITCH_VALUES, type Switch } from "./looks.ts";

function lookSwitch(name: string): Preference<Switch> {
	return ampLookPlugin.preference<Switch>(name, { version: 1, schema: oneOf(...SWITCH_VALUES), default: "off" });
}

/** Each part's preference. `skin` keeps the name it first shipped under. */
export const SWITCHES: Readonly<Record<Look, Preference<Switch>>> = {
	skin: lookSwitch("colors"),
	shapes: lookSwitch("shapes"),
};
