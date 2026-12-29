// The fold motion's decisions (`fold-motion.ts`) on a stand-in of the coding app's frame, neither laid
// out nor animated: each part's box is given for the sidebar open and folded, and `animate` is recorded. That the frame
// moves after a press of the toggle, a sidebar command's key or a pick in a menu; that nothing else measures the frame;
// that an end takes every animation away; nothing with reduced motion or with no input before the fold. Where each part
// starts from is `fold-geometry.ts`'s (tested alone) and the pictures'.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import "@earendil-works/pi-roam/v1/testing/component";
import { type FoldKey, watchFold } from "../rail/fold-motion.ts";

type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/**
 * One recorded `animate`: what it moved (its marking attribute), the first keyframe, its options, whether cancelled.
 */
type Played = {
	readonly part: string;
	readonly from: Keyframe;
	readonly options: KeyframeAnimationOptions;
	cancelled: boolean;
};

let played: Played[] = [];
let finish: (() => void)[] = [];
/** How many boxes were read: the frame measured. */
let measured = 0;
let reduced = false;
let undo: (() => void)[] = [];
let stop: () => void = () => {};

/** Sets `object[name]` to `value` for the case. */
function stub<T extends object, K extends keyof T>(object: T, name: K, value: T[K]): void {
	const had = Object.getOwnPropertyDescriptor(object, name);
	Object.defineProperty(object, name, { value, configurable: true, writable: true });
	undo.push(() => {
		if (had === undefined) delete object[name];
		else Object.defineProperty(object, name, had);
	});
}

/** A resize observer telling at once, as a browser does once it lays the page out. */
class TellingObserver {
	readonly #told: () => void;
	constructor(told: () => void) {
		this.#told = told;
	}
	observe(): void {
		queueMicrotask(this.#told);
	}
	disconnect(): void {}
}

beforeEach(() => {
	played = [];
	finish = [];
	measured = 0;
	reduced = false;
	stub(window, "ResizeObserver", TellingObserver as unknown as typeof ResizeObserver);
	stub(window, "matchMedia", ((query: string) => ({
		matches: reduced && query.includes("reduce"),
	})) as typeof matchMedia);
	// Pseudo-elements animate (`KeyframeEffect.pseudoElement`), as in the browsers Pi supports.
	stub(
		globalThis as unknown as Record<string, unknown>,
		"KeyframeEffect",
		class {
			get pseudoElement() {
				return null;
			}
		},
	);
	stub(
		window.Element.prototype,
		"animate",
		function (
			this: Element,
			keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
			options?: number | KeyframeAnimationOptions,
		) {
			const frames = Array.isArray(keyframes) ? keyframes : [];
			const part =
				[...this.attributes].find((attribute) => attribute.name.startsWith("data-"))?.name ?? this.localName;
			const record: Played = {
				part,
				from: frames[0] ?? {},
				options: typeof options === "object" ? options : {},
				cancelled: false,
			};
			played.push(record);
			let done = () => {};
			let cancel = () => {};
			const finished = new Promise<void>((resolve, reject) => {
				done = resolve;
				cancel = () => reject(new DOMException("cancelled", "AbortError"));
			});
			finish.push(done);
			return {
				finished,
				cancel: () => {
					record.cancelled = true;
					cancel();
				},
			} as unknown as Animation;
		},
	);
});

afterEach(() => {
	stop();
	stop = () => {};
	for (const step of undo.reverse()) step();
	undo = [];
	document.body.replaceChildren();
});

/**
 * The coding app's frame: the sidebar (its list), and the main area with one pane group (its band's tabs, its card
 * holding the composer). Each part's box follows the sidebar's state, as the stylesheet lays it out.
 */
function frame(collapsed: boolean): { readonly app: HTMLElement; readonly sidebar: HTMLElement } {
	document.body.innerHTML = `
		<div data-coding-app="desktop">
			<aside data-coding-sidebar=""${collapsed ? ' data-collapsed=""' : ""}>
				<div data-list=""><div data-coding-rail-scroll=""></div></div>
				<nav data-amp-icon-strip="sidebar"><button data-amp-toggle=""><svg></svg></button></nav>
			</aside>
			<main>
				<section data-pane-group="g">
					<div data-pane-tabs=""><span data-tab-strip=""></span></div>
					<div data-pane-body=""><div data-composer=""><input data-field="" /></div></div>
				</section>
			</main>
		</div>
		<div role="dialog"><input data-search="" /></div>
		<div role="menu"><div role="menuitem" data-item=""></div></div>`;
	const app = document.querySelector<HTMLElement>("[data-coding-app]");
	const sidebar = document.querySelector<HTMLElement>("[data-coding-sidebar]");
	if (app === null || sidebar === null) throw new Error("no frame");
	const folded = () => sidebar.hasAttribute("data-collapsed");
	const boxes: Record<string, (folded: boolean) => Box> = {
		"[data-list]": () => ({ left: 56, top: 0, right: 312, bottom: 900 }),
		"[data-pane-group]": (f) => ({ left: f ? 60 : 316, top: 44, right: 1276, bottom: 896 }),
		"[data-tab-strip]": (f) =>
			f ? { left: 98, top: 44, right: 200, bottom: 80 } : { left: 316, top: 4, right: 418, bottom: 40 },
		"[data-pane-body]": (f) => ({ left: f ? 60 : 316, top: f ? 80 : 40, right: 1276, bottom: 896 }),
		"[data-composer]": (f) => ({ left: f ? 434 : 562, top: 820, right: f ? 914 : 1042, bottom: 880 }),
	};
	for (const [selector, of] of Object.entries(boxes)) {
		const element = document.querySelector(selector);
		if (element === null) throw new Error(`no ${selector}`);
		element.getBoundingClientRect = () => {
			measured++;
			const { left, top, right, bottom } = of(folded());
			return new DOMRect(left, top, right - left, bottom - top);
		};
	}
	return { app, sidebar };
}

/** The element `selector` finds. */
function at(selector: string): Element {
	const element = document.querySelector(selector);
	if (element === null) throw new Error(`no ${selector}`);
	return element;
}

/** A click on `selector`'s element, as a person's press (on the toggle: on its icon). */
const click = (selector: string) => at(selector).dispatchEvent(new MouseEvent("click", { bubbles: true }));
const press = () => click("[data-amp-toggle] svg");

/** A key pressed where `selector`'s element has the focus. */
const key = (selector: string, init: KeyboardEventInit) =>
	at(selector).dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));

/** The keys a person bound to Pi's sidebar commands, as `useKeyMatch` tells them: ⌘B here. */
const foldKey: FoldKey = (event) => event.key === "b" && event.metaKey;

/** Lets the observers tell what changed. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

it("moves the frame after a press of the toggle, and leaves no animation or mark once it finished or stopped (a resize)", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar, foldKey);
	const card = () => app.querySelector("[data-pane-group]")?.hasAttribute("data-amp-fold-card");
	press();
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "folding");
	assert.equal(app.style.getPropertyValue("--amp-fold-list"), "256px");
	// The list slides and fades, the card's surface, its content and the tabs move.
	assert.deepEqual(
		played.map(({ part }) => part),
		["data-list", "data-list", "data-pane-group", "data-pane-body", "data-tab-strip"],
	);
	assert.equal(card(), true, "the moving card's group marked");
	for (const done of finish) done();
	await settle();
	// Finished, every animation is taken away: none, the surface's held end included, stays on its part.
	assert.deepEqual(
		played.filter(({ cancelled }) => !cancelled).map(({ part }) => part),
		[],
	);
	assert.equal(app.hasAttribute("data-amp-fold"), false);
	assert.equal(app.style.getPropertyValue("--amp-fold-list"), "");
	assert.equal(card(), false);
	// Opening, stopped on its way by a resize: the same.
	played = [];
	press();
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "opening");
	assert.ok(played.length > 0, "on its way");
	window.dispatchEvent(new Event("resize"));
	await settle();
	assert.equal(played.filter(({ cancelled }) => !cancelled).length, 0);
	assert.equal(app.hasAttribute("data-amp-fold"), false);
	assert.equal(card(), false);
});

it("measures the frame only for an input that may fold the sidebar: its commands' keys, a pick in a menu", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar, foldKey);
	// Typing and moving in the composer, a press in the main area, the arrows elsewhere: nothing measured.
	for (const pressed of ["a", "Enter", "Backspace", "ArrowDown"]) key("[data-field]", { key: pressed });
	key("[data-field]", { key: "c", metaKey: true });
	click("[data-pane-body]");
	key("[data-tab-strip]", { key: "ArrowRight" });
	assert.equal(measured, 0);
	// A fold after them just shows.
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0);
	// A sidebar command's key measures, wherever the focus is: the fold it runs moves.
	key("[data-field]", { key: "b", metaKey: true });
	assert.ok(measured > 0, "measured at the command's key");
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "opening");
	// So does a pick in a command menu or a menu, by Enter or a press.
	key("[data-search]", { key: "Enter" });
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "folding");
	click("[data-item]");
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "opening");
});

it("shows the fold at once where no input led to it, once it stopped watching, and with reduced motion", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar, foldKey);
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0, "no input before it");
	stop();
	press();
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(played.length, 0, "not watching");
	reduced = true;
	stop = watchFold(sidebar, foldKey);
	press();
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0, "reduced motion");
	assert.equal(app.hasAttribute("data-amp-fold"), false);
});
