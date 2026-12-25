// Before the page's first paint: the looks this browser last saw go onto `<html>`, so a load doesn't flash Pi's own
// colors while the preferences are on their way. A hint only: `LookHold` replaces it once they answer. Plain script,
// as the page's head runs it before any module.

import { LOOKS } from "./looks.ts";
import { REMEMBERED_LOOKS } from "./remembered.ts";

export const LOOK_HEAD_SCRIPT = `(() => {
	let kept;
	try {
		kept = localStorage.getItem(${JSON.stringify(REMEMBERED_LOOKS)});
	} catch {
		return;
	}
	const words = (kept ?? "").split(" ");
	const looks = ${JSON.stringify(LOOKS)}.filter((look) => words.includes(look));
	if (looks.length > 0) document.documentElement.dataset.ampLook = looks.join(" ");
})();`;
