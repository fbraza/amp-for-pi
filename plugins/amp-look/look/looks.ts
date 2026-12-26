// The parts of the look, each with a switch of its own: the word it puts into `data-amp-look` on `<html>`, which every
// rule of its stylesheets (`styles/<word>/`) is scoped by.

/**
 * The parts, in the order their words are written. `skin`: colors, type and corners. `shapes`: the forms of things.
 * `icons`: Lucide's icons.
 */
export const LOOKS = ["skin", "shapes", "icons"] as const;

export type Look = (typeof LOOKS)[number];

/** A switch's values. */
export const SWITCH_VALUES = ["off", "on"] as const;

export type Switch = (typeof SWITCH_VALUES)[number];

/** What `data-amp-look` may hold: the words of the parts that are on, in order. */
export type Looks = "" | Look | "skin shapes" | "skin icons" | "shapes icons" | "skin shapes icons";

/** The parts on until a person says otherwise. */
export const DEFAULT_LOOKS = "icons" satisfies Looks;

/** `data-amp-look`'s value for the switches; `""` when none is on. */
export function looksOn(switches: Readonly<Record<Look, Switch>>): Looks {
	return written((look) => switches[look] === "on");
}

/** The words of `kept` that name a part: what a stored value may hold is not trusted. */
export function knownLooks(kept: string): Looks {
	const words = kept.split(" ");
	return written((look) => words.includes(look));
}

function written(on: (look: Look) => boolean): Looks {
	// The filter keeps `LOOKS`' order, so the words are one of `Looks`' values.
	return LOOKS.filter(on).join(" ") as Looks;
}
