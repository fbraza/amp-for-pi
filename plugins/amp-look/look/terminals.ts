// Terminals already open take the page's colors again when the look changes. Pi's terminals read their colors from the
// page's tokens, and read them again only when `<html>`'s `data-color-scheme` changes or the device's scheme does
// (`plugins/terminals/terminal-theme.ts`, `watchTheme`): a write of the attribute as it is tells them.

const SCHEME = "data-color-scheme";

/** Tells the open terminals that the page's colors may have changed; the page looks as it did. */
export function repaintTerminals(): void {
	const root = document.documentElement;
	const scheme = root.getAttribute(SCHEME);
	if (scheme !== null) {
		// Written as it is: still a change to watchers.
		root.setAttribute(SCHEME, scheme);
		return;
	}
	// System (no attribute): set and taken out again at once. The watchers run after both, and read the page as it is;
	// styles are worked out only when read, so nothing is drawn in between.
	root.setAttribute(SCHEME, "light");
	root.removeAttribute(SCHEME);
}
