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
	await browser.click(`[data-preference-choice="${preference}"]`);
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
