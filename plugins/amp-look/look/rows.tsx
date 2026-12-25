// The switches' rows in Your settings, under Appearance: Off or On, saved at once.

import type { FacetSelf, MessageData, Preference } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages } from "@earendil-works/pi-roam/v1/web/chrome";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	preferenceView,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { messages } from "../messages.ts";
import { type Look, SWITCH_VALUES, type Switch } from "./looks.ts";
import { SWITCHES } from "./preferences.ts";

/** Adds one row per part of the look. */
export function lookRows(self: FacetSelf): void {
	lookRow(self, "skin", messages.message("colors"), messages.message("colorsMeaning"));
	lookRow(self, "shapes", messages.message("shapes"), messages.message("shapesMeaning"));
}

function lookRow(self: FacetSelf, look: Look, title: MessageData, description: MessageData): void {
	const preference = SWITCHES[look];
	preferenceView(self, {
		preference,
		title,
		description,
		group: chromeMessages.message("appearance"),
		component: (named) => <SwitchChoice preference={preference} {...named} />,
	});
}

function SwitchChoice({ preference, ...named }: PreferenceControlProps & { readonly preference: Preference<Switch> }) {
	const [value, set] = usePreference(preference);
	const { t } = useMessages(messages);
	return (
		<PreferenceChoice
			data={{ "data-preference-choice": preference.name }}
			onPick={set}
			options={SWITCH_VALUES.map((option) => ({ value: option, label: t(option) }))}
			value={value}
			{...named}
		/>
	);
}
