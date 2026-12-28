// What a person does in the page, for the screenshots.

import { setTimeout as sleep } from "node:timers/promises";
import type { Browser } from "@earendil-works/pi-roam/v1/testing";

const EDITOR = '[data-composer] [contenteditable="true"]';

/** Waits until `selector` is on the page. */
export async function shown(browser: Browser, selector: string): Promise<void> {
	await browser.wait(`document.querySelector(${JSON.stringify(selector)}) !== null`);
}

/** Clicks the menu's item whose words match `words` (a regular expression), once it is there. */
export async function pick(browser: Browser, words: string): Promise<void> {
	const item = `[...document.querySelectorAll('[role^="menuitem"], [role="option"]')].find((item) => new RegExp(${JSON.stringify(words)}).test(item.textContent?.trim() ?? ""))`;
	await browser.wait(`${item} !== undefined`);
	await browser.evaluate(`${item}.click()`);
}

/** Turns a preference of this plugin's on, in Your settings (open already). */
export async function turnOn(browser: Browser, preference: string): Promise<void> {
	const menu = `[...document.querySelectorAll('[role^="menuitem"]')].some((item) => item.textContent?.trim() === "On")`;
	// The row may take a first press before its menu can open (the modal still settling): pressed again until it opens.
	for (let tries = 0; tries < 5; tries += 1) {
		await browser.click(`[data-preference-choice="${preference}"]`);
		await sleep(600);
		if (await browser.evaluate(menu)) break;
	}
	await pick(browser, "^On$");
}

/** Writes `text` in the composer and sends it. */
export async function send(browser: Browser, text: string): Promise<void> {
	await shown(browser, EDITOR);
	await browser.type(EDITOR, text);
	await browser.click("[data-composer-send]");
}

/** Moves the pointer off whatever it pressed last, so no picture shows a hover nobody means. */
export async function unhover(browser: Browser): Promise<void> {
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
}

/** Lets the page finish what it animates before a picture of it. */
export async function settle(): Promise<void> {
	await sleep(1500);
}

/** Moves the pointer onto the middle of `selector`'s first match, as a person's hover. */
export async function hover(browser: Browser, selector: string): Promise<void> {
	const box = (await browser.evaluate(
		`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
	)) as { readonly x: number; readonly y: number };
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y });
}

/** A right click on `selector`'s first match, a third of its width in, as a person's. */
export async function rightClick(browser: Browser, selector: string): Promise<void> {
	const box = (await browser.evaluate(
		`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 3, y: r.top + r.height / 2 }; })()`,
	)) as { readonly x: number; readonly y: number };
	await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...box });
	for (const type of ["mousePressed", "mouseReleased"])
		await browser.call("Input.dispatchMouseEvent", { type, ...box, button: "right", buttons: 2, clickCount: 1 });
}

/** Waits `ms` milliseconds: a hover's delay, a motion's middle. */
export async function pause(ms: number): Promise<void> {
	await sleep(ms);
}
