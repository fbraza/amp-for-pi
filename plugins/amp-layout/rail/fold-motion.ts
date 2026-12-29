// The sidebar folds and opens in Amp's motion (its app's sidebar FLIP: 300 ms on its easing, the sidebar's content
// fading in 150 ms): the list slides under the icon strip and fades, each card's left edge follows it (its top edge too
// where the tabs change rows: the apps, the Radius shell) and the tabs go along, all from where they were drawn to
// where the layout now draws them (`fold-geometry.ts`). The geometry is the stylesheet's (`layout.css`): this moves
// between its two states, never lays anything out. A card's content keeps its width, so no text wraps anew while it
// moves.
//
// Pi draws the sidebar (Elanor's `Sidebar`, `data-collapsed` on `[data-coding-sidebar]`) and folds it from our toggle,
// its commands and their keys alike, so the motion follows the attribute, not a press. What a fold changes is laid out
// before the attribute is seen (a `MutationObserver`), so the frame as it was is measured as an input that may fold it
// arrives, before anything handles it: a press of the toggle (the icon strip's tiles press it too), a key bound to Pi's
// sidebar commands, a pick in a command menu or a menu (a click, Enter). Nothing else measures the frame, so typing,
// clicking and the arrow keys cost nothing; a fold no such input led to (another tab's, the page's first) just shows.
// Reduced motion shows it at once; dragging the sidebar's edge folds nothing, so it never moves this way.
//
// The parts, by Pi's attributes: the list (the sidebar's child holding `[data-coding-rail-scroll]`), each card (a pane
// group's `[data-pane-body]`, its surface drawn by the group while it moves, `data-amp-fold-card`), each child of a tab
// band (`[data-pane-tabs]`) and a pane's header; with no card (the Inbox, Settings, the start), the main area's screen;
// and a panel with no tabs: the main area's surface (its `::before`, the panel over the frame) moving as a card's does,
// and the Activity page's cut at its top (`layout.css`).
// A tab strip drawn in the band's place keeps moving as long as it keeps the band's attribute.

import { type Command, useKeyMatch } from "@earendil-works/pi-roam/v1/web";
import { type RefObject, useCallback, useEffect } from "react";
import { messages } from "../shared/messages.ts";
import {
	type Box,
	clipAtStart,
	contentShift,
	FADE_MS,
	FOLD_EASING,
	FOLD_MS,
	foldOf,
	grow,
	type Insets,
	insetsIn,
	type Shift,
	sameBox,
	shiftBetween,
} from "./fold-geometry.ts";

const SIDEBAR = "[data-coding-sidebar]";
const LIST = "[data-coding-rail-scroll]";
const BODY = "[data-pane-body]";
const GROUP = "[data-pane-group]";
const MOVING = "[data-pane-tabs] > *, [data-pane-header]";
/** The main area that is all panel, its surface its `::before` (`layout.css`); the Activity page, cut at its top. */
const PANELED = ":not(:has([data-pane-tabs]))";
const ACTIVITY = ":scope > [data-amp-activity]";
/** What a card's content moves as: the transcript's column, centred in its pane, at its foot. */
const ANCHOR = "[data-composer]";

/** The attributes this sets while the parts move, which the stylesheet reads. */
const FOLD = "data-amp-fold";
const CARD = "data-amp-fold-card";
const LIST_WIDTH = "--amp-fold-list";

/**
 * Pi's sidebar commands (the coding app's Show sidebar and Hide sidebar), by the names their keys are bound to in Pi's
 * key settings; our words for them, as the toggle's.
 */
export const SHOW_SIDEBAR: Command = { id: "pi.coding.show-sidebar", title: messages.message("showSidebar") };
export const HIDE_SIDEBAR: Command = { id: "pi.coding.hide-sidebar", title: messages.message("hideSidebar") };

/** The inputs a fold may follow: a press, a key. */
const INPUTS = ["click", "keydown"] as const;

/** Where a press folds: the toggle (an icon strip tile presses it too). Where a press or Enter picks a command: a menu. */
const TOGGLE = "[data-amp-toggle]";
const PICKS = '[role="dialog"], [role="menu"]';

/** Whether a key is one of Pi's sidebar commands' keys (`useKeyMatch`). */
export type FoldKey = (event: KeyboardEvent) => boolean;

/** Whether `event` may fold the sidebar (see the file's head); `foldKey` knows the sidebar commands' keys. */
function mayFold(event: Event, foldKey: FoldKey): boolean {
	const at = event.target instanceof Element ? event.target : null;
	if (event instanceof KeyboardEvent) return foldKey(event) || (event.key === "Enter" && at?.closest(PICKS) != null);
	return at?.closest(`${TOGGLE}, ${PICKS}`) != null;
}

/** How long a frame measured at an input stands for the frame a fold changes (a command may run a moment after). */
const FRESH_MS = 1500;

const REDUCED = "(prefers-reduced-motion: reduce)";

/** The frame as measured: whether the sidebar was folded, when, and every part's box and corners. */
type Frame = {
	readonly collapsed: boolean;
	readonly at: number;
	readonly boxes: ReadonlyMap<Element, Box>;
	readonly corners: ReadonlyMap<Element, string>;
	/** The main area's surface's box, where it is all panel. */
	readonly surface: Box | undefined;
	/** The Activity page's cut (`clip-path`). */
	readonly cut: string | undefined;
};

/** The parts of the frame that move, found afresh each time (a session's panes come and go). */
type Parts = {
	readonly list: HTMLElement | undefined;
	readonly cards: readonly HTMLElement[];
	readonly screens: readonly HTMLElement[];
	readonly moving: readonly HTMLElement[];
	/** The main area where it is all panel, its surface moving; the Activity page. */
	readonly paneled: HTMLElement | undefined;
	readonly activity: HTMLElement | undefined;
};

/** Whether `element` stands in no card: a layout nested in a pane moves with its pane. */
const outermost = (element: Element): boolean => element.parentElement?.closest(BODY) == null;

const isHTML = (element: Element): element is HTMLElement => element instanceof HTMLElement;

function partsOf(app: HTMLElement, sidebar: HTMLElement): Parts {
	const main = [...app.children].find((child) => child.localName === "main");
	let list = sidebar.querySelector(LIST);
	while (list !== null && list.parentElement !== sidebar) list = list.parentElement;
	const within = (selector: string) =>
		main === undefined ? [] : [...main.querySelectorAll<HTMLElement>(selector)].filter(outermost);
	const cards = within(BODY);
	return {
		list: list !== null && isHTML(list) ? list : undefined,
		cards,
		screens: main === undefined || cards.length > 0 ? [] : [...main.children].filter(isHTML),
		moving: within(MOVING),
		paneled: main !== undefined && isHTML(main) && main.matches(PANELED) ? main : undefined,
		activity: main?.querySelector<HTMLElement>(ACTIVITY) ?? undefined,
	};
}

/** What a part's content moves as: its anchor where it holds one, else itself. */
const anchorOf = (part: HTMLElement): Element | null => part.querySelector(ANCHOR);

function boxOf(element: Element): Box {
	const { left, top, right, bottom } = element.getBoundingClientRect();
	return { left, top, right, bottom };
}

/** Measures the frame: each part's box (with its content's anchor), each card's corners. */
function measure(app: HTMLElement, sidebar: HTMLElement): Frame {
	const parts = partsOf(app, sidebar);
	const boxes = new Map<Element, Box>();
	const corners = new Map<Element, string>();
	for (const part of [parts.list, ...parts.cards, ...parts.screens, ...parts.moving]) {
		if (part !== undefined) boxes.set(part, boxOf(part));
	}
	for (const part of [...parts.cards, ...parts.screens]) {
		const anchor = anchorOf(part);
		if (anchor !== null) boxes.set(anchor, boxOf(anchor));
	}
	for (const card of parts.cards) corners.set(card, getComputedStyle(card).borderRadius);
	return {
		collapsed: sidebar.hasAttribute("data-collapsed"),
		at: performance.now(),
		boxes,
		corners,
		surface: parts.paneled === undefined ? undefined : surfaceOf(parts.paneled),
		cut: parts.activity === undefined ? undefined : getComputedStyle(parts.activity).clipPath,
	};
}

/** The box of `main`'s surface (its `::before`, placed by its insets: `layout.css`). */
function surfaceOf(main: Element): Box {
	const at = boxOf(main);
	const inset = getComputedStyle(main, "::before");
	const side = (value: string) => Number.parseFloat(value) || 0;
	return {
		left: at.left + side(inset.left),
		top: at.top + side(inset.top),
		right: at.right - side(inset.right),
		bottom: at.bottom - side(inset.bottom),
	};
}

/** Whether a pseudo-element can be animated (`KeyframeEffect.pseudoElement`): a card's surface is its group's. */
function surfacesMove(): boolean {
	return typeof KeyframeEffect !== "undefined" && "pseudoElement" in KeyframeEffect.prototype;
}

const px = (value: number): string => `${value}px`;
const translate = ({ x, y }: Shift): string => `translate(${px(x)}, ${px(y)})`;
const clip = ({ top, right, bottom, left }: Insets, round: string): string =>
	`inset(${px(top)} ${px(right)} ${px(bottom)} ${px(left)} round ${round})`;
const NO_CLIP: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Starts each part's animation from `before` to how the frame is laid out now, `fold` the way the sidebar went; marks
 * each moving card's group (`marked`) for the stylesheet. Answers the animations.
 */
function animate(
	app: HTMLElement,
	sidebar: HTMLElement,
	before: Frame,
	fold: "folding" | "opening",
	marked: HTMLElement[],
): Animation[] {
	const ratio = window.devicePixelRatio || 1;
	const timing: KeyframeAnimationOptions = { duration: FOLD_MS, easing: FOLD_EASING, fill: "backwards" };
	const parts = partsOf(app, sidebar);
	const listBefore = parts.list === undefined ? undefined : before.boxes.get(parts.list);
	const animations: Animation[] = [];

	if (parts.list !== undefined && listBefore !== undefined) {
		const now = boxOf(parts.list);
		const width = fold === "folding" ? listBefore.right - listBefore.left : now.right - now.left;
		const away = `translateX(${getComputedStyle(app).direction === "rtl" ? width : -width}px)`;
		const [from, to] = fold === "folding" ? ["none", away] : [away, "none"];
		const [shown, hidden] = fold === "folding" ? [1, 0] : [0, 1];
		animations.push(parts.list.animate([{ transform: from }, { transform: to }], timing));
		animations.push(parts.list.animate([{ opacity: shown }, { opacity: hidden }], { ...timing, duration: FADE_MS }));
	}

	/** How far `part`'s content moves, drawn at `after` and once at `was`. */
	const shiftOf = (part: HTMLElement, was: Box, after: Box) => {
		const anchor = anchorOf(part);
		const anchorBefore = anchor === null ? undefined : before.boxes.get(anchor);
		return contentShift(
			{ before: was, after },
			anchor !== null && anchorBefore !== undefined ? { before: anchorBefore, after: boxOf(anchor) } : undefined,
			ratio,
		);
	};

	if (surfacesMove()) {
		for (const card of parts.cards) {
			const was = before.boxes.get(card);
			const group = card.closest<HTMLElement>(GROUP);
			if (was === undefined || group === null) continue;
			const now = boxOf(card);
			if (sameBox(was, now)) continue;
			// The surface takes the card's look as it is (a look's fill, its line), read before the card gives it up.
			const look = getComputedStyle(card);
			const cornersNow = look.borderRadius;
			const cornersWere = before.corners.get(card) ?? cornersNow;
			const paint = { backgroundColor: look.backgroundColor, borderColor: look.borderTopColor };
			const line = Number.parseFloat(look.borderTopWidth) || 0;
			group.setAttribute(CARD, "");
			marked.push(group);
			const within = boxOf(group);
			const sides = (box: Box) => {
				const { top, right, bottom, left } = insetsIn(box, within);
				return { top: px(top), right: px(right), bottom: px(bottom), left: px(left) };
			};
			animations.push(
				group.animate(
					[
						{ ...sides(was), ...paint, borderRadius: cornersWere },
						{ ...sides(now), ...paint, borderRadius: cornersNow },
					],
					{ ...timing, fill: "both", pseudoElement: "::before" },
				),
			);
			// The content, its own fill kept (a glass over it, the composer's, blurs what is in the card), is cut inside
			// the surface's line, which shows round it.
			const shift = shiftOf(card, was, now);
			animations.push(
				card.animate(
					[
						{
							transform: translate(shift),
							clipPath: clip(grow(clipAtStart(was, now, shift), line), cornersWere),
						},
						{ transform: "none", clipPath: clip(grow(NO_CLIP, line), cornersNow) },
					],
					timing,
				),
			);
		}
	}
	// A panel with no tabs: the main area's surface goes from its old box to its new one, the frame showing round it;
	// the Activity page's cut from where it was.
	if (parts.paneled !== undefined && before.surface !== undefined && surfacesMove()) {
		const now = surfaceOf(parts.paneled);
		if (!sameBox(before.surface, now)) {
			const within = boxOf(parts.paneled);
			const sides = (box: Box) => {
				const { top, right, bottom, left } = insetsIn(box, within);
				return { top: px(top), right: px(right), bottom: px(bottom), left: px(left) };
			};
			animations.push(
				parts.paneled.animate([sides(before.surface), sides(now)], { ...timing, pseudoElement: "::before" }),
			);
		}
	}
	if (parts.activity !== undefined && before.cut !== undefined) {
		const now = getComputedStyle(parts.activity).clipPath;
		if (now !== before.cut)
			animations.push(parts.activity.animate([{ clipPath: before.cut }, { clipPath: now }], timing));
	}
	// A screen moves along with its panel's surface, uncut: what reaches past the main area moves under the list.
	for (const screen of parts.screens) {
		const was = before.boxes.get(screen);
		if (was === undefined) continue;
		const now = boxOf(screen);
		if (!sameBox(was, now))
			animations.push(
				screen.animate([{ transform: translate(shiftOf(screen, was, now)) }, { transform: "none" }], timing),
			);
	}
	for (const part of parts.moving) {
		const was = before.boxes.get(part);
		const shift = was === undefined ? undefined : shiftBetween(was, boxOf(part), ratio);
		if (shift !== undefined)
			animations.push(part.animate([{ transform: translate(shift) }, { transform: "none" }], timing));
	}

	return animations;
}

/**
 * Moves the frame from `before` to how it is laid out now, `fold` the way the sidebar went: marks the app for the
 * stylesheet, starts every part's animation and answers a stop, which ends them all where they are going.
 */
function play(app: HTMLElement, sidebar: HTMLElement, before: Frame, fold: "folding" | "opening"): () => void {
	const list = partsOf(app, sidebar).list;
	const listBefore = list === undefined ? undefined : before.boxes.get(list);
	app.setAttribute(FOLD, fold);
	// Folding, the list stays drawn at its width while it slides away (`layout.css`).
	if (listBefore !== undefined && fold === "folding")
		app.style.setProperty(LIST_WIDTH, px(listBefore.right - listBefore.left));
	const marked: HTMLElement[] = [];
	let animations: Animation[] = [];
	let done = false;
	// Ended (finished, stopped, or a resize, which lays everything out anew: the motion's ends no longer hold), every
	// animation goes, the surfaces' held at their end (`fill: "both"`) too, and so do the marks.
	const stop = () => {
		if (done) return;
		done = true;
		observer.disconnect();
		window.removeEventListener("resize", stop);
		for (const animation of animations) animation.cancel();
		app.removeAttribute(FOLD);
		app.style.removeProperty(LIST_WIDTH);
		for (const group of marked) group.removeAttribute(CARD);
	};
	// Pi places some parts after a fold in its own resize observers (a top band's clearances in the window's top row):
	// the frame is measured once they have, in an observer made after theirs, still before the frame is drawn.
	const observer = new ResizeObserver(() => {
		observer.disconnect();
		if (done) return;
		animations = animate(app, sidebar, before, fold, marked);
		Promise.all(animations.map((animation) => animation.finished)).then(stop, stop);
	});
	observer.observe(app);
	window.addEventListener("resize", stop);
	return stop;
}

/**
 * While called, folding or opening `sidebar` (the coding app's, in `[data-coding-app]`) moves as Amp's: see the file's
 * head. `foldKey` tells the keys of Pi's sidebar commands. Answers the end of it.
 */
export function watchFold(sidebar: HTMLElement, foldKey: FoldKey): () => void {
	const app = sidebar.parentElement;
	if (app === null || !sidebar.matches(SIDEBAR)) return () => {};
	let frame: Frame | undefined;
	let collapsed = sidebar.hasAttribute("data-collapsed");
	let stop: (() => void) | undefined;
	const take = (event: Event) => {
		if (mayFold(event, foldKey)) frame = measure(app, sidebar);
	};
	const observer = new MutationObserver(() => {
		const now = sidebar.hasAttribute("data-collapsed");
		const fold = foldOf(collapsed, now);
		collapsed = now;
		if (fold === undefined) return;
		stop?.();
		stop = undefined;
		const before = frame;
		frame = undefined;
		const fresh = before !== undefined && before.collapsed !== now && performance.now() - before.at < FRESH_MS;
		if (!fresh || window.matchMedia?.(REDUCED).matches === true) return;
		stop = play(app, sidebar, before, fold);
	});
	observer.observe(sidebar, { attributes: true, attributeFilter: ["data-collapsed"] });
	for (const input of INPUTS) window.addEventListener(input, take, { capture: true, passive: true });
	return () => {
		observer.disconnect();
		for (const input of INPUTS) window.removeEventListener(input, take, { capture: true });
		stop?.();
	};
}

/** While mounted with `strip` set, the sidebar the icon strip stands in folds and opens in Amp's motion. */
export function useFoldMotion(strip: RefObject<HTMLElement | null>, on: boolean): void {
	const show = useKeyMatch(SHOW_SIDEBAR);
	const hide = useKeyMatch(HIDE_SIDEBAR);
	const foldKey = useCallback((event: KeyboardEvent) => show(event) || hide(event), [show, hide]);
	useEffect(() => {
		const sidebar = on ? strip.current?.closest<HTMLElement>(SIDEBAR) : null;
		return sidebar == null ? undefined : watchFold(sidebar, foldKey);
	}, [strip, on, foldKey]);
}
