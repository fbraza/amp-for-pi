// The fold motion's decisions (`fold-motion.ts`) on a stand-in of the coding app's frame in jsdom, which lays nothing out
// and animates nothing: each part's box is given for the sidebar open and folded, and `animate` is recorded. What moves
// after a person's press, and nothing with reduced motion or with no input before the fold.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { watchFold } from "../rail/fold-motion.ts";

type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** One recorded `animate`: what it moved (its marking attribute), the first keyframe, its options. */
type Played = { readonly part: string; readonly from: Keyframe; readonly options: KeyframeAnimationOptions };

let played: Played[] = [];
let finish: (() => void)[] = [];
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
			played.push({ part, from: frames[0] ?? {}, options: typeof options === "object" ? options : {} });
			let done = () => {};
			const finished = new Promise<void>((resolve) => {
				done = resolve;
			});
			finish.push(done);
			return { finished, cancel: done } as unknown as Animation;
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
			</aside>
			<main>
				<section data-pane-group="g">
					<div data-pane-tabs=""><span data-tab-strip=""></span></div>
					<div data-pane-body=""><div data-composer=""></div></div>
				</section>
			</main>
		</div>`;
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
			const { left, top, right, bottom } = of(folded());
			return new DOMRect(left, top, right - left, bottom - top);
		};
	}
	return { app, sidebar };
}

/** A press anywhere, as the toggle's: the frame is measured as it arrives. */
const press = () => window.dispatchEvent(new Event("pointerdown"));

/** Lets the observers tell what changed. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

it("folds in Amp's motion after a press: the list slides and fades, the tabs and the card move", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar);
	press();
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "folding");
	assert.equal(app.style.getPropertyValue("--amp-fold-list"), "256px");
	assert.deepEqual(
		played.map(({ part }) => part),
		["data-list", "data-list", "data-pane-group", "data-pane-body", "data-tab-strip"],
	);
	const [slide, fade, surface, content, tabs] = played;
	assert.equal(slide?.from.transform, "none");
	assert.equal(fade?.options.duration, 150);
	assert.equal(slide?.options.duration, 300);
	assert.equal(slide?.options.easing, "cubic-bezier(0.32, 0.72, 0, 1)");
	// The surface starts at the card's old box in its group, as the card's own layer.
	assert.equal(surface?.options.pseudoElement, "::before");
	assert.equal(surface?.from.left, "256px");
	assert.equal(surface?.from.top, "-4px");
	assert.ok(
		app.querySelector("[data-pane-group]")?.hasAttribute("data-amp-fold-card"),
		"the moving card's group marked",
	);
	// The content moves as the composer does, half the list's width, and keeps its width.
	assert.equal(content?.from.transform, "translate(128px, 0px)");
	assert.equal(tabs?.from.transform, "translate(218px, -40px)");
	for (const done of finish) done();
	await settle();
	assert.equal(app.hasAttribute("data-amp-fold"), false);
	assert.equal(app.style.getPropertyValue("--amp-fold-list"), "");
	assert.equal(app.querySelector("[data-pane-group]")?.hasAttribute("data-amp-fold-card"), false);
});

it("opens in the same motion reversed", async () => {
	const { app, sidebar } = frame(true);
	stop = watchFold(sidebar);
	press();
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "opening");
	assert.equal(app.style.getPropertyValue("--amp-fold-list"), "");
	const [slide, fade] = played;
	assert.equal(slide?.from.transform, "translateX(-256px)");
	assert.equal(fade?.from.opacity, 0);
});

it("shows the fold at once with reduced motion", async () => {
	reduced = true;
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar);
	press();
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0);
	assert.equal(app.hasAttribute("data-amp-fold"), false);
});

it("shows a fold no input led to at once, and nothing once it stopped watching", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar);
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0);
	stop();
	press();
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(played.length, 0);
	assert.equal(app.hasAttribute("data-amp-fold"), false);
});

it("measures at a key, but not at a character typed in a field", async () => {
	const { app, sidebar } = frame(false);
	stop = watchFold(sidebar);
	const field = document.createElement("input");
	document.body.append(field);
	field.dispatchEvent(new KeyboardEvent("keydown", { key: "b", bubbles: true }));
	sidebar.setAttribute("data-collapsed", "");
	await settle();
	assert.equal(played.length, 0);
	field.dispatchEvent(new KeyboardEvent("keydown", { key: "b", metaKey: true, bubbles: true }));
	sidebar.removeAttribute("data-collapsed");
	await settle();
	assert.equal(app.getAttribute("data-amp-fold"), "opening");
});
