// The plugin's texts people read: its rows in Your settings and its commands in Cmd+K.

import { ampLookPlugin } from "./plugin.ts";

export const messages = ampLookPlugin.messages({
	en: {
		colors: "Amp colors and type",
		colorsMeaning: "Amp's colors, font, text size and corners. Changes only your pages.",
		theme: "Amp color theme",
		themeMeaning: "The colors worn while Amp colors and type is on. Changes only your pages.",
		shapes: "Amp shapes",
		shapesMeaning: "Amp's composer, message bubbles, column, tabs and sidebar. Changes only your pages.",
		icons: "Amp icons",
		iconsMeaning: "Lucide icons, as Amp draws them, in place of Pi's own. Changes only your pages.",
		off: "Off",
		on: "On",
		ampLook: "Amp look",
	},
	de: {
		colors: "Amp-Farben und -Schrift",
		colorsMeaning: "Farben, Schrift, Textgröße und Ecken wie in Amp. Ändert nur deine Seiten.",
		theme: "Amp-Farbschema",
		themeMeaning: "Die Farben, solange Amp-Farben und -Schrift an ist. Ändert nur deine Seiten.",
		shapes: "Amp-Formen",
		shapesMeaning: "Eingabefeld, Nachrichten, Spalte, Reiter und Seitenleiste wie in Amp. Ändert nur deine Seiten.",
		icons: "Amp-Symbole",
		iconsMeaning: "Lucide-Symbole wie in Amp statt Pis eigener. Ändert nur deine Seiten.",
		off: "Aus",
		on: "An",
		ampLook: "Amp-Look",
	},
});
