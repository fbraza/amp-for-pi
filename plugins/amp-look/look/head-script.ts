// Before the page's first paint: the looks and theme this browser last saw go onto `<html>`, so a load doesn't flash Pi's own
// colors while the preferences are on their way. A hint only: `LookHold` replaces it once they answer. Plain script,
// as the page's head runs it before any module.

import { DEFAULT_LOOKS, LOOKS } from "./looks.ts";
import { REMEMBERED_LOOKS, REMEMBERED_THEME } from "./remembered.ts";
import { DEFAULT_THEME, THEME_IDS } from "./themes.ts";

export const LOOK_HEAD_SCRIPT = `(() => {
	let kept;
	let theme;
	try {
		kept = localStorage.getItem(${JSON.stringify(REMEMBERED_LOOKS)});
		theme = localStorage.getItem(${JSON.stringify(REMEMBERED_THEME)});
	} catch {
		return;
	}
	const words = (kept ?? ${JSON.stringify(DEFAULT_LOOKS)}).split(" ");
	const looks = ${JSON.stringify(LOOKS)}.filter((look) => words.includes(look));
	if (looks.length === 0) return;
	const root = document.documentElement;
	root.dataset.ampLook = looks.join(" ");
	if (looks.includes("skin"))
		root.dataset.ampLookTheme = ${JSON.stringify(THEME_IDS)}.includes(theme) ? theme : ${JSON.stringify(DEFAULT_THEME)};
})();`;
