// The arithmetic of the sidebar's fold motion (`fold-motion.ts`), apart from the page so it is tested alone: boxes in
// the viewport's CSS pixels as measured before the fold and after it, and what each moving part starts from. Every part
// goes from its start to where the layout now draws it in the same time and easing, so whatever lies in one line with
// another at both ends (a card's left edge and the list's right edge, a tab and its card) stays in line throughout.
// Amp's own fold does the same (its `PW` and `FW`, its `LW` timing, a FLIP of the sidebar and the main panel).

/** A box in the viewport's CSS pixels, physical (as `getBoundingClientRect` answers). */
export type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** A translation in CSS pixels. */
export type Shift = { readonly x: number; readonly y: number };

/** Distances in from each side of a box, in CSS pixels. */
export type Insets = { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };

/** Amp's fold: 300 ms on its easing, the sidebar's content fading in half the time (`PW`, `FW`, `LW` in its app). */
export const FOLD_MS = 300;
export const FADE_MS = 150;
export const FOLD_EASING = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Below this a move is none (Amp's threshold: half a pixel). */
const STILL = 0.5;

/** `px` rounded to the screen's pixels, so a part at rest never stands between two. */
export function toDevice(px: number, ratio: number): number {
	return Math.round(px * ratio) / ratio;
}

/** How far a part drawn at `after` starts away to look as it did at `before`; `undefined` where it barely moved. */
export function shiftBetween(before: Box, after: Box, ratio: number): Shift | undefined {
	const x = toDevice(before.left - after.left, ratio);
	const y = toDevice(before.top - after.top, ratio);
	return Math.abs(x) < STILL && Math.abs(y) < STILL ? undefined : { x, y };
}

/** Whether `a` and `b` are the same box, within half a pixel at each side. */
export function sameBox(a: Box, b: Box): boolean {
	return (
		Math.abs(a.left - b.left) < STILL &&
		Math.abs(a.top - b.top) < STILL &&
		Math.abs(a.right - b.right) < STILL &&
		Math.abs(a.bottom - b.bottom) < STILL
	);
}

/** `box`'s distances in from each side of `within`, its containing box (negative where it reaches out of it). */
export function insetsIn(box: Box, within: Box): Insets {
	return {
		top: box.top - within.top,
		right: within.right - box.right,
		bottom: within.bottom - box.bottom,
		left: box.left - within.left,
	};
}

/**
 * A card's content at its start: drawn at `after` and moved by `shift`, cut to the card's old box (`surface`), in the
 * content's own box's terms (a `clip-path: inset()`). As every edge goes to its end on the same easing, the cut shrinks
 * to none on it too: one pair of keyframes holds it all the way. Never negative: no edge cuts outside the content.
 */
export function clipAtStart(surface: Box, after: Box, shift: Shift): Insets {
	return {
		top: Math.max(0, surface.top - (after.top + shift.y)),
		right: Math.max(0, after.right + shift.x - surface.right),
		bottom: Math.max(0, after.bottom + shift.y - surface.bottom),
		left: Math.max(0, surface.left - (after.left + shift.x)),
	};
}

/** `insets` each `by` further in. */
export function grow(insets: Insets, by: number): Insets {
	return { top: insets.top + by, right: insets.right + by, bottom: insets.bottom + by, left: insets.left + by };
}

/**
 * How far a card's content moves: as its anchor does, where it has one (the transcript's column, centred in its pane
 * and standing at its foot: the composer); else as the card's top-start corner does (a tree, a terminal).
 */
export function contentShift(
	card: { readonly before: Box; readonly after: Box },
	anchor: { readonly before: Box; readonly after: Box } | undefined,
	ratio: number,
): Shift {
	const { before, after } = anchor ?? card;
	return { x: toDevice(before.left - after.left, ratio), y: toDevice(before.top - after.top, ratio) };
}

/** Which way the sidebar went, from its collapsed state before and after; `undefined` where it did not change. */
export function foldOf(before: boolean, after: boolean): "folding" | "opening" | undefined {
	if (before === after) return undefined;
	return after ? "folding" : "opening";
}
