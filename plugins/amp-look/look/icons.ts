// Lucide's icons on the page: their rules (`icon-sheet.ts`) as a constructed stylesheet, which the page's content
// policy allows where it refuses a `<style>`.

import { ICON_SHEET } from "./icon-sheet.ts";

/** Shows Lucide's icons until the answer is called. */
export function showIcons(): () => void {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(ICON_SHEET);
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
	return () => {
		document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
	};
}
