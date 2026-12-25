// Where the strip stands when its app asks it to draw in the window's top row (`PaneLayoutProps.extendIntoTitleBar`, a
// shared row: `useTitleRow`): up in the row, its tabs on the row's bottom edge inside the row's widest free span over
// the strip, or down below it, as Pi's pane grid places its top bands (its `useTopBands`, private): the decision is the
// root's `data-title-row` (`up` or `down`), the band's clearances `--band-clear-left` and `--band-clear-right`. Up only
// where the row fits a tab (the hidden `minimum` box: a tab's height, five large controls wide, never under 200 px) and
// a free span over the strip is at least that wide. One observer follows the root and the minimum; the row tells of
// its own changes. The attribute and the properties are what the fold's rules read (`styles/layout.css`).
import { type TitleRow, widestFree } from "@earendil-works/pi-roam/v1/web/chrome";
import { type RefObject, useLayoutEffect } from "react";

/** Places `band` (the strip, in `root`) in `row` (`null`: none, nothing is written), measured by `minimum`. */
export function useTopBand(
	root: RefObject<HTMLElement | null>,
	band: RefObject<HTMLElement | null>,
	minimum: RefObject<HTMLElement | null>,
	row: TitleRow | null,
): void {
	// Before the first paint, so the strip is never drawn once in the wrong place.
	useLayoutEffect(() => {
		const element = root.current;
		const strip = band.current;
		const size = minimum.current;
		if (row === null || element === null || strip === null || size === null) return;
		// The row is reserved before its height is measured, even the first time.
		element.setAttribute("data-title-row", "down");
		const place = () => placeBand(element, strip, size, row);
		const observer = new ResizeObserver(place);
		observer.observe(element);
		// The text's size changes without resizing the row or the strip.
		observer.observe(size);
		const unwatch = row.watch(place);
		place();
		return () => {
			unwatch();
			observer.disconnect();
			element.removeAttribute("data-title-row");
			clearBand(strip);
		};
	}, [root, band, minimum, row]);
}

/** Up where the row fits a tab and a free span over `root` fits the minimum; else down, the clearances taken off. */
function placeBand(root: HTMLElement, band: HTMLElement, minimum: HTMLElement, row: TitleRow): void {
	const { width, height } = minimum.getBoundingClientRect();
	const { left, right } = root.getBoundingClientRect();
	const fits = height <= Number.parseFloat(getComputedStyle(root).paddingBlockStart);
	const span = fits ? widestFree(row.free(), left, right) : undefined;
	const up = span !== undefined && span.right - span.left >= width;
	const place = up ? "up" : "down";
	if (root.getAttribute("data-title-row") !== place) root.setAttribute("data-title-row", place);
	if (span === undefined || !up) {
		clearBand(band);
		return;
	}
	setLength(band, "--band-clear-left", span.left - left);
	setLength(band, "--band-clear-right", right - span.right);
}

function clearBand(band: HTMLElement): void {
	band.style.removeProperty("--band-clear-left");
	band.style.removeProperty("--band-clear-right");
}

/** Sets `name` on `element` to `px` where it changes: each write restyles the strip. */
function setLength(element: HTMLElement, name: string, px: number): void {
	const text = `${px}px`;
	if (element.style.getPropertyValue(name) !== text) element.style.setProperty(name, text);
}
