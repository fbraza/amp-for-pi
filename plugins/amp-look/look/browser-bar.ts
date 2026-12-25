// The browser's bar color (a phone's, an installed app's) while Amp's colors are on: Amp's canvas, white or black, in
// `theme-color` tags of the plugin's own. The browser takes the first tag that applies, and Pi's chrome puts its own
// first in the head (Light or Dark chosen) beside the head's two by the device's scheme; so the plugin's go first, and
// go first again whenever a `theme-color` tag lands ahead of them (the chrome makes its tag when the person picks
// Light or Dark, so it may come after).

/** Marks the plugin's `theme-color` tags. */
export const BAR_COLOR = "data-amp-look-bar";

/** Amp's canvas per scheme: `styles/skin/colors.css`' `--semantic-color-background-canvas`. */
export const BAR_COLORS = { light: "#ffffff", dark: "#000000" } as const;

/** How many times a frame the tags move back to the front. */
const MOVES_A_FRAME = 3;

/** Pi's theme: the values of the chrome's `Theme` preference. */
export type PiTheme = "system" | "light" | "dark";

/**
 * Shows Amp's bar color for `theme` (Light or Dark one tag; System one per device scheme) until the answer is called,
 * which takes the tags out again.
 */
export function showBarColor(theme: PiTheme): () => void {
	const head = document.head;
	const tags = theme === "system" ? [tag("light", true), tag("dark", true)] : [tag(theme, false)];
	head.prepend(...tags);
	// Another `theme-color` tag ahead of ours: ours back to the front. Our own move answers here once, and then ours lead.
	// Another party keeping its own tags first would answer each move with one of its own: a few moves a frame, then ours
	// give way until the next.
	let moves = 0;
	const keepFirst = new MutationObserver(() => {
		if (head.querySelector('meta[name="theme-color"]') === tags[0] || moves >= MOVES_A_FRAME) return;
		if (moves === 0)
			requestAnimationFrame(() => {
				moves = 0;
			});
		moves++;
		head.prepend(...tags);
	});
	keepFirst.observe(head, { childList: true });
	return () => {
		keepFirst.disconnect();
		for (const each of tags) each.remove();
	};
}

function tag(scheme: keyof typeof BAR_COLORS, byDevice: boolean): HTMLMetaElement {
	const meta = document.createElement("meta");
	meta.name = "theme-color";
	meta.content = BAR_COLORS[scheme];
	if (byDevice) meta.media = `(prefers-color-scheme: ${scheme})`;
	meta.setAttribute(BAR_COLOR, "");
	return meta;
}
